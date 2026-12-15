use std::ffi::OsStr;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

use crate::keys;
use crate::settings::{self, Settings, ValidationError, Value};

pub const FORMAT_VERSION: u32 = 1;

pub const PLUGINS: [&str; 6] = [
    "dev.momoi-labs.aresta",
    "dev.momoi-labs.aresta.dock",
    "dev.momoi-labs.aresta.menu",
    "dev.momoi-labs.aresta.switcher",
    "dev.momoi-labs.aresta.control-center",
    "dev.momoi-labs.aresta.animations",
];

pub const BAR_PLUGIN: &str = "dev.momoi-labs.aresta";
const BAR_FALLBACK: &str = "omarchy.bar";

const CHOICES: &[(&str, &[&str])] = &[
    ("traffic_lights_position", &["left", "right"]),
    ("title_align", &["left", "center", "right"]),
    ("title_bar_content", &["title", "icon", "both"]),
    ("bar_desktops_position", &["menus", "center", "status"]),
    ("bar_desktops_style", &["numbers", "dots"]),
    ("search_selection", &["gray", "accent"]),
    ("appearance_auto_schedule", &["solar", "custom"]),
    ("quake_position", &["left", "center", "right", "free"]),
    (
        "quake_style",
        &["slide", "fade", "curtain", "dynamic", "none"],
    ),
    ("transitions_style", &["crossfade", "wipe", "katana"]),
];

const RANGES: &[(&str, f64, f64)] = &[
    ("window_rounding", 0.0, 24.0),
    ("window_rounding_power", 2.0, 5.0),
    ("border_size", 0.0, 8.0),
    ("border_light_opacity", 0.0, 100.0),
    ("border_dark_opacity", 0.0, 100.0),
    ("shadow_range", 0.0, 60.0),
    ("shadow_offset", 0.0, 40.0),
    ("shadow_active_opacity", 0.0, 100.0),
    ("shadow_inactive_opacity", 0.0, 100.0),
    ("traffic_light_size", 8.0, 24.0),
    ("bar_height", 20.0, 48.0),
    ("bar_opacity", 0.0, 100.0),
    ("status_icon_scale", 100.0, 150.0),
    ("status_item_space", 20.0, 60.0),
    ("search_size", 80.0, 150.0),
    ("dock_size", 32.0, 80.0),
    ("panels_opacity", 30.0, 100.0),
    ("quake_center", 0.0, 100.0),
    ("quake_width", 34.0, 96.0),
    ("quake_height", 26.0, 94.0),
    ("quake_radius", 0.0, 36.0),
    ("quake_duration", 160.0, 600.0),
];

pub struct Backup {
    pub settings: Settings,
    pub plugins: Vec<(&'static str, bool)>,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Imported {
    pub backup: PathBuf,
    pub missing_folders: Vec<String>,
    pub skipped_quake_app: Option<String>,
}

fn error(line: usize, message: impl Into<String>) -> ValidationError {
    ValidationError {
        line,
        message: message.into(),
    }
}

pub fn render(settings: &Settings, plugins: &[(&'static str, bool)]) -> String {
    let mut text = format!("format_version = {FORMAT_VERSION}\n\n[settings]\n");
    text.push_str(&settings.serialize());
    if !plugins.is_empty() {
        text.push_str("\n[plugins]\n");
        for (id, enabled) in plugins {
            text.push_str(&format!("\"{id}\" = {enabled}\n"));
        }
    }
    text
}

pub fn export(
    path: &Path,
    settings: &Settings,
    plugins: &[(&'static str, bool)],
) -> Result<(), String> {
    settings::write_atomic(path, &render(settings, plugins))
        .map_err(|error| format!("Could not write {}: {error}", path.display()))
}

#[derive(PartialEq)]
enum Table {
    Top,
    Settings,
    Plugins,
    Unknown,
}

fn plugin_id(raw: &str) -> &str {
    raw.strip_prefix('"')
        .and_then(|rest| rest.strip_suffix('"'))
        .unwrap_or(raw)
}

fn check_setting(key: &str, value: &Value) -> Result<(), String> {
    if let (Some((_, choices)), Value::Text(text)) =
        (CHOICES.iter().find(|(name, _)| *name == key), value)
        && !choices.contains(&text.as_str())
    {
        return Err(format!(
            "{key} must be one of {}, found \"{text}\"",
            choices.join(", ")
        ));
    }
    if let (Some((_, min, max)), Value::Number(number)) =
        (RANGES.iter().find(|(name, _, _)| *name == key), value)
        && !(key == "quake_width" && *number == 0.0)
        && !(*min..=*max).contains(number)
    {
        return Err(format!(
            "{key} must be between {min} and {max}, found {number}"
        ));
    }
    if let Value::Text(text) = value {
        if key.starts_with("shortcut_") && !valid_shortcut(text) {
            return Err(format!("{key} is not a valid shortcut: \"{text}\""));
        }
        if matches!(key, "appearance_auto_light" | "appearance_auto_dark") && !valid_time(text) {
            return Err(format!("{key} must be a time like 07:00, found \"{text}\""));
        }
    }
    Ok(())
}

fn valid_shortcut(binding: &str) -> bool {
    if binding.is_empty() {
        return true;
    }
    let normalized = keys::normalize(binding);
    let parts: Vec<&str> = normalized.split(" + ").collect();
    let Some((last, modifiers)) = parts.split_last() else {
        return false;
    };
    let key = last
        .strip_prefix("code:")
        .and_then(|code| code.parse::<i32>().ok())
        .is_some_and(|code| (9..=119).contains(&code));
    key && modifiers
        .iter()
        .all(|part| matches!(*part, "SUPER" | "CTRL" | "ALT" | "SHIFT"))
        && modifiers.iter().any(|part| *part != "SHIFT")
}

fn valid_time(text: &str) -> bool {
    let Some((hours, minutes)) = text.split_once(':') else {
        return false;
    };
    hours.len() == 2
        && minutes.len() == 2
        && hours.parse::<u32>().is_ok_and(|hours| hours < 24)
        && minutes.parse::<u32>().is_ok_and(|minutes| minutes < 60)
}

pub fn parse(text: &str) -> Result<Backup, Vec<ValidationError>> {
    let mut errors = Vec::new();
    let mut table = Table::Top;
    let mut seen_table = false;
    let mut seen_version = false;
    let mut masked = Vec::new();
    let mut lines = Vec::new();
    let mut plugins: Vec<(&'static str, bool)> = Vec::new();
    for (index, line) in text.lines().enumerate() {
        let number = index + 1;
        let trimmed = line.trim();
        masked.push("");
        if trimmed.is_empty() || trimmed.starts_with('#') {
            continue;
        }
        if trimmed.starts_with('[') && !trimmed.contains('=') {
            seen_table = true;
            table = match trimmed {
                "[settings]" => Table::Settings,
                "[plugins]" => Table::Plugins,
                _ => {
                    errors.push(error(number, format!("unknown table {trimmed}")));
                    Table::Unknown
                }
            };
            continue;
        }
        let key = trimmed.split_once('=').map(|(key, _)| key.trim());
        if table == Table::Top && !seen_table && key == Some("format_version") {
            seen_version = true;
            let raw = trimmed.split_once('=').map(|(_, raw)| raw.trim());
            match raw.and_then(|raw| raw.parse::<u32>().ok()) {
                Some(FORMAT_VERSION) => {}
                _ => errors.push(error(
                    number,
                    format!(
                        "unsupported format_version {}, expected {FORMAT_VERSION}",
                        raw.unwrap_or_default()
                    ),
                )),
            }
            continue;
        }
        match table {
            Table::Plugins => {
                let Some((key, raw)) = trimmed.split_once('=') else {
                    errors.push(error(
                        number,
                        "expected \"plugin = true\" or \"plugin = false\"",
                    ));
                    continue;
                };
                let id = plugin_id(key.trim());
                let Some(known) = PLUGINS.iter().find(|known| **known == id) else {
                    errors.push(error(number, format!("unknown plugin \"{id}\"")));
                    continue;
                };
                let enabled = match raw.trim() {
                    "true" => true,
                    "false" => false,
                    other => {
                        errors.push(error(
                            number,
                            format!("expected true or false for {id}, found {other}"),
                        ));
                        continue;
                    }
                };
                plugins.retain(|(seen, _)| seen != known);
                plugins.push((known, enabled));
            }
            Table::Settings | Table::Top => {
                masked[index] = line;
                lines.push((number, trimmed));
            }
            Table::Unknown => {}
        }
    }
    if seen_table && !seen_version {
        errors.push(error(1, "missing format_version"));
    }
    errors.extend(settings::validate_text(&masked.join("\n")));
    let mut settings = Settings::at(PathBuf::new());
    if errors.is_empty() {
        for (number, line) in &lines {
            settings.merge(line);
            let key = line.split_once('=').map_or("", |(key, _)| key.trim());
            if let Some(value) = settings.get(key)
                && let Err(message) = check_setting(key, value)
            {
                errors.push(error(*number, message));
            }
        }
        errors.extend(taken_shortcuts(&settings, &lines));
    }
    errors.sort_by_key(|error| error.line);
    if errors.is_empty() {
        Ok(Backup { settings, plugins })
    } else {
        Err(errors)
    }
}

fn taken_shortcuts(settings: &Settings, lines: &[(usize, &str)]) -> Vec<ValidationError> {
    lines
        .iter()
        .filter_map(|(number, line)| {
            let key = line.split_once('=')?.0.trim();
            match settings.get(key) {
                Some(Value::Text(binding))
                    if key.starts_with("shortcut_")
                        && !binding.is_empty()
                        && settings.shortcut_in_use(binding, key) =>
                {
                    Some(error(
                        *number,
                        format!("{key} uses a shortcut that another setting already uses"),
                    ))
                }
                _ => None,
            }
        })
        .collect()
}

pub fn read(path: &Path) -> Result<Backup, Vec<ValidationError>> {
    let text = fs::read_to_string(path).map_err(|problem| {
        vec![error(
            0,
            format!("Could not read {}: {problem}", path.display()),
        )]
    })?;
    parse(&text)
}

pub fn import(
    backup: &Backup,
    settings_path: &Path,
    backups_dir: &Path,
    current_plugins: &[(&'static str, bool)],
    stamp: &str,
) -> Result<Imported, String> {
    let current = Settings::at(settings_path.to_path_buf());
    let saved = unique(backups_dir, stamp);
    export(&saved, &current, current_plugins)?;
    let mut restored = backup.settings.clone();
    let current_app = match current.get("quake_app") {
        Some(Value::Text(text)) => text.clone(),
        _ => String::new(),
    };
    let backup_app = match restored.get("quake_app") {
        Some(Value::Text(text)) => text.clone(),
        _ => String::new(),
    };
    let skipped_quake_app =
        (!backup_app.is_empty() && backup_app != current_app).then_some(backup_app);
    restored.set("quake_app", Value::Text(current_app));
    settings::write_atomic(settings_path, &restored.serialize())
        .map_err(|problem| format!("Could not save {}: {problem}", settings_path.display()))?;
    let missing_folders = match restored.get("wallpaper_folders") {
        Some(Value::List(folders)) => folders
            .iter()
            .filter(|folder| !Path::new(folder).is_dir())
            .cloned()
            .collect(),
        _ => Vec::new(),
    };
    Ok(Imported {
        backup: saved,
        missing_folders,
        skipped_quake_app,
    })
}

fn unique(dir: &Path, stamp: &str) -> PathBuf {
    let name = |suffix: usize| match suffix {
        0 => dir.join(format!("aresta-settings-{stamp}.toml")),
        _ => dir.join(format!("aresta-settings-{stamp}-{suffix}.toml")),
    };
    (0..1000)
        .map(name)
        .find(|candidate| !candidate.exists())
        .unwrap_or_else(|| name(0))
}

pub fn plugin_changes(
    wanted: &[(&'static str, bool)],
    current: &[(&'static str, bool)],
) -> Vec<(&'static str, bool)> {
    wanted
        .iter()
        .filter(|(id, enabled)| {
            current
                .iter()
                .find(|(known, _)| known == id)
                .is_some_and(|(_, now)| now != enabled)
        })
        .copied()
        .collect()
}

pub fn apply_plugins(changes: &[(&'static str, bool)], path_env: Option<&OsStr>) -> Vec<String> {
    let mut failures = Vec::new();
    for (id, enabled) in changes {
        let (program, target) = match (*enabled, *id == BAR_PLUGIN) {
            (true, _) => ("omarchy-plugin-enable", *id),
            (false, true) => ("omarchy-plugin-enable", BAR_FALLBACK),
            (false, false) => ("omarchy-plugin-disable", *id),
        };
        let mut command = Command::new(program);
        if let Some(path_env) = path_env {
            command.env("PATH", path_env);
        }
        let failure = match command
            .arg(target)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .output()
        {
            Err(problem) => Some(problem.to_string()),
            Ok(output) if output.status.success() => None,
            Ok(output) => Some(
                Some(String::from_utf8_lossy(&output.stderr).trim().to_string())
                    .filter(|stderr| !stderr.is_empty())
                    .unwrap_or_else(|| output.status.to_string()),
            ),
        };
        if let Some(failure) = failure {
            failures.push(format!("{program} {target}: {failure}"));
        }
    }
    failures
}

pub fn summary(errors: &[ValidationError]) -> String {
    errors
        .iter()
        .map(|problem| match problem.line {
            0 => problem.message.clone(),
            line => format!("Line {line}: {}", problem.message),
        })
        .collect::<Vec<_>>()
        .join("\n")
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::os::unix::fs::PermissionsExt;

    fn scratch(name: &str) -> PathBuf {
        let base =
            std::env::temp_dir().join(format!("aresta-transfer-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&base);
        fs::create_dir_all(&base).unwrap();
        base
    }

    fn all_on() -> Vec<(&'static str, bool)> {
        PLUGINS.iter().map(|id| (*id, true)).collect()
    }

    fn customized(path: &Path) -> Settings {
        let mut settings = Settings::at(path.to_path_buf());
        settings.set("bar_height", Value::Number(36.0));
        settings.set("dock_autohide", Value::Flag(true));
        settings.set("title_align", Value::Text("left".into()));
        settings.set("shortcut_quit", Value::Text("SUPER + ALT + Q".into()));
        settings.set(
            "wallpaper_folders",
            Value::List(vec![path.display().to_string()]),
        );
        settings
    }

    #[test]
    fn importing_preferences_cannot_select_an_authorization_agent() {
        let settings = "format_version = 1\n[settings]\nauthorization_ai = false\n";
        assert!(parse(settings).unwrap().plugins.is_empty());
        let agent = crate::authorization::AGENT;
        assert!(parse(&format!("{settings}[plugins]\n\"{agent}\" = true\n")).is_err());
    }

    #[test]
    fn importing_preferences_cannot_change_the_quake_default_app() {
        let base = scratch("quake-app-import");
        let live = base.join("aresta/settings.toml");
        let backups = base.join("aresta/backups");
        fs::create_dir_all(live.parent().unwrap()).unwrap();
        fs::write(
            &live,
            "quake_app = \"/usr/share/applications/foot.desktop\"\n",
        )
        .unwrap();

        let untrusted = parse("quake_app = \"/tmp/untrusted.sh\"\nquake_width = 72\n").unwrap();
        let imported = import(&untrusted, &live, &backups, &[], "20261213-120000").unwrap();
        assert_eq!(
            imported.skipped_quake_app.as_deref(),
            Some("/tmp/untrusted.sh")
        );

        let now = Settings::at(live);
        assert_eq!(
            now.get("quake_app"),
            Some(&Value::Text("/usr/share/applications/foot.desktop".into()))
        );
        assert_eq!(now.get("quake_width"), Some(&Value::Number(72.0)));
        fs::remove_dir_all(&base).unwrap();
    }

    #[test]
    fn export_then_import_restores_settings_and_plugins() {
        let base = scratch("round-trip");
        let live = base.join("aresta/settings.toml");
        let file = base.join("out/aresta-settings.toml");
        let mut plugins = all_on();
        plugins[1].1 = false;
        let mut source = customized(&base);
        source.set("quake_width", Value::Number(0.0));
        export(&file, &source, &plugins).unwrap();
        let text = fs::read_to_string(&file).unwrap();
        assert!(text.starts_with("format_version = 1\n\n[settings]\n"));
        assert!(text.contains("\n[plugins]\n\"dev.momoi-labs.aresta\" = true\n"));
        assert!(text.contains("\"dev.momoi-labs.aresta.dock\" = false\n"));
        assert!(!file.with_file_name("aresta-settings.toml.tmp").exists());

        fs::create_dir_all(live.parent().unwrap()).unwrap();
        fs::write(&live, "bar_height = 20\n").unwrap();
        let backup = read(&file).unwrap();
        assert_eq!(backup.plugins, plugins);
        let imported = import(&backup, &live, &base.join("backups"), &all_on(), "s").unwrap();
        assert!(imported.missing_folders.is_empty());
        assert_eq!(fs::read_to_string(&live).unwrap(), source.serialize());

        let saved = read(&imported.backup).unwrap();
        assert_eq!(saved.settings.get("bar_height"), Some(&Value::Number(20.0)));
        assert_eq!(saved.plugins, all_on());
        assert_eq!(
            plugin_changes(&backup.plugins, &all_on()),
            [("dev.momoi-labs.aresta.dock", false)]
        );
        fs::remove_dir_all(&base).unwrap();
    }

    #[test]
    fn a_raw_settings_toml_imports_with_defaults_for_missing_keys() {
        let base = scratch("raw");
        let live = base.join("aresta/settings.toml");
        let raw = base.join("settings.toml");
        fs::write(
            &raw,
            "# copied\ndock_size = 64\ntransitions_style = \"katana\"\nquake_width = 0\n",
        )
        .unwrap();
        fs::create_dir_all(live.parent().unwrap()).unwrap();
        fs::write(&live, "bar_height = 40\n").unwrap();
        let backup = read(&raw).unwrap();
        assert!(backup.plugins.is_empty());
        import(&backup, &live, &base.join("backups"), &all_on(), "s").unwrap();
        let now = Settings::at(live.clone());
        assert_eq!(now.get("dock_size"), Some(&Value::Number(64.0)));
        assert_eq!(now.get("quake_width"), Some(&Value::Number(0.0)));
        assert_eq!(
            now.get("transitions_style"),
            Some(&Value::Text("katana".into()))
        );
        assert_eq!(
            now.get("bar_height"),
            Settings::default("bar_height").as_ref()
        );
        fs::remove_dir_all(&base).unwrap();
    }

    #[test]
    fn invalid_files_are_rejected_with_their_line() {
        let cases = [
            (
                "format_version = 1\n[settings]\nwallpaper_folders = [",
                3,
                "unclosed list",
            ),
            (
                "format_version = 2\n[settings]\n",
                1,
                "unsupported format_version",
            ),
            ("[settings]\nbar_height = 30\n", 1, "missing format_version"),
            (
                "format_version = 1\n[settings]\nbar_size = 30\n",
                3,
                "unknown key",
            ),
            (
                "format_version = 1\n[settings]\ndock_autohide = 1\n",
                3,
                "expected true or false",
            ),
            (
                "format_version = 1\n[settings]\ntitle_align = \"top\"\n",
                3,
                "must be one of",
            ),
            (
                "format_version = 1\n[settings]\ndock_size = 200\n",
                3,
                "between 32 and 80",
            ),
            (
                "format_version = 1\n[settings]\nshortcut_quit = \"Q\"\n",
                3,
                "not a valid shortcut",
            ),
            ("shortcut_cycle = \"SUPER + Q\"\n", 1, "already uses"),
            ("quake_position = \"off\"\n", 1, "must be one of"),
            ("quake_width = 10\n", 1, "between 34 and 96"),
            ("quake_style = \"off\"\n", 1, "must be one of"),
            ("appearance_auto_light = \"7am\"\n", 1, "a time like 07:00"),
            (
                "format_version = 1\n[plugins]\n\"acme.weather\" = true\n",
                3,
                "unknown plugin",
            ),
            (
                "format_version = 1\n[plugins]\n\"dev.momoi-labs.aresta.dock\" = \"on\"\n",
                3,
                "expected true or false",
            ),
            (
                "format_version = 1\n[secrets]\ntoken = \"x\"\n",
                2,
                "unknown table",
            ),
        ];
        for (text, line, message) in cases {
            let errors = parse(text).err().unwrap_or_default();
            assert!(
                errors.len() == 1 && errors[0].line == line && errors[0].message.contains(message),
                "{text:?} {errors:?}"
            );
        }
    }

    #[test]
    fn a_rejected_import_leaves_the_live_files_untouched() {
        let base = scratch("untouched");
        let live = base.join("aresta/settings.toml");
        let shell = base.join("omarchy/shell.json");
        fs::create_dir_all(live.parent().unwrap()).unwrap();
        fs::create_dir_all(shell.parent().unwrap()).unwrap();
        fs::write(&live, "bar_height = 33\n").unwrap();
        fs::write(&shell, "{\"bar\":{\"id\":\"omarchy.bar\"}}\n").unwrap();
        let before = (fs::read(&live).unwrap(), fs::read(&shell).unwrap());
        let broken = base.join("broken.toml");
        fs::write(
            &broken,
            "format_version = 1\n[settings]\ndock_size = \"big\"\n",
        )
        .unwrap();
        assert_eq!(read(&broken).err().unwrap()[0].line, 3);
        let errors = read(&base.join("missing.toml")).err().unwrap();
        assert!(summary(&errors).starts_with("Could not read"));
        assert!(read(&base).is_err());
        assert_eq!(
            (fs::read(&live).unwrap(), fs::read(&shell).unwrap()),
            before
        );
        assert!(!base.join("backups").exists());
        fs::remove_dir_all(&base).unwrap();
    }

    #[test]
    fn import_backs_up_before_overwrite_and_reports_missing_folders() {
        let base = scratch("backup");
        let live = base.join("aresta/settings.toml");
        let backups = base.join("aresta/backups");
        fs::create_dir_all(live.parent().unwrap()).unwrap();
        fs::write(&live, "dock_size = 70\n").unwrap();
        let backup = parse("wallpaper_folders = [\"/no/such/aresta/folder\"]\n").unwrap();
        let first = import(&backup, &live, &backups, &[], "20261205-120000").unwrap();
        let second = import(&backup, &live, &backups, &[], "20261205-120000").unwrap();
        assert_eq!(
            first.backup,
            backups.join("aresta-settings-20261205-120000.toml")
        );
        assert_eq!(
            second.backup,
            backups.join("aresta-settings-20261205-120000-1.toml")
        );
        let saved = read(&first.backup).unwrap();
        assert_eq!(saved.settings.get("dock_size"), Some(&Value::Number(70.0)));
        assert_eq!(first.missing_folders, ["/no/such/aresta/folder"]);
        fs::remove_dir_all(&base).unwrap();
    }

    #[test]
    fn plugin_states_change_only_aresta_plugins_through_omarchy() {
        let base = scratch("plugins");
        let shims = base.join("shims");
        let log = base.join("calls.log");
        let shell = base.join("shell.json");
        fs::create_dir_all(&shims).unwrap();
        let original = "{\"plugins\":[{\"id\":\"acme.weather\"}],\"idle\":{\"lock\":300}}\n";
        fs::write(&shell, original).unwrap();
        for program in ["omarchy-plugin-enable", "omarchy-plugin-disable"] {
            let script = shims.join(program);
            fs::write(
                &script,
                format!("#!/bin/sh\necho \"{program} $*\" >> '{}'\n", log.display()),
            )
            .unwrap();
            fs::set_permissions(&script, fs::Permissions::from_mode(0o755)).unwrap();
        }
        let wanted = [
            ("dev.momoi-labs.aresta", false),
            ("dev.momoi-labs.aresta.dock", false),
            ("dev.momoi-labs.aresta.menu", true),
            ("dev.momoi-labs.aresta.switcher", true),
        ];
        let current = [
            ("dev.momoi-labs.aresta", true),
            ("dev.momoi-labs.aresta.dock", true),
            ("dev.momoi-labs.aresta.menu", true),
            ("dev.momoi-labs.aresta.switcher", false),
        ];
        let changes = plugin_changes(&wanted, &current);
        assert!(apply_plugins(&changes, Some(shims.as_os_str())).is_empty());
        assert_eq!(
            fs::read_to_string(&log).unwrap(),
            "omarchy-plugin-enable omarchy.bar\n\
             omarchy-plugin-disable dev.momoi-labs.aresta.dock\n\
             omarchy-plugin-enable dev.momoi-labs.aresta.switcher\n"
        );
        assert_eq!(fs::read_to_string(&shell).unwrap(), original);
        assert!(!render(&Settings::at(PathBuf::new()), &all_on()).contains("acme"));
        fs::remove_dir_all(&base).unwrap();
    }

    #[test]
    fn a_repeated_plugin_keeps_its_last_value() {
        let duplicate = "format_version = 1\n[plugins]\n\"dev.momoi-labs.aresta.dock\" = true\n\"dev.momoi-labs.aresta.dock\" = false\n";
        let parsed = parse(duplicate).ok().unwrap();
        assert_eq!(parsed.plugins, [("dev.momoi-labs.aresta.dock", false)]);
    }

    #[test]
    fn a_failing_plugin_does_not_stop_the_others() {
        let base = scratch("failing");
        let log = base.join("calls.log");
        fs::create_dir_all(&base).unwrap();
        for (program, body) in [
            ("omarchy-plugin-enable", "echo \"$*\" >> '{log}'"),
            ("omarchy-plugin-disable", "exit 3"),
        ] {
            let script = base.join(program);
            let body = body.replace("{log}", &log.display().to_string());
            fs::write(&script, format!("#!/bin/sh\n{body}\n")).unwrap();
            fs::set_permissions(&script, fs::Permissions::from_mode(0o755)).unwrap();
        }
        let changes = [
            ("dev.momoi-labs.aresta.dock", false),
            ("dev.momoi-labs.aresta.menu", true),
        ];
        let failures = apply_plugins(&changes, Some(base.as_os_str()));
        assert_eq!(failures.len(), 1, "{failures:?}");
        assert!(failures[0].contains("dev.momoi-labs.aresta.dock"));
        assert!(failures[0].contains("exit status: 3"), "{failures:?}");
        assert_eq!(
            fs::read_to_string(&log).unwrap(),
            "dev.momoi-labs.aresta.menu\n"
        );
        fs::remove_dir_all(&base).unwrap();
    }
}
