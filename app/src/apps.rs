use std::collections::HashSet;
use std::ffi::OsStr;
use std::fs;
use std::os::unix::fs::PermissionsExt;
use std::path::{Path, PathBuf};

use crate::health::short_path;
use crate::theme;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct DesktopApp {
    pub id: String,
    pub name: String,
    pub path: PathBuf,
    pub exec: String,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct AppSummary {
    pub label: String,
    pub detail: String,
    pub is_default: bool,
    pub missing: bool,
}

#[derive(Default)]
struct DesktopEntry {
    entry_type: String,
    name: String,
    exec: String,
    try_exec: String,
    only_show_in: Vec<String>,
    not_show_in: Vec<String>,
    hidden: bool,
    no_display: bool,
}

fn unescape_desktop_string(raw: &str) -> String {
    let mut out = String::with_capacity(raw.len());
    let mut chars = raw.chars();
    while let Some(ch) = chars.next() {
        if ch == '\\' {
            match chars.next() {
                Some('s') => out.push(' '),
                Some('n') => out.push('\n'),
                Some('t') => out.push('\t'),
                Some('r') => out.push('\r'),
                Some('\\') => out.push('\\'),
                Some(other) => {
                    out.push('\\');
                    out.push(other);
                }
                None => out.push('\\'),
            }
        } else {
            out.push(ch);
        }
    }
    out
}

fn parse_list(raw: &str) -> Vec<String> {
    raw.split(';')
        .map(str::trim)
        .filter(|item| !item.is_empty())
        .map(String::from)
        .collect()
}

fn parse_desktop_entry(text: &str) -> DesktopEntry {
    let mut entry = DesktopEntry::default();
    let mut section = "";
    for line in text.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() || trimmed.starts_with('#') {
            continue;
        }
        if let Some(header) = trimmed.strip_prefix('[').and_then(|s| s.strip_suffix(']')) {
            if section == "Desktop Entry" {
                break;
            }
            section = header;
            continue;
        }
        if section != "Desktop Entry" {
            continue;
        }
        let Some((key, value)) = trimmed.split_once('=') else {
            continue;
        };
        let key = key.trim();
        let value = value.trim();
        match key {
            "Type" if entry.entry_type.is_empty() => entry.entry_type = value.to_string(),
            "Name" if entry.name.is_empty() => entry.name = unescape_desktop_string(value),
            "Exec" if entry.exec.is_empty() => entry.exec = unescape_desktop_string(value),
            "TryExec" if entry.try_exec.is_empty() => {
                entry.try_exec = unescape_desktop_string(value);
            }
            "OnlyShowIn" if entry.only_show_in.is_empty() => {
                entry.only_show_in = parse_list(value);
            }
            "NotShowIn" if entry.not_show_in.is_empty() => {
                entry.not_show_in = parse_list(value);
            }
            "Hidden" => entry.hidden = value == "true",
            "NoDisplay" => entry.no_display = value == "true",
            _ => {}
        }
    }
    entry
}

fn is_executable_file(path: &Path) -> bool {
    fs::metadata(path).is_ok_and(|meta| meta.is_file() && (meta.permissions().mode() & 0o111 != 0))
}

fn executable_exists(program: &str, path_env: Option<&OsStr>) -> bool {
    if program.is_empty() {
        return true;
    }
    let path = Path::new(program);
    if path.is_absolute() || program.contains('/') {
        return is_executable_file(path);
    }
    let Some(path_env) = path_env else {
        return false;
    };
    std::env::split_paths(path_env).any(|dir| is_executable_file(&dir.join(program)))
}

fn visible_in_desktop(entry: &DesktopEntry, desktops: &[String]) -> bool {
    if !entry.only_show_in.is_empty()
        && !entry
            .only_show_in
            .iter()
            .any(|name| desktops.iter().any(|cur| cur.eq_ignore_ascii_case(name)))
    {
        return false;
    }
    if entry
        .not_show_in
        .iter()
        .any(|name| desktops.iter().any(|cur| cur.eq_ignore_ascii_case(name)))
    {
        return false;
    }
    true
}

fn current_desktops() -> Vec<String> {
    let raw = std::env::var("XDG_CURRENT_DESKTOP").unwrap_or_else(|_| "Hyprland".to_string());
    let list: Vec<String> = raw
        .split(':')
        .map(str::trim)
        .filter(|name| !name.is_empty())
        .map(String::from)
        .collect();
    if list.is_empty() {
        vec!["Hyprland".to_string()]
    } else {
        list
    }
}

pub fn application_dirs_from(
    home: &Path,
    xdg_data_home: Option<&OsStr>,
    xdg_data_dirs: Option<&OsStr>,
) -> Vec<PathBuf> {
    let mut dirs = Vec::new();
    let mut push = |dir: PathBuf| {
        if !dirs.contains(&dir) {
            dirs.push(dir);
        }
    };

    let data_home = xdg_data_home
        .map(PathBuf::from)
        .filter(|path| path.is_absolute())
        .unwrap_or_else(|| home.join(".local/share"));
    push(data_home.join("applications"));

    let data_dirs = xdg_data_dirs
        .filter(|value| !value.is_empty())
        .unwrap_or_else(|| OsStr::new("/usr/local/share:/usr/share"));
    for dir in std::env::split_paths(data_dirs) {
        if dir.is_absolute() {
            push(dir.join("applications"));
        }
    }

    push(home.join(".local/share/flatpak/exports/share/applications"));
    push(PathBuf::from("/var/lib/flatpak/exports/share/applications"));
    dirs
}

pub fn application_dirs() -> Vec<PathBuf> {
    application_dirs_from(
        &theme::home(),
        std::env::var_os("XDG_DATA_HOME").as_deref(),
        std::env::var_os("XDG_DATA_DIRS").as_deref(),
    )
}

fn collect_desktop_files(root: &Path, dir: &Path, depth: usize, out: &mut Vec<(String, PathBuf)>) {
    if depth > 2 {
        return;
    }
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    let mut items: Vec<_> = entries.flatten().collect();
    items.sort_by_key(|entry| entry.file_name());
    for entry in items {
        let path = entry.path();
        let Ok(meta) = fs::metadata(&path) else {
            continue;
        };
        if meta.is_dir() {
            if entry.file_type().is_ok_and(|ft| !ft.is_symlink()) {
                collect_desktop_files(root, &path, depth + 1, out);
            }
            continue;
        }
        if !meta.is_file() {
            continue;
        }
        let is_desktop = path
            .extension()
            .and_then(|ext| ext.to_str())
            .is_some_and(|ext| ext.eq_ignore_ascii_case("desktop"));
        if !is_desktop {
            continue;
        }
        let Ok(relative) = path.strip_prefix(root) else {
            continue;
        };
        let id = relative
            .iter()
            .map(|part| part.to_string_lossy())
            .collect::<Vec<_>>()
            .join("-");
        out.push((id, path));
    }
}

pub fn installed_in(
    dirs: &[PathBuf],
    path_env: Option<&OsStr>,
    desktops: &[String],
) -> Vec<DesktopApp> {
    let mut seen = HashSet::new();
    let mut apps = Vec::new();

    for dir in dirs {
        let mut files = Vec::new();
        collect_desktop_files(dir, dir, 0, &mut files);
        for (id, path) in files {
            if !seen.insert(id.clone()) {
                continue;
            }
            let Ok(text) = fs::read_to_string(&path) else {
                continue;
            };
            let entry = parse_desktop_entry(&text);
            if entry.hidden
                || entry.no_display
                || entry.entry_type != "Application"
                || entry.name.is_empty()
                || entry.exec.is_empty()
                || !visible_in_desktop(&entry, desktops)
                || !executable_exists(&entry.try_exec, path_env)
            {
                continue;
            }
            apps.push(DesktopApp {
                id,
                name: entry.name,
                path,
                exec: entry.exec,
            });
        }
    }

    apps.sort_by(|a, b| {
        a.name
            .to_lowercase()
            .cmp(&b.name.to_lowercase())
            .then_with(|| a.id.to_lowercase().cmp(&b.id.to_lowercase()))
    });
    apps
}

pub fn installed() -> Vec<DesktopApp> {
    installed_in(
        &application_dirs(),
        std::env::var_os("PATH").as_deref(),
        &current_desktops(),
    )
}

fn expand_home(spec: &str, home: &Path) -> PathBuf {
    if spec == "~" {
        return home.to_path_buf();
    }
    if let Some(rest) = spec.strip_prefix("~/") {
        return home.join(rest);
    }
    PathBuf::from(spec)
}

fn find_desktop_in(id: &str, dirs: &[PathBuf]) -> Option<PathBuf> {
    for dir in dirs {
        let direct = dir.join(id);
        if direct.is_file() {
            return Some(direct);
        }
        if id.contains('-') {
            let nested = dir.join(id.replace('-', "/"));
            if nested.is_file() {
                return Some(nested);
            }
        }
    }
    None
}

fn file_label(path: &Path) -> String {
    path.file_name()
        .map(|name| name.to_string_lossy().to_string())
        .filter(|name| !name.is_empty())
        .unwrap_or_else(|| path.display().to_string())
}

fn desktop_stem(path: &Path) -> String {
    path.file_stem()
        .map(|name| name.to_string_lossy().to_string())
        .filter(|name| !name.is_empty())
        .unwrap_or_else(|| file_label(path))
}

pub fn valid_spec(spec: &str) -> Result<(), String> {
    if spec.contains(['"', '\n', '\r']) {
        return Err("App paths cannot contain double quotes or newlines".to_string());
    }
    Ok(())
}

pub fn describe_with(
    spec: &str,
    home: &Path,
    dirs: &[PathBuf],
    path_env: Option<&OsStr>,
) -> AppSummary {
    let trimmed = spec.trim();
    if trimmed.is_empty() {
        return AppSummary {
            label: "Omarchy default".to_string(),
            detail: "Opens Omarchy's default agent when the console starts empty.".to_string(),
            is_default: true,
            missing: false,
        };
    }

    if valid_spec(trimmed).is_err() {
        return AppSummary {
            label: trimmed.to_string(),
            detail: "Invalid path · double quotes and newlines are not supported".to_string(),
            is_default: false,
            missing: true,
        };
    }

    if trimmed.to_ascii_lowercase().ends_with(".desktop") {
        let path = if trimmed.starts_with('/') || trimmed.starts_with("~/") {
            expand_home(trimmed, home)
        } else if !trimmed.contains('/') {
            find_desktop_in(trimmed, dirs).unwrap_or_else(|| PathBuf::from(trimmed))
        } else {
            PathBuf::from(trimmed)
        };
        if path.is_file()
            && let Ok(text) = fs::read_to_string(&path)
        {
            let entry = parse_desktop_entry(&text);
            let label = if entry.name.is_empty() {
                desktop_stem(&path)
            } else {
                entry.name
            };
            let shown = short_path(&path, home);
            if entry.hidden {
                return AppSummary {
                    label,
                    detail: format!("Hidden desktop shortcut · {shown}"),
                    is_default: false,
                    missing: true,
                };
            }
            if entry.entry_type != "Application" {
                return AppSummary {
                    label,
                    detail: format!("Not an Application shortcut · {shown}"),
                    is_default: false,
                    missing: true,
                };
            }
            if entry.exec.is_empty() {
                return AppSummary {
                    label,
                    detail: format!("Desktop shortcut has no Exec command · {shown}"),
                    is_default: false,
                    missing: true,
                };
            }
            if !executable_exists(&entry.try_exec, path_env) {
                return AppSummary {
                    label,
                    detail: format!("App binary not found ({}) · {shown}", entry.try_exec),
                    is_default: false,
                    missing: true,
                };
            }
            return AppSummary {
                label,
                detail: shown,
                is_default: false,
                missing: false,
            };
        }
        return AppSummary {
            label: desktop_stem(&path),
            detail: format!("Not found · {}", short_path(&path, home)),
            is_default: false,
            missing: true,
        };
    }

    if trimmed.starts_with('/') || trimmed.starts_with("~/") {
        let expanded = expand_home(trimmed, home);
        let shown = short_path(&expanded, home);
        if let Ok(meta) = fs::metadata(&expanded)
            && meta.is_file()
        {
            if meta.permissions().mode() & 0o111 != 0 {
                return AppSummary {
                    label: file_label(&expanded),
                    detail: shown,
                    is_default: false,
                    missing: false,
                };
            }
            return AppSummary {
                label: file_label(&expanded),
                detail: format!("Not executable · {shown}"),
                is_default: false,
                missing: true,
            };
        }
        return AppSummary {
            label: file_label(&expanded),
            detail: format!("Not found · {shown}"),
            is_default: false,
            missing: true,
        };
    }

    AppSummary {
        label: trimmed.to_string(),
        detail: "Choose an executable file path or a .desktop shortcut".to_string(),
        is_default: false,
        missing: true,
    }
}

pub fn describe(spec: &str) -> AppSummary {
    describe_with(
        spec,
        &theme::home(),
        &application_dirs(),
        std::env::var_os("PATH").as_deref(),
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    fn scratch(name: &str) -> PathBuf {
        let base = std::env::temp_dir().join(format!("aresta-apps-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&base);
        fs::create_dir_all(&base).unwrap();
        base
    }

    fn make_executable(path: &Path) {
        fs::set_permissions(path, fs::Permissions::from_mode(0o755)).unwrap();
    }

    #[test]
    fn installed_apps_honor_priority_desktop_filters_exec_bits_and_action_sections() {
        let base = scratch("installed");
        let user = base.join("user");
        let system = base.join("system");
        let bin = base.join("bin");
        fs::create_dir_all(&user).unwrap();
        fs::create_dir_all(&system).unwrap();
        fs::create_dir_all(&bin).unwrap();

        let foot_bin = bin.join("foot");
        fs::write(&foot_bin, "#!/bin/sh\n").unwrap();
        make_executable(&foot_bin);

        let noexec_bin = bin.join("noexec");
        fs::write(&noexec_bin, "#!/bin/sh\n").unwrap();
        fs::set_permissions(&noexec_bin, fs::Permissions::from_mode(0o644)).unwrap();

        fs::write(
            system.join("foot.desktop"),
            "[Desktop Entry]\nType=Application\nName=System Foot\nTryExec=foot\nExec=foot\n\n[Desktop Action New]\nName=New Window\nExec=foot --new\n",
        )
        .unwrap();
        fs::write(
            user.join("foot.desktop"),
            "[Desktop Entry]\nType=Application\nName=Foot\nExec=foot\n\n[Desktop Action New]\nName=Action Name\nExec=foot -N\n",
        )
        .unwrap();
        fs::write(
            system.join("hidden.desktop"),
            "[Desktop Entry]\nType=Application\nName=Visible In System\nExec=true\n",
        )
        .unwrap();
        fs::write(
            user.join("hidden.desktop"),
            "[Desktop Entry]\nType=Application\nName=Hidden Override\nExec=true\nNoDisplay=true\n",
        )
        .unwrap();
        fs::write(
            system.join("gnome-only.desktop"),
            "[Desktop Entry]\nType=Application\nName=GNOME Only\nExec=true\nOnlyShowIn=GNOME;\n",
        )
        .unwrap();
        fs::write(
            system.join("not-hypr.desktop"),
            "[Desktop Entry]\nType=Application\nName=Not Hyprland\nExec=true\nNotShowIn=Hyprland;\n",
        )
        .unwrap();
        fs::write(
            system.join("noexec-tryexec.desktop"),
            "[Desktop Entry]\nType=Application\nName=NoExec\nTryExec=noexec\nExec=noexec\n",
        )
        .unwrap();
        fs::write(
            user.join("alpha.desktop"),
            "[Desktop Entry]\nType=Application\nName=Alpha\\sApp\nExec=alpha\n",
        )
        .unwrap();

        let apps = installed_in(
            &[user.clone(), system.clone()],
            Some(bin.as_os_str()),
            &["Hyprland".to_string()],
        );
        let names: Vec<(&str, &str)> = apps
            .iter()
            .map(|app| (app.name.as_str(), app.id.as_str()))
            .collect();
        assert_eq!(
            names,
            [("Alpha App", "alpha.desktop"), ("Foot", "foot.desktop")]
        );
        assert_eq!(apps[1].path, user.join("foot.desktop"));
        assert_eq!(apps[1].exec, "foot");

        fs::remove_dir_all(&base).unwrap();
    }

    #[test]
    fn describe_handles_default_desktop_shortcuts_executables_and_invalid_inputs() {
        let base = scratch("describe");
        let home = base.join("home");
        let apps_dir = home.join(".local/share/applications");
        let nested_dir = apps_dir.join("kde");
        let bin_dir = home.join(".local/bin");
        fs::create_dir_all(&nested_dir).unwrap();
        fs::create_dir_all(&bin_dir).unwrap();

        let desktop = apps_dir.join("omarchy-terminal.desktop");
        fs::write(
            &desktop,
            "[Desktop Entry]\nType=Application\nName=Terminal\nExec=omarchy-launch-terminal\n\n[Desktop Action New]\nName=Ignored\nExec=ignored\n",
        )
        .unwrap();
        let nested = nested_dir.join("konsole.desktop");
        fs::write(
            &nested,
            "[Desktop Entry]\nType=Application\nName=Konsole\nExec=konsole\n",
        )
        .unwrap();
        let hidden = apps_dir.join("hidden.desktop");
        fs::write(
            &hidden,
            "[Desktop Entry]\nType=Application\nName=Hidden\nExec=true\nHidden=true\n",
        )
        .unwrap();

        let script = bin_dir.join("my console.sh");
        fs::write(&script, "#!/bin/sh\n").unwrap();
        make_executable(&script);

        let nonexec = bin_dir.join("plain.txt");
        fs::write(&nonexec, "not executable\n").unwrap();
        fs::set_permissions(&nonexec, fs::Permissions::from_mode(0o644)).unwrap();

        let dirs = vec![apps_dir.clone()];

        let default = describe_with("", &home, &dirs, None);
        assert_eq!(default.label, "Omarchy default");
        assert!(default.is_default);
        assert!(!default.missing);

        let by_path = describe_with(&desktop.display().to_string(), &home, &dirs, None);
        assert_eq!(by_path.label, "Terminal");
        assert_eq!(
            by_path.detail,
            "~/.local/share/applications/omarchy-terminal.desktop"
        );
        assert!(!by_path.missing);

        let by_id = describe_with("omarchy-terminal.desktop", &home, &dirs, None);
        assert_eq!(by_id.label, "Terminal");
        assert!(!by_id.missing);

        let by_nested = describe_with("kde-konsole.desktop", &home, &dirs, None);
        assert_eq!(by_nested.label, "Konsole");
        assert!(!by_nested.missing);

        let by_hidden = describe_with(&hidden.display().to_string(), &home, &dirs, None);
        assert!(by_hidden.missing);
        assert!(by_hidden.detail.starts_with("Hidden"));

        let by_file = describe_with(&script.display().to_string(), &home, &dirs, None);
        assert_eq!(by_file.label, "my console.sh");
        assert_eq!(by_file.detail, "~/.local/bin/my console.sh");
        assert!(!by_file.missing);

        let by_nonexec = describe_with(&nonexec.display().to_string(), &home, &dirs, None);
        assert_eq!(by_nonexec.label, "plain.txt");
        assert!(by_nonexec.detail.starts_with("Not executable"));
        assert!(by_nonexec.missing);

        let missing = describe_with("~/no-such-app.desktop", &home, &dirs, None);
        assert_eq!(missing.label, "no-such-app");
        assert!(missing.detail.starts_with("Not found"));
        assert!(missing.missing);

        let quoted = describe_with("ghostty --title \"My Console\"", &home, &dirs, None);
        assert!(quoted.missing);

        let bare_cmd = describe_with("ghostty -e tmux", &home, &dirs, None);
        assert!(bare_cmd.missing);

        fs::remove_dir_all(&base).unwrap();
    }
}
