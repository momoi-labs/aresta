use std::fs;
use std::path::Path;
use std::process::{Command, Stdio};

use crate::settings::{self, Settings, SettingsCheck, Value};

pub const TITLEBARS_PLUGIN_PATH: &str = "/usr/lib/omarchy-hyprland-titlebars/titlebars.so";

pub const SHELL_PLUGINS: [&str; 6] = [
    "dev.momoi-labs.aresta",
    "dev.momoi-labs.aresta.dock",
    "dev.momoi-labs.aresta.menu",
    "dev.momoi-labs.aresta.switcher",
    "dev.momoi-labs.aresta.control-center",
    "dev.momoi-labs.aresta.animations",
];

pub const THEME_NAMES: [&str; 2] = ["aresta-light", "aresta-dark"];

#[derive(Debug)]
pub(crate) enum LuaToken {
    Ident(String, usize),
    Str(String, usize),
    Symbol(char),
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct HealthIssue {
    pub kind: &'static str,
    pub title: String,
    pub subtitle: String,
    pub command: String,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct PassedCheck {
    pub label: String,
    pub detail: String,
    pub status: String,
}

pub struct HealthEnv<'a> {
    pub blurred_shadow: bool,
    pub hyprbars_loaded: bool,
    pub auto_timer_active: bool,
    pub hypr_dir: &'a Path,
    pub omarchy_dir: &'a Path,
    pub settings_path: &'a Path,
    pub titlebars_path: &'a Path,
    pub windows_plugin_path: &'a Path,
    pub home: &'a Path,
}

pub fn short_path(path: &Path, home: &Path) -> String {
    path.strip_prefix(home)
        .map(|rest| format!("~/{}", rest.display()))
        .unwrap_or_else(|_| path.display().to_string())
}

pub(crate) fn tokenize_lua(source: &str) -> Vec<LuaToken> {
    let bytes = source.as_bytes();
    let len = bytes.len();
    let mut index = 0;
    let mut line = 1;
    let mut tokens = Vec::new();

    while index < len {
        let ch = bytes[index];
        if ch == b'\n' {
            line += 1;
            index += 1;
            continue;
        }
        if ch.is_ascii_whitespace() {
            index += 1;
            continue;
        }
        if ch == b'-' && index + 1 < len && bytes[index + 1] == b'-' {
            index += 2;
            if index + 1 < len && bytes[index] == b'[' && bytes[index + 1] == b'[' {
                index += 2;
                while index + 1 < len && !(bytes[index] == b']' && bytes[index + 1] == b']') {
                    if bytes[index] == b'\n' {
                        line += 1;
                    }
                    index += 1;
                }
                index = (index + 2).min(len);
            } else {
                while index < len && bytes[index] != b'\n' {
                    index += 1;
                }
            }
            continue;
        }
        if ch == b'"' || ch == b'\'' {
            let quote = ch;
            let start_line = line;
            index += 1;
            let mut text = String::new();
            while index < len && bytes[index] != quote {
                if bytes[index] == b'\\' && index + 1 < len {
                    index += 1;
                }
                if bytes[index] == b'\n' {
                    line += 1;
                }
                text.push(bytes[index] as char);
                index += 1;
            }
            if index < len {
                index += 1;
            }
            tokens.push(LuaToken::Str(text, start_line));
            continue;
        }
        if ch.is_ascii_alphabetic() || ch == b'_' {
            let start = index;
            while index < len && (bytes[index].is_ascii_alphanumeric() || bytes[index] == b'_') {
                index += 1;
            }
            tokens.push(LuaToken::Ident(source[start..index].to_string(), line));
            continue;
        }
        tokens.push(LuaToken::Symbol(ch as char));
        index += 1;
    }

    tokens
}

fn flag(settings: &Settings, key: &str) -> bool {
    matches!(settings.get(key), Some(Value::Flag(true)))
}

fn is_aresta_module(name: &str) -> bool {
    matches!(name, "hypr.aresta" | "hypr/aresta")
}

fn is_aresta_lua_path(path: &str) -> bool {
    path == "aresta.lua" || path.ends_with("/aresta.lua")
}

pub fn hyprland_loads_aresta(source: &str) -> bool {
    let tokens = tokenize_lua(source);
    let mut index = 0;
    while index < tokens.len() {
        match &tokens[index] {
            LuaToken::Ident(name, _) if name == "require" => {
                let mut cursor = index + 1;
                if matches!(tokens.get(cursor), Some(LuaToken::Symbol('('))) {
                    cursor += 1;
                }
                if let Some(LuaToken::Str(module, _)) = tokens.get(cursor)
                    && is_aresta_module(module)
                {
                    return true;
                }
            }
            LuaToken::Ident(name, _)
                if name == "pcall"
                    && matches!(tokens.get(index + 1), Some(LuaToken::Symbol('(')))
                    && matches!(tokens.get(index + 2), Some(LuaToken::Ident(fn_name, _)) if fn_name == "require")
                    && matches!(tokens.get(index + 3), Some(LuaToken::Symbol(','))) =>
            {
                if let Some(LuaToken::Str(module, _)) = tokens.get(index + 4)
                    && is_aresta_module(module)
                {
                    return true;
                }
            }
            LuaToken::Ident(name, _) if name == "dofile" => match tokens.get(index + 1) {
                Some(LuaToken::Str(path, _)) if is_aresta_lua_path(path) => return true,
                Some(LuaToken::Symbol('(')) => {
                    let mut depth = 1usize;
                    let mut cursor = index + 2;
                    while cursor < tokens.len() && depth > 0 {
                        match &tokens[cursor] {
                            LuaToken::Symbol('(') => depth += 1,
                            LuaToken::Symbol(')') => depth -= 1,
                            LuaToken::Str(path, _) if is_aresta_lua_path(path) => return true,
                            _ => {}
                        }
                        cursor += 1;
                    }
                }
                _ => {}
            },
            _ => {}
        }
        index += 1;
    }
    false
}

pub fn auto_timer_active() -> bool {
    Command::new("systemctl")
        .args(["--user", "is-active", "aresta-auto.timer"])
        .stdin(Stdio::null())
        .stderr(Stdio::null())
        .output()
        .is_ok_and(|output| {
            output.status.success() && String::from_utf8_lossy(&output.stdout).trim() == "active"
        })
}

fn check_settings_file(
    env: &HealthEnv<'_>,
    issues: &mut Vec<HealthIssue>,
    passed: &mut Vec<PassedCheck>,
) {
    let display_path = short_path(env.settings_path, env.home);
    match settings::validate_file(env.settings_path) {
        SettingsCheck::Valid => passed.push(PassedCheck {
            label: "settings.toml is valid".to_string(),
            detail: display_path,
            status: "ok".to_string(),
        }),
        SettingsCheck::Missing => passed.push(PassedCheck {
            label: "settings.toml is valid".to_string(),
            detail: display_path,
            status: "defaults".to_string(),
        }),
        SettingsCheck::Invalid(errors) => {
            let first = &errors[0];
            let extra = errors.len() - 1;
            let title = if extra == 0 {
                "settings.toml has an error".to_string()
            } else {
                format!("settings.toml has {} errors", errors.len())
            };
            let subtitle = if extra == 0 {
                format!(
                    "Line {}: {}. Aresta uses defaults until it is fixed.",
                    first.line, first.message
                )
            } else {
                let noun = if extra == 1 { "error" } else { "errors" };
                format!(
                    "Line {}: {} (+{extra} more {noun}). Aresta uses defaults until it is fixed.",
                    first.line, first.message
                )
            };
            issues.push(HealthIssue {
                kind: "err",
                title,
                subtitle,
                command: format!("$EDITOR {display_path}"),
            });
        }
        SettingsCheck::Unreadable(error) => {
            issues.push(HealthIssue {
                kind: "err",
                title: "settings.toml could not be read".to_string(),
                subtitle: format!(
                    "{display_path}: {error}. Aresta uses defaults until it is fixed."
                ),
                command: format!("$EDITOR {display_path}"),
            });
        }
    }
}

fn check_hyprland_plugins(
    settings: &Settings,
    env: &HealthEnv<'_>,
    issues: &mut Vec<HealthIssue>,
    passed: &mut Vec<PassedCheck>,
) {
    if flag(settings, "traffic_lights_enabled") {
        let titlebars_display = short_path(env.titlebars_path, env.home);
        if env.hyprbars_loaded {
            passed.push(PassedCheck {
                label: "hyprbars is loaded".to_string(),
                detail: "plugin:hyprbars".to_string(),
                status: "loaded".to_string(),
            });
        } else if !env.titlebars_path.is_file() {
            issues.push(HealthIssue {
                kind: "warn",
                title: "omarchy-hyprland-titlebars is not installed".to_string(),
                subtitle: format!("Traffic-light title bars need {titlebars_display}."),
                command: "sudo pacman -S omarchy-hyprland-titlebars".to_string(),
            });
        } else {
            issues.push(HealthIssue {
                kind: "warn",
                title: "hyprbars is not loaded".to_string(),
                subtitle: "Title bars are not loaded. It may need an update or rebuild for the running Hyprland version.".to_string(),
                command: format!("hyprctl plugin load {titlebars_display}"),
            });
        }
    }

    if flag(settings, "windows_enabled") {
        let windows_display = short_path(env.windows_plugin_path, env.home);
        if env.blurred_shadow {
            passed.push(PassedCheck {
                label: "aresta-windows is loaded".to_string(),
                detail: "plugin:aresta-windows".to_string(),
                status: "loaded".to_string(),
            });
        } else if env.windows_plugin_path.is_file() {
            issues.push(HealthIssue {
                kind: "warn",
                title: "aresta-windows is not loaded".to_string(),
                subtitle: "The square title bar seam and blurred shadow plugin is not loaded. It may need a rebuild for the running Hyprland version.".to_string(),
                command: format!("hyprctl plugin load {windows_display}"),
            });
        } else {
            issues.push(HealthIssue {
                kind: "warn",
                title: "aresta-windows is not installed".to_string(),
                subtitle: format!(
                    "{windows_display} is missing. Aresta falls back to round top corners and an even shadow. Re-run ./install.sh from your Aresta checkout."
                ),
                command: "./install.sh".to_string(),
            });
        }
    }
}

fn check_auto_timer(
    settings: &Settings,
    env: &HealthEnv<'_>,
    issues: &mut Vec<HealthIssue>,
    passed: &mut Vec<PassedCheck>,
) {
    if env.auto_timer_active {
        passed.push(PassedCheck {
            label: "aresta-auto.timer is active".to_string(),
            detail: "aresta-auto.timer".to_string(),
            status: "active".to_string(),
        });
    } else if flag(settings, "appearance_auto") {
        issues.push(HealthIssue {
            kind: "warn",
            title: "aresta-auto.timer is not active".to_string(),
            subtitle: "Automatic light and dark switching will not run.".to_string(),
            command: "systemctl --user enable --now aresta-auto.timer".to_string(),
        });
    }
}

fn check_aresta_lua(
    env: &HealthEnv<'_>,
    issues: &mut Vec<HealthIssue>,
    passed: &mut Vec<PassedCheck>,
) {
    let aresta_lua = env.hypr_dir.join("aresta.lua");
    let hyprland_lua = env.hypr_dir.join("hyprland.lua");
    let aresta_display = short_path(&aresta_lua, env.home);
    let hyprland_display = short_path(&hyprland_lua, env.home);

    if !aresta_lua.is_file() {
        let broken = fs::symlink_metadata(&aresta_lua).is_ok();
        let (title, subtitle) = if broken {
            (
                "aresta.lua link is broken".to_string(),
                format!(
                    "{aresta_display} points to a missing file. Re-run ./install.sh from your Aresta checkout."
                ),
            )
        } else {
            (
                "aresta.lua is missing".to_string(),
                format!(
                    "{aresta_display} was not found. Hyprland rules will not apply. Re-run ./install.sh from your Aresta checkout."
                ),
            )
        };
        issues.push(HealthIssue {
            kind: "warn",
            title,
            subtitle,
            command: "./install.sh".to_string(),
        });
        return;
    }

    if !hyprland_lua.is_file() {
        issues.push(HealthIssue {
            kind: "warn",
            title: "hyprland.lua is missing".to_string(),
            subtitle: format!("{hyprland_display} was not found, so aresta.lua is not loaded. Re-run ./install.sh from your Aresta checkout."),
            command: "./install.sh".to_string(),
        });
        return;
    }

    if fs::read_to_string(&hyprland_lua).is_ok_and(|content| hyprland_loads_aresta(&content)) {
        passed.push(PassedCheck {
            label: "aresta.lua is loaded".to_string(),
            detail: hyprland_display,
            status: "ok".to_string(),
        });
    } else {
        issues.push(HealthIssue {
            kind: "warn",
            title: "aresta.lua is not loaded".to_string(),
            subtitle: format!(
                "{hyprland_display} does not require hypr.aresta. Place it before require(\"default.hypr.toggles\") so Omarchy toggles keep priority."
            ),
            command: format!("echo 'require(\"hypr.aresta\")' >> {hyprland_display}"),
        });
    }
}

fn check_shell_plugins(
    env: &HealthEnv<'_>,
    issues: &mut Vec<HealthIssue>,
    passed: &mut Vec<PassedCheck>,
) {
    let plugins_dir = env.omarchy_dir.join("plugins");
    let mut affected = Vec::new();
    for id in SHELL_PLUGINS {
        let path = plugins_dir.join(id);
        if !path.is_dir() {
            let state = if fs::symlink_metadata(&path).is_ok() {
                "broken"
            } else {
                "missing"
            };
            affected.push(format!("{id} ({state})"));
        }
    }
    if affected.is_empty() {
        passed.push(PassedCheck {
            label: "Aresta shell plugins linked".to_string(),
            detail: short_path(&plugins_dir, env.home),
            status: format!("{} linked", SHELL_PLUGINS.len()),
        });
    } else {
        let title = if affected.len() == 1 {
            "1 Aresta shell plugin link is missing or broken".to_string()
        } else {
            format!(
                "{} Aresta shell plugin links are missing or broken",
                affected.len()
            )
        };
        issues.push(HealthIssue {
            kind: "warn",
            title,
            subtitle: format!(
                "Affected in {}: {}. Re-run ./install.sh from your Aresta checkout.",
                short_path(&plugins_dir, env.home),
                affected.join(", ")
            ),
            command: "./install.sh".to_string(),
        });
    }
}

fn check_themes_and_hook(
    env: &HealthEnv<'_>,
    issues: &mut Vec<HealthIssue>,
    passed: &mut Vec<PassedCheck>,
) {
    let themes_dir = env.omarchy_dir.join("themes");
    let hook_path = env.omarchy_dir.join("hooks/theme-set.d/aresta-wallpaper");
    let mut affected = Vec::new();
    for name in THEME_NAMES {
        let path = themes_dir.join(name);
        if !path.is_dir() {
            let state = if fs::symlink_metadata(&path).is_ok() {
                "broken"
            } else {
                "missing"
            };
            affected.push(format!("{} ({state})", short_path(&path, env.home)));
        }
    }
    if !hook_path.is_file() {
        let state = if fs::symlink_metadata(&hook_path).is_ok() {
            "broken"
        } else {
            "missing"
        };
        affected.push(format!("{} ({state})", short_path(&hook_path, env.home)));
    }
    if affected.is_empty() {
        passed.push(PassedCheck {
            label: "Themes and wallpaper hook linked".to_string(),
            detail: format!(
                "{}, {}",
                short_path(&themes_dir, env.home),
                short_path(&hook_path, env.home)
            ),
            status: "ok".to_string(),
        });
    } else {
        let title = if affected.len() == 1 {
            "Theme or wallpaper hook link is missing or broken"
        } else {
            "Theme and wallpaper hook links are missing or broken"
        };
        issues.push(HealthIssue {
            kind: "warn",
            title: title.to_string(),
            subtitle: format!(
                "Affected: {}. Re-run ./install.sh from your Aresta checkout.",
                affected.join(", ")
            ),
            command: "./install.sh".to_string(),
        });
    }
}

pub fn run(settings: &Settings, env: &HealthEnv<'_>) -> (Vec<HealthIssue>, Vec<PassedCheck>) {
    let mut issues = Vec::new();
    let mut passed = Vec::new();
    check_settings_file(env, &mut issues, &mut passed);
    check_hyprland_plugins(settings, env, &mut issues, &mut passed);
    check_auto_timer(settings, env, &mut issues, &mut passed);
    check_aresta_lua(env, &mut issues, &mut passed);
    check_shell_plugins(env, &mut issues, &mut passed);
    check_themes_and_hook(env, &mut issues, &mut passed);
    (issues, passed)
}

#[cfg(test)]
pub(crate) mod test_support {
    use std::fs;
    use std::path::PathBuf;

    use crate::health::{HealthEnv, SHELL_PLUGINS, THEME_NAMES};
    use crate::settings::Settings;

    pub(crate) struct TestHost {
        pub base: PathBuf,
        pub home: PathBuf,
        pub toggles_dir: PathBuf,
        pub hypr_dir: PathBuf,
        pub omarchy_dir: PathBuf,
        pub settings_path: PathBuf,
        pub titlebars_path: PathBuf,
        pub windows_plugin_path: PathBuf,
    }

    impl TestHost {
        pub(crate) fn healthy(name: &str) -> Self {
            let base =
                std::env::temp_dir().join(format!("aresta-check-{name}-{}", std::process::id()));
            let _ = fs::remove_dir_all(&base);
            let home = base.join("home");
            let toggles_dir = base.join("state/omarchy/toggles/hypr");
            let hypr_dir = home.join(".config/hypr");
            let omarchy_dir = home.join(".config/omarchy");
            let settings_path = home.join(".config/aresta/settings.toml");
            let titlebars_path = base.join("usr/lib/omarchy-hyprland-titlebars/titlebars.so");
            let windows_plugin_path = home.join(".local/lib/aresta/aresta-windows.so");

            fs::create_dir_all(&toggles_dir).unwrap();
            fs::create_dir_all(&hypr_dir).unwrap();
            fs::create_dir_all(settings_path.parent().unwrap()).unwrap();
            fs::create_dir_all(titlebars_path.parent().unwrap()).unwrap();
            fs::create_dir_all(windows_plugin_path.parent().unwrap()).unwrap();

            fs::write(&settings_path, "bar_height = 29\n").unwrap();
            fs::write(&titlebars_path, "so").unwrap();
            fs::write(&windows_plugin_path, "so").unwrap();
            fs::write(hypr_dir.join("aresta.lua"), "").unwrap();
            fs::write(hypr_dir.join("hyprland.lua"), "require(\"hypr.aresta\")\n").unwrap();

            let targets = base.join("repo");
            for id in SHELL_PLUGINS {
                let target = targets.join("plugins").join(id);
                fs::create_dir_all(&target).unwrap();
                let link = omarchy_dir.join("plugins").join(id);
                fs::create_dir_all(link.parent().unwrap()).unwrap();
                std::os::unix::fs::symlink(&target, &link).unwrap();
            }
            for theme_name in THEME_NAMES {
                let target = targets.join("themes").join(theme_name);
                fs::create_dir_all(&target).unwrap();
                let link = omarchy_dir.join("themes").join(theme_name);
                fs::create_dir_all(link.parent().unwrap()).unwrap();
                std::os::unix::fs::symlink(&target, &link).unwrap();
            }
            let hook_target = targets.join("hooks/aresta-wallpaper");
            fs::create_dir_all(hook_target.parent().unwrap()).unwrap();
            fs::write(&hook_target, "#!/bin/sh\n").unwrap();
            let hook_link = omarchy_dir.join("hooks/theme-set.d/aresta-wallpaper");
            fs::create_dir_all(hook_link.parent().unwrap()).unwrap();
            std::os::unix::fs::symlink(&hook_target, &hook_link).unwrap();

            Self {
                base,
                home,
                toggles_dir,
                hypr_dir,
                omarchy_dir,
                settings_path,
                titlebars_path,
                windows_plugin_path,
            }
        }

        pub(crate) fn health_env(
            &self,
            blurred_shadow: bool,
            hyprbars_loaded: bool,
            auto_timer_active: bool,
        ) -> HealthEnv<'_> {
            HealthEnv {
                blurred_shadow,
                hyprbars_loaded,
                auto_timer_active,
                hypr_dir: &self.hypr_dir,
                omarchy_dir: &self.omarchy_dir,
                settings_path: &self.settings_path,
                titlebars_path: &self.titlebars_path,
                windows_plugin_path: &self.windows_plugin_path,
                home: &self.home,
            }
        }

        pub(crate) fn cleanup(self) {
            fs::remove_dir_all(&self.base).unwrap();
        }
    }

    pub(crate) fn default_settings() -> Settings {
        let mut settings = Settings::load();
        for page in crate::settings::PAGES {
            for (key, value) in settings.restores(page) {
                settings.set(key, value);
            }
        }
        settings
    }
}

#[cfg(test)]
mod tests {
    use std::fs;
    use std::path::Path;

    use super::test_support::{TestHost, default_settings};
    use super::*;

    #[test]
    fn settings_toml_check_handles_missing_valid_single_and_multiple_errors() {
        let host = TestHost::healthy("settings-toml");
        let mut settings = default_settings();
        settings.set("traffic_lights_enabled", Value::Flag(false));

        fs::remove_file(&host.settings_path).unwrap();
        let env = host.health_env(true, false, false);
        let (issues, passed) = run(&settings, &env);
        assert!(issues.is_empty());
        assert!(
            passed
                .iter()
                .any(|item| item.label == "settings.toml is valid" && item.status == "defaults")
        );

        fs::write(&host.settings_path, "bar_height = 29\n").unwrap();
        let (issues, passed) = run(&settings, &env);
        assert!(issues.is_empty());
        assert!(
            passed
                .iter()
                .any(|item| item.label == "settings.toml is valid" && item.status == "ok")
        );

        fs::write(
            &host.settings_path,
            "bar_height = 29\ndock_size = \"large\"\n",
        )
        .unwrap();
        let (issues, _) = run(&settings, &env);
        assert_eq!(issues.len(), 1);
        assert_eq!(issues[0].kind, "err");
        assert_eq!(issues[0].title, "settings.toml has an error");
        assert!(issues[0].subtitle.contains("Line 2:"));
        assert!(issues[0].subtitle.contains("dock_size"));
        assert_eq!(issues[0].command, "$EDITOR ~/.config/aresta/settings.toml");

        fs::write(
            &host.settings_path,
            "dock_size = \"large\"\nunknown_opt = 1\ndock_autohide = maybe\n",
        )
        .unwrap();
        let (issues, _) = run(&settings, &env);
        assert_eq!(issues.len(), 1);
        assert_eq!(issues[0].kind, "err");
        assert_eq!(issues[0].title, "settings.toml has 3 errors");
        assert!(issues[0].subtitle.contains("Line 1:"));
        assert!(issues[0].subtitle.contains("+2 more errors"));

        host.cleanup();
    }

    #[test]
    fn plugin_checks_report_loaded_missing_and_unloaded_states() {
        let host = TestHost::healthy("plugins");
        let settings = default_settings();

        let (issues, passed) = run(&settings, &host.health_env(true, true, false));
        assert!(issues.is_empty());
        assert!(passed.iter().any(|p| p.label == "hyprbars is loaded"));
        assert!(passed.iter().any(|p| p.label == "aresta-windows is loaded"));

        let (issues, _) = run(&settings, &host.health_env(false, false, false));
        assert_eq!(issues.len(), 2);
        assert_eq!(issues[0].kind, "warn");
        assert_eq!(issues[0].title, "hyprbars is not loaded");
        assert_eq!(
            issues[0].command,
            format!("hyprctl plugin load {}", host.titlebars_path.display())
        );
        assert_eq!(issues[1].kind, "warn");
        assert_eq!(issues[1].title, "aresta-windows is not loaded");
        assert_eq!(
            issues[1].command,
            "hyprctl plugin load ~/.local/lib/aresta/aresta-windows.so"
        );

        fs::remove_file(&host.titlebars_path).unwrap();
        fs::remove_file(&host.windows_plugin_path).unwrap();
        let (issues, _) = run(&settings, &host.health_env(false, false, false));
        assert_eq!(issues.len(), 2);
        assert_eq!(
            issues[0].command,
            "sudo pacman -S omarchy-hyprland-titlebars"
        );
        assert_eq!(issues[1].command, "./install.sh");

        let mut disabled = default_settings();
        disabled.set("traffic_lights_enabled", Value::Flag(false));
        disabled.set("windows_enabled", Value::Flag(false));
        let (issues, _) = run(&disabled, &host.health_env(false, false, false));
        assert!(issues.is_empty());

        host.cleanup();
    }

    #[test]
    fn auto_timer_check_warns_only_when_auto_is_enabled_and_inactive() {
        let host = TestHost::healthy("timer");
        let mut settings = default_settings();
        settings.set("traffic_lights_enabled", Value::Flag(false));

        let (issues, passed) = run(&settings, &host.health_env(true, false, false));
        assert!(issues.is_empty());
        assert!(
            !passed
                .iter()
                .any(|p| p.label == "aresta-auto.timer is active")
        );

        let (issues, passed) = run(&settings, &host.health_env(true, false, true));
        assert!(issues.is_empty());
        assert!(
            passed
                .iter()
                .any(|p| p.label == "aresta-auto.timer is active")
        );

        settings.set("appearance_auto", Value::Flag(true));
        let (issues, _) = run(&settings, &host.health_env(true, false, false));
        assert_eq!(issues.len(), 1);
        assert_eq!(issues[0].kind, "warn");
        assert_eq!(issues[0].title, "aresta-auto.timer is not active");
        assert_eq!(
            issues[0].subtitle,
            "Automatic light and dark switching will not run."
        );
        assert_eq!(
            issues[0].command,
            "systemctl --user enable --now aresta-auto.timer"
        );

        let (issues, passed) = run(&settings, &host.health_env(true, false, true));
        assert!(issues.is_empty());
        assert!(
            passed
                .iter()
                .any(|p| p.label == "aresta-auto.timer is active")
        );

        host.cleanup();
    }

    #[test]
    fn detects_aresta_lua_loading_patterns_and_ignores_comments() {
        assert!(hyprland_loads_aresta("require(\"hypr.aresta\")\n"));
        assert!(hyprland_loads_aresta("require('hypr.aresta')\n"));
        assert!(hyprland_loads_aresta("require \"hypr.aresta\"\n"));
        assert!(hyprland_loads_aresta("pcall(require, \"hypr.aresta\")\n"));
        assert!(hyprland_loads_aresta(
            "dofile(os.getenv(\"HOME\") .. \"/.config/hypr/aresta.lua\")\n"
        ));
        assert!(hyprland_loads_aresta(
            "dofile(\"/home/u/.config/hypr/aresta.lua\")\n"
        ));
        assert!(!hyprland_loads_aresta("-- require(\"hypr.aresta\")\n"));
        assert!(!hyprland_loads_aresta("--[[ require(\"hypr.aresta\") ]]\n"));
        assert!(!hyprland_loads_aresta("local name = \"hypr.aresta\"\n"));
        assert!(!hyprland_loads_aresta(
            "dofile(\"/tmp/other-aresta.lua\")\n"
        ));
    }

    #[test]
    fn aresta_lua_and_symlink_checks_report_missing_broken_and_healthy() {
        let host = TestHost::healthy("symlinks");
        let mut settings = default_settings();
        settings.set("traffic_lights_enabled", Value::Flag(false));

        let (issues, passed) = run(&settings, &host.health_env(true, false, false));
        assert!(issues.is_empty());
        assert!(passed.iter().any(|p| p.label == "aresta.lua is loaded"));
        assert!(
            passed
                .iter()
                .any(|p| p.label == "Aresta shell plugins linked" && p.status == "6 linked")
        );
        assert!(
            passed
                .iter()
                .any(|p| p.label == "Themes and wallpaper hook linked")
        );

        fs::write(
            host.hypr_dir.join("hyprland.lua"),
            "-- require(\"hypr.aresta\")\n",
        )
        .unwrap();
        let (issues, _) = run(&settings, &host.health_env(true, false, false));
        assert_eq!(issues.len(), 1);
        assert_eq!(issues[0].title, "aresta.lua is not loaded");
        assert_eq!(
            issues[0].command,
            "echo 'require(\"hypr.aresta\")' >> ~/.config/hypr/hyprland.lua"
        );

        fs::remove_file(host.hypr_dir.join("aresta.lua")).unwrap();
        std::os::unix::fs::symlink(
            host.base.join("does-not-exist"),
            host.hypr_dir.join("aresta.lua"),
        )
        .unwrap();
        let (issues, _) = run(&settings, &host.health_env(true, false, false));
        assert_eq!(issues[0].title, "aresta.lua link is broken");
        assert_eq!(issues[0].command, "./install.sh");

        fs::remove_file(host.omarchy_dir.join("plugins/dev.momoi-labs.aresta.dock")).unwrap();
        fs::remove_file(host.omarchy_dir.join("plugins/dev.momoi-labs.aresta.menu")).unwrap();
        std::os::unix::fs::symlink(
            host.base.join("gone"),
            host.omarchy_dir.join("plugins/dev.momoi-labs.aresta.menu"),
        )
        .unwrap();
        fs::remove_file(host.omarchy_dir.join("themes/aresta-dark")).unwrap();
        fs::remove_file(host.omarchy_dir.join("hooks/theme-set.d/aresta-wallpaper")).unwrap();

        let (issues, _) = run(&settings, &host.health_env(true, false, false));
        assert_eq!(issues.len(), 3);
        assert_eq!(
            issues[1].title,
            "2 Aresta shell plugin links are missing or broken"
        );
        assert!(
            issues[1]
                .subtitle
                .contains("dev.momoi-labs.aresta.dock (missing)")
        );
        assert!(
            issues[1]
                .subtitle
                .contains("dev.momoi-labs.aresta.menu (broken)")
        );
        assert_eq!(issues[1].command, "./install.sh");
        assert_eq!(
            issues[2].title,
            "Theme and wallpaper hook links are missing or broken"
        );
        assert!(
            issues[2]
                .subtitle
                .contains("~/.config/omarchy/themes/aresta-dark (missing)")
        );
        assert!(
            issues[2]
                .subtitle
                .contains("~/.config/omarchy/hooks/theme-set.d/aresta-wallpaper (missing)")
        );
        assert_eq!(issues[2].command, "./install.sh");

        host.cleanup();
    }

    #[test]
    fn required_plugins_and_optional_agent_match_repo_manifests() {
        let manifests_root = Path::new(env!("CARGO_MANIFEST_DIR")).join("../plugins");
        let mut ids = Vec::new();
        for entry in fs::read_dir(&manifests_root).unwrap() {
            let manifest = entry.unwrap().path().join("manifest.json");
            if !manifest.is_file() {
                continue;
            }
            let json: serde_json::Value =
                serde_json::from_str(&fs::read_to_string(&manifest).unwrap()).unwrap();
            ids.push(json["id"].as_str().unwrap().to_string());
        }
        ids.sort();
        let mut expected: Vec<String> = SHELL_PLUGINS.iter().map(|id| (*id).to_string()).collect();
        expected.push(crate::authorization::AGENT.to_string());
        expected.sort();
        assert_eq!(ids, expected);
    }
}
