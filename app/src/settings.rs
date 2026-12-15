use std::ffi::OsStr;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};

use crate::keys;
use crate::theme;

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct ValidationError {
    pub line: usize,
    pub message: String,
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum SettingsCheck {
    Missing,
    Valid,
    Invalid(Vec<ValidationError>),
    Unreadable(String),
}

pub fn config_home_from(xdg_config_home: Option<&OsStr>, home: &Path) -> PathBuf {
    xdg_config_home
        .map(PathBuf::from)
        .filter(|path| path.is_absolute())
        .unwrap_or_else(|| home.join(".config"))
}

pub fn config_home() -> PathBuf {
    config_home_from(
        std::env::var_os("XDG_CONFIG_HOME").as_deref(),
        &theme::home(),
    )
}

#[derive(Clone, Debug, PartialEq)]
pub enum Value {
    Number(f64),
    Flag(bool),
    Text(String),
    List(Vec<String>),
}

#[derive(Clone)]
pub struct Entry {
    pub key: &'static str,
    pub value: Value,
    pub hyprland: bool,
}

fn defaults() -> Vec<Entry> {
    use Value::{Flag, List, Number, Text};
    let hyprland = [
        ("windows_enabled", Flag(true)),
        ("corners_enabled", Flag(true)),
        ("border_enabled", Flag(true)),
        ("traffic_lights_enabled", Flag(true)),
        ("switcher_enabled", Flag(true)),
        ("quit_enabled", Flag(true)),
        ("cycle_enabled", Flag(true)),
        ("quake_enabled", Flag(false)),
        ("quake_expand", Flag(true)),
        ("quake_app", Text(String::new())),
        ("panels_translucent", Flag(true)),
        ("panels_blur", Flag(true)),
        ("window_rounding", Number(24.0)),
        ("window_rounding_power", Number(3.1)),
        ("border_size", Number(1.0)),
        ("border_light_opacity", Number(5.0)),
        ("border_dark_opacity", Number(15.0)),
        ("shadow_enabled", Flag(true)),
        ("shadow_range", Number(45.0)),
        ("shadow_offset", Number(18.0)),
        ("shadow_active_opacity", Number(20.0)),
        ("shadow_inactive_opacity", Number(13.0)),
        ("traffic_light_size", Number(14.0)),
        ("traffic_lights_position", Text("left".into())),
        ("traffic_lights_grey_inactive", Flag(true)),
        ("traffic_light_icons_on_hover", Flag(true)),
        ("title_align", Text("center".into())),
        ("title_bar_content", Text("title".into())),
        ("title_bar_tile_button", Flag(false)),
        ("title_bars_always", Flag(false)),
        ("shortcut_quit", Text("SUPER + Q".into())),
        ("shortcut_cycle", Text("SUPER + code:49".into())),
        ("shortcut_switcher_next", Text("SUPER + code:23".into())),
        (
            "shortcut_switcher_previous",
            Text("SUPER + SHIFT + code:23".into()),
        ),
        (
            "shortcut_quake_toggle",
            Text("SUPER + ALT + code:49".into()),
        ),
        (
            "shortcut_quake_move",
            Text("SUPER + SHIFT + code:49".into()),
        ),
    ];
    let bar = [
        ("bar_height", Number(29.0)),
        ("bar_opacity", Number(50.0)),
        ("clock_format", Text("ddd d MMM  HH:mm".into())),
        ("status_icon_scale", Number(120.0)),
        ("status_item_space", Number(28.0)),
        ("bar_desktops", Flag(false)),
        ("bar_desktops_position", Text("menus".into())),
        ("bar_desktops_style", Text("numbers".into())),
        ("bar_desktops_occupied_only", Flag(false)),
        ("search_size", Number(100.0)),
        ("search_selection", Text("gray".into())),
        ("search_filters", Flag(false)),
        ("search_menu_on_open", Flag(true)),
        ("search_shortcuts", Flag(false)),
        ("search_movable", Flag(true)),
        ("search_position", List(Vec::new())),
        ("search_height", List(Vec::new())),
        ("dock_autohide", Flag(false)),
        ("dock_recents", Flag(true)),
        ("dock_indicators", Flag(true)),
        ("dock_magnification", Flag(true)),
        ("dock_size", Number(58.0)),
        ("light_theme", Text("aresta-light".into())),
        ("dark_theme", Text("aresta-dark".into())),
        ("appearance_auto", Flag(false)),
        ("appearance_auto_schedule", Text("solar".into())),
        ("appearance_auto_light", Text("07:00".into())),
        ("appearance_auto_dark", Text("19:00".into())),
        ("panels_opacity", Number(70.0)),
        ("panels_align_right", Flag(true)),
        ("authorization_original", Flag(false)),
        ("authorization_summary", Flag(false)),
        ("authorization_ai", Flag(true)),
        ("quake_position", Text("center".into())),
        ("quake_center", Number(50.0)),
        ("quake_width", Number(60.0)),
        ("quake_height", Number(60.0)),
        ("quake_radius", Number(24.0)),
        ("quake_style", Text("dynamic".into())),
        ("quake_duration", Number(180.0)),
        ("quake_match_window", Flag(true)),
        ("transitions_enabled", Flag(true)),
        ("transitions_style", Text("crossfade".into())),
        ("wallpaper_keep", Flag(true)),
        ("wallpaper_folders", List(Vec::new())),
        ("control_center_enabled", Flag(true)),
        ("control_center_halo", Flag(false)),
        ("cc_wifi", Flag(true)),
        ("cc_bluetooth", Flag(true)),
        ("cc_focus", Flag(true)),
        ("cc_display", Flag(true)),
        ("cc_sound", Flag(true)),
        ("cc_media", Flag(true)),
        ("cc_bar_network", Flag(false)),
        ("cc_bar_bluetooth", Flag(false)),
        ("cc_bar_audio", Flag(false)),
        ("cc_bar_monitor", Flag(false)),
        ("cc_bar_power", Flag(true)),
    ];
    hyprland
        .into_iter()
        .map(|(key, value)| Entry {
            key,
            value,
            hyprland: true,
        })
        .chain(bar.into_iter().map(|(key, value)| Entry {
            key,
            value,
            hyprland: false,
        }))
        .collect()
}

pub struct Page {
    pub id: &'static str,
    pub keys: &'static [&'static str],
    pub plugin: Option<&'static str>,
}

pub const PAGES: &[Page] = &[
    Page {
        id: "appearance",
        keys: &[
            "appearance_auto",
            "appearance_auto_schedule",
            "appearance_auto_light",
            "appearance_auto_dark",
            "light_theme",
            "dark_theme",
            "panels_translucent",
            "panels_blur",
            "panels_opacity",
            "panels_align_right",
        ],
        plugin: None,
    },
    Page {
        id: "wallpaper",
        keys: &["wallpaper_keep", "wallpaper_folders"],
        plugin: None,
    },
    Page {
        id: "menubar",
        keys: &[
            "bar_desktops",
            "bar_desktops_position",
            "bar_desktops_style",
            "bar_desktops_occupied_only",
            "bar_opacity",
            "bar_height",
            "status_icon_scale",
            "status_item_space",
            "clock_format",
        ],
        plugin: Some("dev.momoi-labs.aresta"),
    },
    Page {
        id: "dock",
        keys: &[
            "dock_size",
            "dock_magnification",
            "dock_autohide",
            "dock_indicators",
            "dock_recents",
        ],
        plugin: Some("dev.momoi-labs.aresta.dock"),
    },
    Page {
        id: "search",
        keys: &[
            "search_size",
            "search_selection",
            "search_filters",
            "search_menu_on_open",
            "search_shortcuts",
            "search_movable",
            "search_position",
            "search_height",
        ],
        plugin: Some("dev.momoi-labs.aresta.menu"),
    },
    Page {
        id: "titlebars",
        keys: &[
            "traffic_lights_enabled",
            "title_bars_always",
            "traffic_lights_position",
            "traffic_lights_grey_inactive",
            "traffic_light_icons_on_hover",
            "title_align",
            "title_bar_content",
            "title_bar_tile_button",
            "traffic_light_size",
        ],
        plugin: None,
    },
    Page {
        id: "windows",
        keys: &[
            "windows_enabled",
            "corners_enabled",
            "window_rounding",
            "window_rounding_power",
            "border_enabled",
            "border_size",
            "border_light_opacity",
            "border_dark_opacity",
            "shadow_enabled",
            "shadow_range",
            "shadow_offset",
            "shadow_active_opacity",
            "shadow_inactive_opacity",
        ],
        plugin: None,
    },
    Page {
        id: "controlcenter",
        keys: &[
            "control_center_enabled",
            "control_center_halo",
            "cc_wifi",
            "cc_bluetooth",
            "cc_focus",
            "cc_display",
            "cc_sound",
            "cc_media",
            "cc_bar_network",
            "cc_bar_bluetooth",
            "cc_bar_audio",
            "cc_bar_monitor",
            "cc_bar_power",
        ],
        plugin: None,
    },
    Page {
        id: "switcher",
        keys: &[
            "switcher_enabled",
            "shortcut_switcher_next",
            "shortcut_switcher_previous",
        ],
        plugin: None,
    },
    Page {
        id: "quake",
        keys: &[
            "quake_expand",
            "quake_app",
            "quake_position",
            "quake_center",
            "quake_width",
            "quake_height",
            "quake_radius",
            "quake_style",
            "quake_duration",
            "quake_match_window",
            "quake_enabled",
            "shortcut_quake_toggle",
            "shortcut_quake_move",
        ],
        plugin: None,
    },
    Page {
        id: "animations",
        keys: &["transitions_enabled", "transitions_style"],
        plugin: None,
    },
    Page {
        id: "authorization",
        keys: &[
            "authorization_original",
            "authorization_summary",
            "authorization_ai",
        ],
        plugin: None,
    },
    Page {
        id: "keyboard",
        keys: &[
            "quit_enabled",
            "shortcut_quit",
            "cycle_enabled",
            "shortcut_cycle",
        ],
        plugin: None,
    },
    Page {
        id: "doctor",
        keys: &[],
        plugin: None,
    },
];

pub fn page(id: &str) -> Option<&'static Page> {
    PAGES.iter().find(|page| page.id == id)
}

#[derive(Clone)]
pub struct Settings {
    path: PathBuf,
    entries: Vec<Entry>,
}

impl Settings {
    pub fn path() -> PathBuf {
        config_home().join("aresta/settings.toml")
    }

    pub fn load() -> Self {
        Self::at(Self::path())
    }

    pub fn at(path: PathBuf) -> Self {
        let mut settings = Self {
            path,
            entries: defaults(),
        };
        settings.reload();
        settings
    }

    pub fn reload(&mut self) {
        self.entries = defaults();
        if let Ok(text) = fs::read_to_string(&self.path) {
            self.merge(&text);
        }
    }

    pub fn merge(&mut self, text: &str) {
        for line in text.lines() {
            let Some((key, raw)) = line.split_once('=') else {
                continue;
            };
            let (key, raw) = (key.trim(), raw.trim());
            if let Some(entry) = self.entries.iter_mut().find(|entry| entry.key == key)
                && let Some(value) = parse(&entry.value, raw)
            {
                entry.value = value;
            }
        }
    }

    pub fn get(&self, key: &str) -> Option<&Value> {
        self.entries
            .iter()
            .find(|entry| entry.key == key)
            .map(|entry| &entry.value)
    }

    pub fn set(&mut self, key: &str, value: Value) -> Option<bool> {
        let entry = self.entries.iter_mut().find(|entry| entry.key == key)?;
        if std::mem::discriminant(&entry.value) != std::mem::discriminant(&value) {
            return None;
        }
        if entry.value == value {
            return Some(false);
        }
        entry.value = value;
        Some(entry.hyprland)
    }

    pub fn shortcut_in_use(&self, binding: &str, except: &str) -> bool {
        let binding = keys::normalize(binding);
        self.entries.iter().any(|entry| {
            entry.key.starts_with("shortcut_")
                && entry.key != except
                && matches!(&entry.value, Value::Text(text) if keys::normalize(text) == binding)
        })
    }

    pub fn restores(&self, page: &Page) -> Vec<(&'static str, Value)> {
        defaults()
            .into_iter()
            .filter(|entry| page.keys.contains(&entry.key))
            .filter(|entry| self.get(entry.key) != Some(&entry.value))
            .map(|entry| (entry.key, entry.value))
            .collect()
    }

    pub fn default(key: &str) -> Option<Value> {
        defaults()
            .into_iter()
            .find(|entry| entry.key == key)
            .map(|entry| entry.value)
    }

    pub fn restorable(&self, page: &Page) -> (Vec<(&'static str, Value)>, Vec<String>) {
        let mut changes = self.restores(page);
        let mut held = Vec::new();
        while let Some(index) = changes
            .iter()
            .position(|(key, value)| self.held(key, value, &changes))
        {
            if let (_, Value::Text(binding)) = changes.remove(index) {
                held.push(binding);
            }
        }
        (changes, held)
    }

    fn held(&self, key: &str, value: &Value, changes: &[(&'static str, Value)]) -> bool {
        let Value::Text(binding) = value else {
            return false;
        };
        if !key.starts_with("shortcut_") || binding.is_empty() {
            return false;
        }
        let binding = keys::normalize(binding);
        self.entries.iter().any(|entry| {
            entry.key.starts_with("shortcut_")
                && entry.key != key
                && !changes.iter().any(|(change, _)| *change == entry.key)
                && matches!(&entry.value, Value::Text(text) if keys::normalize(text) == binding)
        })
    }

    pub fn serialize(&self) -> String {
        let mut text = String::new();
        for entry in &self.entries {
            let value = match &entry.value {
                Value::Number(number) => format!("{number}"),
                Value::Flag(flag) => flag.to_string(),
                Value::Text(text) => quote(text),
                Value::List(items) => {
                    let items: Vec<String> = items.iter().map(|item| quote(item)).collect();
                    format!("[{}]", items.join(", "))
                }
            };
            text.push_str(&format!("{} = {}\n", entry.key, value));
        }
        text
    }

    pub fn save(&self) -> io::Result<()> {
        write_atomic(&self.path, &self.serialize())
    }
}

pub fn write_atomic(path: &Path, text: &str) -> io::Result<()> {
    if let Some(parent) = path
        .parent()
        .filter(|parent| !parent.as_os_str().is_empty())
    {
        fs::create_dir_all(parent)?;
    }
    let mut name = path.file_name().unwrap_or_default().to_os_string();
    name.push(".tmp");
    let temporary = path.with_file_name(name);
    fs::write(&temporary, text)?;
    fs::rename(&temporary, path)
}

fn quote(text: &str) -> String {
    format!("\"{}\"", text.replace('"', ""))
}

fn parse(default: &Value, raw: &str) -> Option<Value> {
    match default {
        Value::Number(_) => raw.parse().ok().map(Value::Number),
        Value::Flag(_) => raw.parse().ok().map(Value::Flag),
        Value::Text(_) => raw
            .strip_prefix('"')
            .and_then(|rest| rest.strip_suffix('"'))
            .map(|text| Value::Text(text.into())),
        Value::List(_) => raw
            .strip_prefix('[')
            .and_then(|rest| rest.strip_suffix(']'))
            .map(|inner| {
                Value::List(
                    inner
                        .split('"')
                        .skip(1)
                        .step_by(2)
                        .map(String::from)
                        .collect(),
                )
            }),
    }
}

fn valid_key_syntax(key: &str) -> bool {
    !key.is_empty()
        && key
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || matches!(byte, b'_' | b'-' | b'.'))
}

fn validate_quoted(key: &str, raw: &str) -> Result<(), String> {
    if !raw.starts_with('"') {
        return Err(format!("expected a quoted string for {key}, found {raw}"));
    }
    if raw.len() < 2 || !raw.ends_with('"') {
        return Err(format!("unclosed string for {key}"));
    }
    if raw[1..raw.len() - 1].contains('"') {
        return Err(format!("invalid string for {key}"));
    }
    Ok(())
}

fn validate_list(key: &str, raw: &str) -> Result<(), String> {
    if !raw.starts_with('[') {
        return Err(format!("expected a list for {key}, found {raw}"));
    }
    if !raw.ends_with(']') {
        return Err(format!("unclosed list for {key}"));
    }
    let inner = raw[1..raw.len() - 1].trim();
    if inner.is_empty() {
        return Ok(());
    }
    let bytes = inner.as_bytes();
    let mut index = 0;
    let mut expect_item = true;
    while index < bytes.len() {
        while index < bytes.len() && bytes[index].is_ascii_whitespace() {
            index += 1;
        }
        if index >= bytes.len() {
            break;
        }
        if expect_item {
            if bytes[index] != b'"' {
                return Err(format!("expected a quoted string in list for {key}"));
            }
            index += 1;
            let mut closed = false;
            while index < bytes.len() {
                if bytes[index] == b'"' {
                    closed = true;
                    index += 1;
                    break;
                }
                index += 1;
            }
            if !closed {
                return Err(format!("unclosed string in list for {key}"));
            }
            expect_item = false;
        } else if bytes[index] == b',' {
            index += 1;
            expect_item = true;
        } else {
            return Err(format!("expected \",\" in list for {key}"));
        }
    }
    Ok(())
}

fn validate_value(key: &str, expected: &Value, raw: &str) -> Result<(), String> {
    if raw.is_empty() {
        return Err(format!("missing value for {key}"));
    }
    match expected {
        Value::Number(_) => match raw.parse::<f64>() {
            Ok(number) if number.is_finite() => Ok(()),
            _ => Err(format!("expected a number for {key}, found {raw}")),
        },
        Value::Flag(_) => match raw {
            "true" | "false" => Ok(()),
            _ => Err(format!("expected true or false for {key}, found {raw}")),
        },
        Value::Text(_) => validate_quoted(key, raw),
        Value::List(_) => validate_list(key, raw),
    }
}

pub fn validate_text(text: &str) -> Vec<ValidationError> {
    let entries = defaults();
    let mut errors = Vec::new();
    for (index, line) in text.lines().enumerate() {
        let line_number = index + 1;
        let trimmed = line.trim();
        if trimmed.is_empty() || trimmed.starts_with('#') {
            continue;
        }
        let Some((key, raw)) = trimmed.split_once('=') else {
            errors.push(ValidationError {
                line: line_number,
                message: "expected \"key = value\"".to_string(),
            });
            continue;
        };
        let (key, raw) = (key.trim(), raw.trim());
        if key.is_empty() {
            errors.push(ValidationError {
                line: line_number,
                message: "missing key before \"=\"".to_string(),
            });
            continue;
        }
        if !valid_key_syntax(key) {
            errors.push(ValidationError {
                line: line_number,
                message: format!("invalid key \"{key}\""),
            });
            continue;
        }
        let Some(entry) = entries.iter().find(|entry| entry.key == key) else {
            errors.push(ValidationError {
                line: line_number,
                message: format!("unknown key \"{key}\""),
            });
            continue;
        };
        if let Err(message) = validate_value(key, &entry.value, raw) {
            errors.push(ValidationError {
                line: line_number,
                message,
            });
        }
    }
    errors
}

pub fn validate_file(path: &Path) -> SettingsCheck {
    match fs::read_to_string(path) {
        Ok(text) => {
            let errors = validate_text(&text);
            if errors.is_empty() {
                SettingsCheck::Valid
            } else {
                SettingsCheck::Invalid(errors)
            }
        }
        Err(error) if error.kind() == io::ErrorKind::NotFound => SettingsCheck::Missing,
        Err(error) => SettingsCheck::Unreadable(error.to_string()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const SCREEN: &str = include_str!("../qml/Main.qml");
    const WITHOUT_KEY_ROW: [&str; 2] = ["appearance_auto", "wallpaper_folders"];

    fn fresh() -> Settings {
        Settings {
            path: PathBuf::new(),
            entries: defaults(),
        }
    }

    fn changed(value: &Value) -> Value {
        match value {
            Value::Number(number) => Value::Number(number + 1.0),
            Value::Flag(flag) => Value::Flag(!flag),
            Value::Text(text) => Value::Text(format!("{text} changed")),
            Value::List(_) => Value::List(vec!["changed".into()]),
        }
    }

    fn all_changed() -> Settings {
        let mut settings = fresh();
        for entry in &mut settings.entries {
            entry.value = changed(&entry.value);
        }
        settings
    }

    fn quoted(text: &str, marker: &str) -> Vec<String> {
        text.split(marker)
            .skip(1)
            .filter_map(|rest| rest.split('"').next())
            .map(String::from)
            .collect()
    }

    fn shown(id: &str) -> Vec<String> {
        let start = SCREEN.find(&format!("{{ id: \"{id}\"")).unwrap();
        let rest = &SCREEN[start + 1..];
        let section = &rest[..rest.find("{ id: \"").unwrap_or(rest.len())];
        let section = &section[..section.find("readonly property").unwrap_or(section.len())];
        let mut keys = quoted(section, " key: \"");
        for list in section.split(" keys: [").skip(1) {
            let list = list.split(']').next().unwrap();
            keys.extend(list.split('"').skip(1).step_by(2).map(String::from));
        }
        keys.retain(|key| defaults().iter().any(|entry| entry.key == key));
        keys
    }

    #[test]
    fn every_setting_belongs_to_one_page() {
        for entry in defaults() {
            let owners = PAGES
                .iter()
                .filter(|page| page.keys.contains(&entry.key))
                .count();
            assert_eq!(owners, 1, "{}", entry.key);
        }
        let known = PAGES.iter().flat_map(|page| page.keys).count();
        assert_eq!(known, defaults().len());
    }

    #[test]
    fn pages_hold_the_keys_the_screen_shows() {
        let ids: Vec<String> = quoted(SCREEN, "{ id: \"");
        let pages: Vec<&str> = PAGES.iter().map(|page| page.id).collect();
        assert_eq!(ids, pages);
        for page in PAGES {
            let mut expected = shown(page.id);
            expected.extend(
                WITHOUT_KEY_ROW
                    .iter()
                    .filter(|key| page.keys.contains(key))
                    .map(|key| (*key).to_string()),
            );
            expected.sort();
            let mut keys: Vec<String> = page.keys.iter().map(|key| (*key).to_string()).collect();
            keys.sort();
            assert_eq!(keys, expected, "{}", page.id);
        }
    }

    #[test]
    fn pages_name_the_plugin_the_screen_toggles() {
        let plugins: Vec<(&str, &str)> = PAGES
            .iter()
            .filter_map(|page| Some((page.id, page.plugin?)))
            .collect();
        assert_eq!(
            plugins,
            [
                ("menubar", "dev.momoi-labs.aresta"),
                ("dock", "dev.momoi-labs.aresta.dock"),
                ("search", "dev.momoi-labs.aresta.menu"),
            ]
        );
        for (_, plugin) in plugins {
            assert!(SCREEN.contains(&format!("\"{plugin}\"")), "{plugin}");
        }
    }

    #[test]
    fn a_page_at_its_defaults_restores_nothing() {
        for page in PAGES {
            assert!(fresh().restores(page).is_empty(), "{}", page.id);
        }
    }

    #[test]
    fn a_page_restores_its_own_keys_to_the_aresta_defaults() {
        for page in PAGES {
            let mut settings = all_changed();
            let restores = settings.restores(page);
            let keys: Vec<&str> = restores.iter().map(|(key, _)| *key).collect();
            let mut expected: Vec<&str> = page.keys.to_vec();
            expected.sort_by_key(|key| defaults().iter().position(|entry| entry.key == *key));
            assert_eq!(keys, expected, "{}", page.id);
            for (key, value) in restores {
                assert!(settings.set(key, value).is_some(), "{key}");
            }
            for (now, default) in settings.entries.iter().zip(defaults()) {
                let own = page.keys.contains(&now.key);
                assert_eq!(now.value == default.value, own, "{} {}", page.id, now.key);
            }
        }
    }

    #[test]
    fn appearance_restores_the_aresta_themes_and_turns_auto_off() {
        let mut settings = all_changed();
        settings.set("appearance_auto", Value::Flag(true));
        let restores = settings.restores(page("appearance").unwrap());
        let value = |key: &str| {
            restores
                .iter()
                .find(|(name, _)| *name == key)
                .map(|(_, value)| value.clone())
        };
        assert_eq!(
            value("light_theme"),
            Some(Value::Text("aresta-light".into()))
        );
        assert_eq!(value("dark_theme"), Some(Value::Text("aresta-dark".into())));
        assert_eq!(value("appearance_auto"), Some(Value::Flag(false)));
    }

    #[test]
    fn wallpaper_restores_keep_on_and_no_folders() {
        let settings = all_changed();
        let restores = settings.restores(page("wallpaper").unwrap());
        assert_eq!(
            restores,
            [
                ("wallpaper_keep", Value::Flag(true)),
                ("wallpaper_folders", Value::List(Vec::new())),
            ]
        );
    }

    #[test]
    fn the_transition_style_defaults_to_crossfade_without_a_reload() {
        let entry = defaults()
            .into_iter()
            .find(|entry| entry.key == "transitions_style")
            .unwrap();
        assert_eq!(entry.value, Value::Text("crossfade".into()));
        assert!(!entry.hyprland);
        let mut settings = fresh();
        assert_eq!(
            settings.set("transitions_style", Value::Text("katana".into())),
            Some(false)
        );
        settings.set("transitions_enabled", Value::Flag(false));
        let restores = settings.restores(page("animations").unwrap());
        assert_eq!(
            restores,
            [
                ("transitions_enabled", Value::Flag(true)),
                ("transitions_style", Value::Text("crossfade".into())),
            ]
        );
    }

    #[test]
    fn panel_blur_is_on_by_default_and_reloads_hyprland() {
        for key in ["panels_translucent", "panels_blur"] {
            let entry = defaults()
                .into_iter()
                .find(|entry| entry.key == key)
                .unwrap();
            assert_eq!(entry.value, Value::Flag(true), "{key}");
            assert!(entry.hyprland, "{key}");
        }
        let appearance = page("appearance").unwrap().keys;
        let translucent = appearance
            .iter()
            .position(|key| *key == "panels_translucent")
            .unwrap();
        assert_eq!(appearance[translucent + 1], "panels_blur");
        let mut settings = fresh();
        assert_eq!(settings.set("panels_blur", Value::Flag(false)), Some(true));
        assert_eq!(
            settings.restores(page("appearance").unwrap()),
            [("panels_blur", Value::Flag(true))]
        );
        assert!(validate_text("panels_blur = false\n").is_empty());
        let errors = validate_text("panels_blur = maybe\n");
        assert_eq!(errors.len(), 1);
        assert_eq!(errors[0].line, 1);
    }

    #[test]
    fn title_bars_show_the_title_without_the_tile_button_by_default() {
        let value = |key: &str| {
            let entry = defaults()
                .into_iter()
                .find(|entry| entry.key == key)
                .unwrap();
            assert!(entry.hyprland, "{key}");
            entry.value
        };
        assert_eq!(value("title_bar_content"), Value::Text("title".into()));
        assert_eq!(value("title_bar_tile_button"), Value::Flag(false));
        assert!(
            validate_text("title_bar_content = \"both\"\ntitle_bar_tile_button = true\n")
                .is_empty()
        );
        let errors = validate_text("title_bar_content = icon\ntitle_bar_tile_button = yes\n");
        let lines: Vec<usize> = errors.iter().map(|error| error.line).collect();
        assert_eq!(lines, [1, 2]);
    }

    #[test]
    fn quake_app_defaults_to_empty_and_refreshes_hyprland() {
        let entry = defaults()
            .into_iter()
            .find(|entry| entry.key == "quake_app")
            .unwrap();
        assert_eq!(entry.value, Value::Text(String::new()));
        assert!(entry.hyprland);
        let mut settings = fresh();
        assert_eq!(
            settings.set(
                "quake_app",
                Value::Text("/usr/share/applications/foot.desktop".into())
            ),
            Some(true)
        );
        assert_eq!(
            settings.restores(page("quake").unwrap()),
            [("quake_app", Value::Text(String::new()))]
        );
        assert!(validate_text("quake_app = \"/usr/share/applications/foot.desktop\"\n").is_empty());
        assert_eq!(validate_text("quake_app = /usr/bin/foot\n").len(), 1);
    }

    #[test]
    fn a_default_shortcut_taken_on_another_page_is_reported() {
        let switcher = page("switcher").unwrap();
        let mut settings = fresh();
        settings.set("shortcut_switcher_next", Value::Text("SUPER + J".into()));
        assert!(settings.restorable(switcher).1.is_empty());
        settings.set("shortcut_quit", Value::Text("SUPER + Tab".into()));
        let (changes, held) = settings.restorable(switcher);
        assert!(changes.is_empty());
        assert_eq!(held, ["SUPER + code:23"]);
    }

    #[test]
    fn a_default_shortcut_held_by_a_skipped_shortcut_is_skipped_too() {
        let switcher = page("switcher").unwrap();
        let mut settings = fresh();
        settings.set("shortcut_quit", Value::Text("SUPER + Tab".into()));
        settings.set(
            "shortcut_switcher_next",
            Value::Text("SUPER + SHIFT + Tab".into()),
        );
        settings.set(
            "shortcut_switcher_previous",
            Value::Text("SUPER + J".into()),
        );
        let (changes, held) = settings.restorable(switcher);
        assert!(changes.is_empty());
        assert_eq!(held.len(), 2);
    }

    #[test]
    fn two_shortcuts_swapped_on_one_page_are_not_taken() {
        let keyboard = page("keyboard").unwrap();
        let mut settings = fresh();
        settings.set("shortcut_quit", Value::Text("SUPER + code:49".into()));
        settings.set("shortcut_cycle", Value::Text("SUPER + Q".into()));
        let (changes, held) = settings.restorable(keyboard);
        assert_eq!(changes.len(), 2);
        assert!(held.is_empty());
    }

    #[test]
    fn config_home_uses_absolute_xdg_override_or_home_dot_config() {
        let home = Path::new("/home/tester");
        assert_eq!(
            config_home_from(Some(OsStr::new("/tmp/xdg-cfg")), home),
            PathBuf::from("/tmp/xdg-cfg")
        );
        assert_eq!(
            config_home_from(Some(OsStr::new("relative/cfg")), home),
            PathBuf::from("/home/tester/.config")
        );
        assert_eq!(
            config_home_from(None, home),
            PathBuf::from("/home/tester/.config")
        );
    }

    #[test]
    fn validates_saved_defaults_and_comments_as_ok() {
        let base = std::env::temp_dir().join(format!("aresta-settings-val-{}", std::process::id()));
        let _ = fs::remove_dir_all(&base);
        let path = base.join("aresta/settings.toml");
        assert_eq!(validate_file(&path), SettingsCheck::Missing);

        let mut settings = fresh();
        settings.path = path.clone();
        settings.set(
            "wallpaper_folders",
            Value::List(vec!["/home/a".into(), "/home/b".into()]),
        );
        settings.save().unwrap();
        assert_eq!(validate_file(&path), SettingsCheck::Valid);

        assert!(validate_text("").is_empty());
        assert!(validate_text("# comment\n\n  # indented\nbar_height = 30\n").is_empty());
        assert!(validate_text("wallpaper_folders = [\"/a\", \"/b\",]\n").is_empty());
        assert!(validate_text("clock_format = \"foo\\\"\n").is_empty());

        fs::remove_dir_all(&base).unwrap();
    }

    #[test]
    fn validation_reports_syntax_type_and_unknown_key_errors_with_lines() {
        let broken = [
            "bar_height = 29",
            "not a key value line",
            "= 10",
            "bad key = 1",
            "dock.size = 58",
            "dock_size = \"large\"",
            "dock_size = NaN",
            "dock_autohide = yes",
            "clock_format = \"HH:mm",
            "clock_format = HH:mm",
            "clock_format = \"a\" \"b\"",
            "wallpaper_folders = [\"/a\"",
            "wallpaper_folders = \"/a\"",
            "wallpaper_folders = [\"/a\" \"/b\"]",
            "wallpaper_folders = [123]",
            "wallpaper_folders = [\"/a]",
        ]
        .join("\n");

        let errors = validate_text(&broken);
        let lines: Vec<usize> = errors.iter().map(|error| error.line).collect();
        assert_eq!(
            lines,
            vec![2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]
        );
        assert!(errors[0].message.contains("key = value"));
        assert!(errors[1].message.contains("missing key"));
        assert!(errors[2].message.contains("invalid key"));
        assert!(errors[3].message.contains("unknown key \"dock.size\""));
        assert!(
            errors[4]
                .message
                .contains("expected a number for dock_size")
        );
        assert!(
            errors[5]
                .message
                .contains("expected a number for dock_size")
        );
        assert!(
            errors[6]
                .message
                .contains("expected true or false for dock_autohide")
        );
        assert!(
            errors[7]
                .message
                .contains("unclosed string for clock_format")
        );
        assert!(
            errors[8]
                .message
                .contains("expected a quoted string for clock_format")
        );
        assert!(
            errors[9]
                .message
                .contains("invalid string for clock_format")
        );
        assert!(
            errors[10]
                .message
                .contains("unclosed list for wallpaper_folders")
        );
        assert!(
            errors[11]
                .message
                .contains("expected a list for wallpaper_folders")
        );
        assert!(errors[12].message.contains("expected \",\" in list"));
        assert!(
            errors[13]
                .message
                .contains("expected a quoted string in list")
        );
        assert!(errors[14].message.contains("unclosed string in list"));
    }

    #[test]
    fn validation_reports_unreadable_directory_as_error() {
        let base = std::env::temp_dir().join(format!("aresta-settings-dir-{}", std::process::id()));
        let _ = fs::remove_dir_all(&base);
        fs::create_dir_all(&base).unwrap();
        assert!(matches!(validate_file(&base), SettingsCheck::Unreadable(_)));
        fs::remove_dir_all(&base).unwrap();
    }
}
