use std::ffi::OsStr;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

use serde_json::json;

use crate::health::{self, HealthEnv, LuaToken as Token, tokenize_lua};
pub use crate::health::{PassedCheck, short_path};
use crate::settings::{Settings, Value};
use crate::theme;
use crate::toggles::{self, ToggleValue};

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ValueKind {
    Int,
    Float,
    Bool,
    Vec2,
    Color,
    Text,
}

#[derive(Clone, Debug, PartialEq)]
pub enum OptionValue {
    Int(i64),
    Float(f64),
    Bool(bool),
    Vec2(i64, i64),
    Color(u32),
    Text(String),
}

impl OptionValue {
    pub fn matches(&self, other: &OptionValue) -> bool {
        match (self, other) {
            (OptionValue::Int(a), OptionValue::Int(b)) => a == b,
            (OptionValue::Float(a), OptionValue::Float(b)) => (a - b).abs() <= 0.01,
            (OptionValue::Float(a), OptionValue::Int(b))
            | (OptionValue::Int(b), OptionValue::Float(a)) => (a - *b as f64).abs() <= 0.01,
            (OptionValue::Bool(a), OptionValue::Bool(b)) => a == b,
            (OptionValue::Vec2(ax, ay), OptionValue::Vec2(bx, by)) => ax == bx && ay == by,
            (OptionValue::Color(a), OptionValue::Color(b)) => a == b,
            (OptionValue::Text(a), OptionValue::Text(b)) => a == b,
            _ => false,
        }
    }

    pub fn matches_toggle(&self, toggle: &ToggleValue) -> bool {
        match (self, toggle) {
            (OptionValue::Int(a), ToggleValue::Int(b)) => a == b,
            (OptionValue::Float(a), ToggleValue::Float(b)) => (a - b).abs() <= 0.01,
            (OptionValue::Int(a), ToggleValue::Float(b)) => (*a as f64 - b).abs() <= 0.01,
            (OptionValue::Float(a), ToggleValue::Int(b)) => (a - *b as f64).abs() <= 0.01,
            (OptionValue::Bool(a), ToggleValue::Bool(b)) => a == b,
            _ => false,
        }
    }

    pub fn display(&self) -> String {
        match self {
            OptionValue::Int(value) => value.to_string(),
            OptionValue::Float(value) => {
                let rounded = (value * 100.0).round() / 100.0;
                format!("{rounded}")
            }
            OptionValue::Bool(value) => value.to_string(),
            OptionValue::Vec2(x, y) => format!("{x} {y}"),
            OptionValue::Color(argb) => {
                let alpha = (argb >> 24) & 0xff;
                let red = (argb >> 16) & 0xff;
                let green = (argb >> 8) & 0xff;
                let blue = argb & 0xff;
                format!("rgba({red:02x}{green:02x}{blue:02x}{alpha:02x})")
            }
            OptionValue::Text(text) => text.clone(),
        }
    }
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub enum Source {
    Toggle(&'static str),
    Outside { location: Option<String> },
}

#[derive(Clone, Debug, PartialEq)]
pub struct ExpectedOption {
    pub option: &'static str,
    pub label: &'static str,
    pub page: &'static str,
    pub kind: ValueKind,
    pub expected: OptionValue,
}

#[derive(Clone, Debug, PartialEq)]
pub struct CheckItem {
    pub option: &'static str,
    pub label: &'static str,
    pub page: &'static str,
    pub expected: OptionValue,
    pub actual: OptionValue,
    pub source: Option<Source>,
}

impl CheckItem {
    pub fn diverged(&self) -> bool {
        self.source.is_some()
    }
}

#[derive(Clone, Debug, PartialEq)]
pub struct Issue {
    pub kind: &'static str,
    pub toggle: &'static str,
    pub title: String,
    pub subtitle: String,
    pub action: String,
    pub command: String,
    pub affects: Vec<CheckItem>,
}

#[derive(Clone, Debug, Default, PartialEq)]
pub struct ScanResult {
    pub items: Vec<CheckItem>,
    pub health_issues: Vec<Issue>,
    pub health_passed: Vec<PassedCheck>,
    pub dark: bool,
    pub blurred_shadow: bool,
}

fn flag(settings: &Settings, key: &str) -> bool {
    matches!(settings.get(key), Some(Value::Flag(true)))
}

fn number(settings: &Settings, key: &str) -> f64 {
    match settings.get(key) {
        Some(Value::Number(value)) => *value,
        _ => 0.0,
    }
}

fn text<'a>(settings: &'a Settings, key: &str) -> &'a str {
    match settings.get(key) {
        Some(Value::Text(value)) => value.as_str(),
        _ => "",
    }
}

pub fn alpha_byte(percent: f64) -> u8 {
    ((percent.clamp(0.0, 100.0) * 255.0 / 100.0) + 0.5).floor() as u8
}

pub fn black_argb(percent: f64) -> u32 {
    u32::from(alpha_byte(percent)) << 24
}

pub fn expected_rounding(window_rounding: f64, window_rounding_power: f64) -> i64 {
    let power = window_rounding_power.clamp(1.0, 10.0);
    ((window_rounding * 2.0 / power + 0.5).floor() as i64).clamp(0, 20)
}

pub fn expected_shadow_range(shadow_range: f64, blurred_shadow: bool) -> i64 {
    let size = shadow_range.floor();
    if blurred_shadow {
        (size * 4.0 / 3.0 + 0.5).floor() as i64
    } else {
        size as i64
    }
}

pub fn expected_options(
    settings: &Settings,
    dark: bool,
    blurred_shadow: bool,
    hyprbars_loaded: bool,
    app_icon: bool,
    software_rendering: bool,
) -> Vec<ExpectedOption> {
    let mut options = Vec::new();
    let windows = flag(settings, "windows_enabled");

    if windows && flag(settings, "corners_enabled") {
        let power = number(settings, "window_rounding_power").clamp(1.0, 10.0);
        let rounding = expected_rounding(number(settings, "window_rounding"), power);
        options.push(ExpectedOption {
            option: "decoration:rounding",
            label: "Window corner radius",
            page: "windows",
            kind: ValueKind::Int,
            expected: OptionValue::Int(rounding),
        });
        options.push(ExpectedOption {
            option: "decoration:rounding_power",
            label: "Window corner shape",
            page: "windows",
            kind: ValueKind::Float,
            expected: OptionValue::Float(power),
        });
    }

    if windows && flag(settings, "border_enabled") {
        let border_opacity = if dark {
            number(settings, "border_dark_opacity")
        } else {
            number(settings, "border_light_opacity")
        };
        let border_color = OptionValue::Color(black_argb(border_opacity));
        options.push(ExpectedOption {
            option: "general:border_size",
            label: "Window border width",
            page: "windows",
            kind: ValueKind::Int,
            expected: OptionValue::Int(number(settings, "border_size").floor() as i64),
        });
        options.push(ExpectedOption {
            option: "general:col.active_border",
            label: "Active border color",
            page: "windows",
            kind: ValueKind::Color,
            expected: border_color.clone(),
        });
        options.push(ExpectedOption {
            option: "general:col.inactive_border",
            label: "Inactive border color",
            page: "windows",
            kind: ValueKind::Color,
            expected: border_color,
        });
    }

    if windows && flag(settings, "shadow_enabled") {
        let range = expected_shadow_range(number(settings, "shadow_range"), blurred_shadow);
        let offset_y = if blurred_shadow {
            number(settings, "shadow_offset").floor() as i64
        } else {
            0
        };
        options.push(ExpectedOption {
            option: "decoration:shadow:enabled",
            label: "Window shadows",
            page: "windows",
            kind: ValueKind::Bool,
            expected: OptionValue::Bool(true),
        });
        options.push(ExpectedOption {
            option: "decoration:shadow:range",
            label: "Shadow size",
            page: "windows",
            kind: ValueKind::Int,
            expected: OptionValue::Int(range),
        });
        options.push(ExpectedOption {
            option: "decoration:shadow:render_power",
            label: "Shadow falloff",
            page: "windows",
            kind: ValueKind::Int,
            expected: OptionValue::Int(2),
        });
        options.push(ExpectedOption {
            option: "decoration:shadow:offset",
            label: "Shadow vertical offset",
            page: "windows",
            kind: ValueKind::Vec2,
            expected: OptionValue::Vec2(0, offset_y),
        });
        options.push(ExpectedOption {
            option: "decoration:shadow:color",
            label: "Active shadow color",
            page: "windows",
            kind: ValueKind::Color,
            expected: OptionValue::Color(black_argb(number(settings, "shadow_active_opacity"))),
        });
        options.push(ExpectedOption {
            option: "decoration:shadow:color_inactive",
            label: "Inactive shadow color",
            page: "windows",
            kind: ValueKind::Color,
            expected: OptionValue::Color(black_argb(number(settings, "shadow_inactive_opacity"))),
        });
    }

    if flag(settings, "panels_translucent") && flag(settings, "panels_blur") && !software_rendering
    {
        options.push(ExpectedOption {
            option: "decoration:blur:enabled",
            label: "Blur behind panels",
            page: "appearance",
            kind: ValueKind::Bool,
            expected: OptionValue::Bool(true),
        });
    }

    if flag(settings, "transitions_enabled") {
        options.push(ExpectedOption {
            option: "animations:enabled",
            label: "Animations",
            page: "animations",
            kind: ValueKind::Bool,
            expected: OptionValue::Bool(true),
        });
    }

    if flag(settings, "traffic_lights_enabled") && hyprbars_loaded {
        let position = if text(settings, "traffic_lights_position") == "right" {
            "right"
        } else {
            "left"
        };
        let button_rounding = (number(settings, "traffic_light_size").floor() as i64) / 2;
        let inactive_color = if flag(settings, "traffic_lights_grey_inactive") {
            0x998e_8e93
        } else {
            0x0000_0000
        };
        options.push(ExpectedOption {
            option: "plugin:hyprbars:bar_buttons_alignment",
            label: "Button position",
            page: "titlebars",
            kind: ValueKind::Text,
            expected: OptionValue::Text(position.to_string()),
        });
        options.push(ExpectedOption {
            option: "plugin:hyprbars:bar_text_align",
            label: "Window title alignment",
            page: "titlebars",
            kind: ValueKind::Text,
            expected: OptionValue::Text(text(settings, "title_align").to_string()),
        });
        let content = text(settings, "title_bar_content");
        options.push(ExpectedOption {
            option: "plugin:hyprbars:bar_title_enabled",
            label: "Window title",
            page: "titlebars",
            kind: ValueKind::Bool,
            expected: OptionValue::Bool(!app_icon || content != "icon"),
        });
        if app_icon {
            options.push(ExpectedOption {
                option: "plugin:hyprbars:bar_app_icon",
                label: "App icon",
                page: "titlebars",
                kind: ValueKind::Bool,
                expected: OptionValue::Bool(matches!(content, "icon" | "both")),
            });
        }
        options.push(ExpectedOption {
            option: "plugin:hyprbars:button_rounding",
            label: "Traffic light size",
            page: "titlebars",
            kind: ValueKind::Int,
            expected: OptionValue::Int(button_rounding),
        });
        options.push(ExpectedOption {
            option: "plugin:hyprbars:icon_on_hover",
            label: "Icons on hover",
            page: "titlebars",
            kind: ValueKind::Bool,
            expected: OptionValue::Bool(flag(settings, "traffic_light_icons_on_hover")),
        });
        options.push(ExpectedOption {
            option: "plugin:hyprbars:inactive_button_color",
            label: "Grey unfocused traffic lights",
            page: "titlebars",
            kind: ValueKind::Color,
            expected: OptionValue::Color(inactive_color),
        });
        if flag(settings, "title_bars_always") {
            options.push(ExpectedOption {
                option: "plugin:hyprbars:workspace_tag",
                label: "Always show title bars",
                page: "titlebars",
                kind: ValueKind::Text,
                expected: OptionValue::Text(String::new()),
            });
        }
    }

    options
}

fn parse_color_string(spec: &str) -> Option<u32> {
    let trimmed = spec.trim();
    if let Some(inner) = trimmed
        .strip_prefix("rgba(")
        .and_then(|rest| rest.strip_suffix(')'))
        && inner.len() == 8
        && inner.chars().all(|ch| ch.is_ascii_hexdigit())
    {
        let rgb = u32::from_str_radix(&inner[..6], 16).ok()?;
        let alpha = u32::from_str_radix(&inner[6..], 16).ok()?;
        return Some((alpha << 24) | rgb);
    }
    if let Some(inner) = trimmed
        .strip_prefix("rgb(")
        .and_then(|rest| rest.strip_suffix(')'))
        && inner.len() == 6
        && inner.chars().all(|ch| ch.is_ascii_hexdigit())
    {
        let rgb = u32::from_str_radix(inner, 16).ok()?;
        return Some(0xff00_0000 | rgb);
    }
    None
}

fn parse_gradient(raw: &str) -> OptionValue {
    let stops: Vec<&str> = raw
        .split_whitespace()
        .filter(|part| !part.ends_with("deg"))
        .collect();
    if let [single] = stops.as_slice()
        && !single.is_empty()
        && single.len() <= 8
        && single.chars().all(|ch| ch.is_ascii_hexdigit())
        && let Ok(argb) = u32::from_str_radix(single, 16)
    {
        return OptionValue::Color(argb);
    }
    OptionValue::Text(raw.trim().to_string())
}

pub fn parse_getoption(kind: ValueKind, json_text: &str) -> Option<OptionValue> {
    let value: serde_json::Value = serde_json::from_str(json_text).ok()?;
    match kind {
        ValueKind::Int => value
            .get("int")
            .and_then(|entry| entry.as_i64())
            .or_else(|| {
                value
                    .get("float")
                    .and_then(|entry| entry.as_f64())
                    .map(|number| number.round() as i64)
            })
            .map(OptionValue::Int),
        ValueKind::Float => value
            .get("float")
            .and_then(|entry| entry.as_f64())
            .or_else(|| {
                value
                    .get("int")
                    .and_then(|entry| entry.as_i64())
                    .map(|number| number as f64)
            })
            .map(OptionValue::Float),
        ValueKind::Bool => value
            .get("bool")
            .and_then(|entry| entry.as_bool())
            .or_else(|| {
                value
                    .get("int")
                    .and_then(|entry| entry.as_i64())
                    .map(|number| number != 0)
            })
            .map(OptionValue::Bool),
        ValueKind::Vec2 => {
            if let Some(items) = value.get("vec2").and_then(|entry| entry.as_array())
                && items.len() == 2
            {
                let x = items[0]
                    .as_i64()
                    .or_else(|| items[0].as_f64().map(|number| number.round() as i64))?;
                let y = items[1]
                    .as_i64()
                    .or_else(|| items[1].as_f64().map(|number| number.round() as i64))?;
                return Some(OptionValue::Vec2(x, y));
            }
            if let Some(raw) = value.get("str").and_then(|entry| entry.as_str()) {
                let mut parts = raw.split_whitespace();
                let x = parts.next()?.parse::<f64>().ok()?.round() as i64;
                let y = parts.next()?.parse::<f64>().ok()?.round() as i64;
                return Some(OptionValue::Vec2(x, y));
            }
            None
        }
        ValueKind::Color => {
            if let Some(gradient) = value.get("gradient").and_then(|entry| entry.as_str()) {
                return Some(parse_gradient(gradient));
            }
            if let Some(number) = value.get("int").and_then(|entry| entry.as_i64()) {
                return Some(OptionValue::Color(number as u32));
            }
            if let Some(raw) = value.get("str").and_then(|entry| entry.as_str()) {
                return Some(
                    parse_color_string(raw)
                        .map(OptionValue::Color)
                        .unwrap_or_else(|| OptionValue::Text(raw.trim().to_string())),
                );
            }
            None
        }
        ValueKind::Text => value
            .get("str")
            .and_then(|entry| entry.as_str())
            .map(|text| {
                OptionValue::Text(if text == "[[EMPTY]]" {
                    String::new()
                } else {
                    text.to_string()
                })
            }),
    }
}

fn normalized_option(option: &str) -> String {
    option.replace(':', ".")
}

fn path_matches(segments: &[String], target: &str) -> bool {
    let mut joined = String::new();
    for segment in segments {
        for part in segment.split([':', '.']) {
            if part.is_empty() {
                continue;
            }
            if !joined.is_empty() {
                joined.push('.');
            }
            joined.push_str(part);
        }
    }
    joined == target
}

pub fn find_option_in_lua(source: &str, option: &str) -> Option<usize> {
    let target = normalized_option(option);
    let tokens = tokenize_lua(source);
    let mut matched = None;
    let mut config_depth: Option<usize> = None;
    let mut brace_depth = 0usize;
    let mut stack: Vec<(usize, String)> = Vec::new();
    let mut index = 0;

    while index < tokens.len() {
        match &tokens[index] {
            Token::Str(text, line) if normalized_option(text) == target => {
                matched = Some(*line);
                index += 1;
            }
            Token::Ident(name, _)
                if name == "hl"
                    && matches!(tokens.get(index + 1), Some(Token::Symbol('.')))
                    && matches!(tokens.get(index + 2), Some(Token::Ident(method, _)) if method == "config") =>
            {
                let mut cursor = index + 3;
                if matches!(tokens.get(cursor), Some(Token::Symbol('('))) {
                    cursor += 1;
                }
                if matches!(tokens.get(cursor), Some(Token::Symbol('{'))) {
                    brace_depth += 1;
                    config_depth = Some(brace_depth);
                    stack.clear();
                    index = cursor + 1;
                } else {
                    index += 3;
                }
            }
            Token::Symbol('{') => {
                brace_depth += 1;
                index += 1;
            }
            Token::Symbol('}') => {
                stack.retain(|(depth, _)| *depth < brace_depth);
                if config_depth == Some(brace_depth) {
                    config_depth = None;
                }
                brace_depth = brace_depth.saturating_sub(1);
                index += 1;
            }
            Token::Ident(key, line)
                if config_depth.is_some()
                    && matches!(tokens.get(index + 1), Some(Token::Symbol('='))) =>
            {
                if matches!(tokens.get(index + 2), Some(Token::Symbol('{'))) {
                    brace_depth += 1;
                    stack.push((brace_depth, key.clone()));
                    index += 3;
                } else {
                    let mut segments: Vec<String> =
                        stack.iter().map(|(_, part)| part.clone()).collect();
                    segments.push(key.clone());
                    if path_matches(&segments, &target) {
                        matched = Some(*line);
                    }
                    index += 2;
                }
            }
            Token::Symbol('[')
                if config_depth.is_some()
                    && matches!(tokens.get(index + 1), Some(Token::Str(_, _)))
                    && matches!(tokens.get(index + 2), Some(Token::Symbol(']')))
                    && matches!(tokens.get(index + 3), Some(Token::Symbol('='))) =>
            {
                if let Some(Token::Str(key, line)) = tokens.get(index + 1) {
                    if matches!(tokens.get(index + 4), Some(Token::Symbol('{'))) {
                        brace_depth += 1;
                        stack.push((brace_depth, key.clone()));
                        index += 5;
                    } else {
                        let mut segments: Vec<String> =
                            stack.iter().map(|(_, part)| part.clone()).collect();
                        segments.push(key.clone());
                        if path_matches(&segments, &target) {
                            matched = Some(*line);
                        }
                        index += 4;
                    }
                } else {
                    index += 1;
                }
            }
            _ => {
                index += 1;
            }
        }
    }

    matched
}

fn collect_lua_files(root: &Path, dir: &Path, out: &mut Vec<PathBuf>) {
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    let aresta_lua = root.join("aresta.lua");
    for entry in entries.flatten() {
        let path = entry.path();
        if path == aresta_lua {
            continue;
        }
        let Ok(file_type) = entry.file_type() else {
            continue;
        };
        if !file_type.is_symlink() && file_type.is_dir() {
            collect_lua_files(root, &path, out);
        } else if path.extension().is_some_and(|ext| ext == "lua") && path.is_file() {
            out.push(path);
        }
    }
}

pub fn find_in_hypr_config(hypr_dir: &Path, home: &Path, option: &str) -> Option<String> {
    let mut files = Vec::new();
    collect_lua_files(hypr_dir, hypr_dir, &mut files);
    let main_config = hypr_dir.join("hyprland.lua");
    files.sort_by(|a, b| {
        let a_main = *a == main_config;
        let b_main = *b == main_config;
        a_main.cmp(&b_main).then_with(|| a.cmp(b))
    });
    let mut found = None;
    for file in files {
        let Ok(content) = fs::read_to_string(&file) else {
            continue;
        };
        if let Some(line) = find_option_in_lua(&content, option) {
            found = Some(format!("{}:{line}", short_path(&file, home)));
        }
    }
    found
}

pub fn attribute_source(
    option: &str,
    actual: &OptionValue,
    active_toggles: &[&'static str],
    hypr_dir: &Path,
    home: &Path,
) -> Source {
    for &toggle in active_toggles.iter().rev() {
        if let Some(toggle_val) = toggles::option_value(toggle, option)
            && actual.matches_toggle(&toggle_val)
        {
            return Source::Toggle(toggle);
        }
    }
    if let Some(location) = find_in_hypr_config(hypr_dir, home, option) {
        return Source::Outside {
            location: Some(location),
        };
    }
    for &toggle in active_toggles.iter().rev() {
        if toggles::option_value(toggle, option).is_some() {
            return Source::Toggle(toggle);
        }
    }
    Source::Outside { location: None }
}

pub struct ScanEnv<'a> {
    pub dark: bool,
    pub blurred_shadow: bool,
    pub hyprbars_loaded: bool,
    pub software_rendering: bool,
    pub auto_timer_active: bool,
    pub toggles_dir: &'a Path,
    pub hypr_dir: &'a Path,
    pub omarchy_dir: &'a Path,
    pub settings_path: &'a Path,
    pub titlebars_path: &'a Path,
    pub windows_plugin_path: &'a Path,
    pub home: &'a Path,
}

pub fn scan_with(
    settings: &Settings,
    env: &ScanEnv<'_>,
    mut query: impl FnMut(&str) -> Option<String>,
) -> ScanResult {
    let active_toggles = toggles::active_in(env.toggles_dir);
    let app_icon = env.hyprbars_loaded
        && query("plugin:hyprbars:bar_app_icon")
            .and_then(|raw| parse_getoption(ValueKind::Bool, &raw))
            .is_some();
    let expected = expected_options(
        settings,
        env.dark,
        env.blurred_shadow,
        env.hyprbars_loaded,
        app_icon,
        env.software_rendering,
    );
    let mut diverged = Vec::new();
    let mut matching = Vec::new();

    for spec in expected {
        let Some(raw) = query(spec.option) else {
            continue;
        };
        let Some(actual) = parse_getoption(spec.kind, &raw) else {
            continue;
        };
        let source = if spec.expected.matches(&actual) {
            None
        } else {
            Some(attribute_source(
                spec.option,
                &actual,
                &active_toggles,
                env.hypr_dir,
                env.home,
            ))
        };
        let item = CheckItem {
            option: spec.option,
            label: spec.label,
            page: spec.page,
            expected: spec.expected,
            actual,
            source,
        };
        if item.diverged() {
            diverged.push(item);
        } else {
            matching.push(item);
        }
    }

    diverged.extend(matching);

    let health_env = HealthEnv {
        blurred_shadow: env.blurred_shadow,
        hyprbars_loaded: env.hyprbars_loaded,
        auto_timer_active: env.auto_timer_active,
        hypr_dir: env.hypr_dir,
        omarchy_dir: env.omarchy_dir,
        settings_path: env.settings_path,
        titlebars_path: env.titlebars_path,
        windows_plugin_path: env.windows_plugin_path,
        home: env.home,
    };
    let (raw_health_issues, health_passed) = health::run(settings, &health_env);
    let health_issues = raw_health_issues
        .into_iter()
        .map(|issue| Issue {
            kind: issue.kind,
            toggle: "",
            title: issue.title,
            subtitle: issue.subtitle,
            action: String::new(),
            command: issue.command,
            affects: Vec::new(),
        })
        .collect();

    ScanResult {
        items: diverged,
        health_issues,
        health_passed,
        dark: env.dark,
        blurred_shadow: env.blurred_shadow,
    }
}

fn loaded_plugins() -> (bool, bool) {
    let Ok(output) = Command::new("hyprctl")
        .args(["plugin", "list", "-j"])
        .stdin(Stdio::null())
        .stderr(Stdio::null())
        .output()
    else {
        return (false, false);
    };
    if !output.status.success() {
        return (false, false);
    }
    let Ok(list) = serde_json::from_slice::<serde_json::Value>(&output.stdout) else {
        return (false, false);
    };
    let Some(plugins) = list.as_array() else {
        return (false, false);
    };
    let has = |name: &str| {
        plugins
            .iter()
            .any(|plugin| plugin.get("name").and_then(|value| value.as_str()) == Some(name))
    };
    (has("aresta-windows"), has("hyprbars"))
}

fn query_getoption(option: &str) -> Option<String> {
    let output = Command::new("hyprctl")
        .args(["getoption", option, "-j"])
        .stdin(Stdio::null())
        .stderr(Stdio::null())
        .output()
        .ok()?;
    if !output.status.success() {
        return None;
    }
    String::from_utf8(output.stdout).ok()
}

fn software_rendering(runtime: Option<&OsStr>, signature: Option<&OsStr>, home: &Path) -> bool {
    let (Some(runtime), Some(signature)) = (runtime, signature) else {
        return false;
    };
    if runtime.is_empty() || signature.is_empty() {
        return false;
    }
    Path::new(runtime)
        .join("hypr")
        .join(signature)
        .join("omarchy-software-rendering")
        .exists()
        && !home
            .join(".local/state/omarchy/toggles/animations-without-gpu")
            .exists()
}

pub fn scan(settings: &Settings) -> ScanResult {
    let dark = theme::is_dark(&theme::current_directory()).unwrap_or(true);
    let (blurred_shadow, hyprbars_loaded) = loaded_plugins();
    let timer_active = health::auto_timer_active();
    let toggles_dir = toggles::directory();
    let home = theme::home();
    let hypr_dir = home.join(".config/hypr");
    let omarchy_dir = home.join(".config/omarchy");
    let settings_path = Settings::path();
    let windows_plugin_path = home.join(".local/lib/aresta/aresta-windows.so");
    let env = ScanEnv {
        dark,
        blurred_shadow,
        hyprbars_loaded,
        software_rendering: software_rendering(
            std::env::var_os("XDG_RUNTIME_DIR").as_deref(),
            std::env::var_os("HYPRLAND_INSTANCE_SIGNATURE").as_deref(),
            &home,
        ),
        auto_timer_active: timer_active,
        toggles_dir: &toggles_dir,
        hypr_dir: &hypr_dir,
        omarchy_dir: &omarchy_dir,
        settings_path: &settings_path,
        titlebars_path: Path::new(health::TITLEBARS_PLUGIN_PATH),
        windows_plugin_path: &windows_plugin_path,
        home: &home,
    };
    scan_with(settings, &env, query_getoption)
}

pub fn hyprland_version() -> String {
    let Ok(output) = Command::new("hyprctl")
        .args(["version", "-j"])
        .stdin(Stdio::null())
        .stderr(Stdio::null())
        .output()
    else {
        return "unknown".to_string();
    };
    if !output.status.success() {
        return "unknown".to_string();
    }
    let Ok(value) = serde_json::from_slice::<serde_json::Value>(&output.stdout) else {
        return "unknown".to_string();
    };
    value
        .get("version")
        .and_then(|entry| entry.as_str())
        .filter(|text| !text.is_empty())
        .or_else(|| {
            value
                .get("tag")
                .and_then(|entry| entry.as_str())
                .map(|tag| tag.trim_start_matches('v'))
                .filter(|text| !text.is_empty())
        })
        .unwrap_or("unknown")
        .to_string()
}

fn toggle_command_text(toggle: &str) -> String {
    let Some((program, args)) = toggles::revert_command(toggle) else {
        return String::new();
    };
    if args.is_empty() {
        program.to_string()
    } else {
        format!("{program} {}", args.join(" "))
    }
}

fn toggle_subtitle(count: usize) -> String {
    if count == 1 {
        "It overrides 1 Aresta setting.".to_string()
    } else {
        format!("It overrides {count} Aresta settings.")
    }
}

fn sanitize_home(text: &str, home: &Path) -> String {
    let home_str = home.to_string_lossy();
    let trimmed = home_str.trim_end_matches('/');
    if trimmed.is_empty() {
        return text.to_string();
    }
    text.replace(&format!("{trimmed}/"), "~/")
}

impl ScanResult {
    pub fn issues(&self) -> Vec<Issue> {
        let mut errors: Vec<Issue> = self
            .health_issues
            .iter()
            .filter(|issue| issue.kind == "err")
            .cloned()
            .collect();
        let mut toggle_issues: Vec<Issue> = Vec::new();
        let mut outside_issues: Vec<Issue> = Vec::new();
        for item in self.items.iter().filter(|item| item.diverged()) {
            match &item.source {
                Some(Source::Toggle(toggle)) => {
                    if let Some(existing) = toggle_issues
                        .iter_mut()
                        .find(|issue| issue.toggle == *toggle)
                    {
                        existing.affects.push(item.clone());
                        existing.subtitle = toggle_subtitle(existing.affects.len());
                    } else {
                        let label = toggles::label(toggle);
                        toggle_issues.push(Issue {
                            kind: "toggle",
                            toggle,
                            title: format!("Omarchy \"{label}\" is on"),
                            subtitle: toggle_subtitle(1),
                            action: format!("Turn Off {label}"),
                            command: toggle_command_text(toggle),
                            affects: vec![item.clone()],
                        });
                    }
                }
                Some(Source::Outside { location }) => {
                    let subtitle = match location {
                        Some(loc) => format!("Set outside Aresta · {loc}"),
                        None => "Set outside Aresta".to_string(),
                    };
                    outside_issues.push(Issue {
                        kind: "outside",
                        toggle: "",
                        title: format!("{} is set outside Aresta", item.label),
                        subtitle,
                        action: String::new(),
                        command: String::new(),
                        affects: vec![item.clone()],
                    });
                }
                None => {}
            }
        }
        errors.extend(toggle_issues);
        errors.extend(outside_issues);
        errors.extend(
            self.health_issues
                .iter()
                .filter(|issue| issue.kind != "err")
                .cloned(),
        );
        errors
    }

    pub fn issue_count(&self) -> usize {
        self.issues().len()
    }

    pub fn passed(&self) -> Vec<PassedCheck> {
        self.items
            .iter()
            .filter(|item| !item.diverged())
            .map(|item| PassedCheck {
                label: item.label.to_string(),
                detail: item.option.to_string(),
                status: item.actual.display(),
            })
            .chain(self.health_passed.iter().cloned())
            .collect()
    }

    #[cfg(test)]
    pub fn divergence_count(&self) -> usize {
        self.items.iter().filter(|item| item.diverged()).count()
    }

    fn find(&self, option: &str) -> Option<&CheckItem> {
        self.items.iter().find(|item| item.option == option)
    }

    fn find_diverged(&self, option: &str) -> Option<&CheckItem> {
        self.items
            .iter()
            .find(|item| item.option == option && item.diverged())
    }

    pub fn row_disabled(&self, key: &str) -> bool {
        for item in self.items.iter().filter(|item| item.diverged()) {
            if let Some(Source::Toggle(toggle)) = item.source
                && toggles::disabled_rows(toggle).contains(&key)
            {
                return true;
            }
            let disabled = match item.option {
                "decoration:rounding" => matches!(
                    key,
                    "corners_enabled" | "window_rounding" | "window_rounding_power"
                ),
                "decoration:rounding_power" => {
                    matches!(key, "window_rounding" | "window_rounding_power")
                }
                "general:border_size" => match item.actual {
                    OptionValue::Int(0) => matches!(
                        key,
                        "border_enabled"
                            | "border_size"
                            | "border_light_opacity"
                            | "border_dark_opacity"
                    ),
                    _ => key == "border_size",
                },
                "general:col.active_border" | "general:col.inactive_border" => {
                    key == "border_enabled"
                        || key
                            == if self.dark {
                                "border_dark_opacity"
                            } else {
                                "border_light_opacity"
                            }
                }
                "decoration:shadow:enabled" => matches!(
                    key,
                    "shadow_enabled"
                        | "shadow_range"
                        | "shadow_offset"
                        | "shadow_active_opacity"
                        | "shadow_inactive_opacity"
                ),
                "decoration:shadow:range" => key == "shadow_range",
                "decoration:shadow:render_power" => key == "shadow_enabled",
                "decoration:shadow:offset" => key == "shadow_offset",
                "decoration:shadow:color" => key == "shadow_active_opacity",
                "decoration:shadow:color_inactive" => key == "shadow_inactive_opacity",
                "decoration:blur:enabled" => key == "panels_blur",
                "animations:enabled" => {
                    matches!(key, "transitions_enabled" | "transitions_style")
                }
                "plugin:hyprbars:bar_buttons_alignment" => key == "traffic_lights_position",
                "plugin:hyprbars:bar_text_align" => key == "title_align",
                "plugin:hyprbars:bar_title_enabled" | "plugin:hyprbars:bar_app_icon" => {
                    key == "title_bar_content"
                }
                "plugin:hyprbars:button_rounding" => key == "traffic_light_size",
                "plugin:hyprbars:icon_on_hover" => key == "traffic_light_icons_on_hover",
                "plugin:hyprbars:inactive_button_color" => key == "traffic_lights_grey_inactive",
                "plugin:hyprbars:workspace_tag" => key == "title_bars_always",
                _ => false,
            };
            if disabled {
                return true;
            }
        }
        false
    }

    pub fn effective_flag(&self, key: &str) -> Option<bool> {
        match key {
            "corners_enabled" => match self.find_diverged("decoration:rounding")?.actual {
                OptionValue::Int(value) => Some(value > 0),
                _ => None,
            },
            "border_enabled" => match self.find_diverged("general:border_size")?.actual {
                OptionValue::Int(0) => Some(false),
                _ => None,
            },
            "shadow_enabled" => match self.find_diverged("decoration:shadow:enabled")?.actual {
                OptionValue::Bool(value) => Some(value),
                _ => None,
            },
            "panels_blur" => match self.find_diverged("decoration:blur:enabled")?.actual {
                OptionValue::Bool(value) => Some(value),
                _ => None,
            },
            "transitions_enabled" => match self.find_diverged("animations:enabled")?.actual {
                OptionValue::Bool(value) => Some(value),
                _ => None,
            },
            "traffic_light_icons_on_hover" => {
                match self.find_diverged("plugin:hyprbars:icon_on_hover")?.actual {
                    OptionValue::Bool(value) => Some(value),
                    _ => None,
                }
            }
            "traffic_lights_grey_inactive" => {
                match self
                    .find_diverged("plugin:hyprbars:inactive_button_color")?
                    .actual
                {
                    OptionValue::Color(argb) => Some(argb != 0),
                    _ => None,
                }
            }
            "title_bars_always" => {
                match &self.find_diverged("plugin:hyprbars:workspace_tag")?.actual {
                    OptionValue::Text(tag) => Some(tag.is_empty()),
                    _ => None,
                }
            }
            _ => None,
        }
    }

    pub fn effective_number(&self, key: &str, settings: &Settings) -> Option<f64> {
        match key {
            "window_rounding" => {
                if self.find_diverged("decoration:rounding").is_none()
                    && self.find_diverged("decoration:rounding_power").is_none()
                {
                    return None;
                }
                let rounding = match self.find("decoration:rounding")?.actual {
                    OptionValue::Int(value) => value as f64,
                    _ => return None,
                };
                let power = self
                    .find("decoration:rounding_power")
                    .and_then(|item| match item.actual {
                        OptionValue::Float(value) => Some(value),
                        OptionValue::Int(value) => Some(value as f64),
                        _ => None,
                    })
                    .unwrap_or_else(|| number(settings, "window_rounding_power").clamp(1.0, 10.0));
                Some(((rounding * power / 2.0) * 10.0).round() / 10.0)
            }
            "window_rounding_power" => {
                match self.find_diverged("decoration:rounding_power")?.actual {
                    OptionValue::Float(value) => Some((value * 10.0).round() / 10.0),
                    OptionValue::Int(value) => Some(value as f64),
                    _ => None,
                }
            }
            "border_size" => match self.find_diverged("general:border_size")?.actual {
                OptionValue::Int(value) => Some(value as f64),
                _ => None,
            },
            "border_dark_opacity" if self.dark => {
                black_opacity(self.find_diverged("general:col.active_border")?)
            }
            "border_light_opacity" if !self.dark => {
                black_opacity(self.find_diverged("general:col.active_border")?)
            }
            "shadow_range" => match self.find_diverged("decoration:shadow:range")?.actual {
                OptionValue::Int(value) => Some(if self.blurred_shadow {
                    (value as f64 * 3.0 / 4.0).round()
                } else {
                    value as f64
                }),
                _ => None,
            },
            "shadow_offset" => match self.find_diverged("decoration:shadow:offset")?.actual {
                OptionValue::Vec2(_, y) => Some(y as f64),
                _ => None,
            },
            "shadow_active_opacity" => {
                black_opacity(self.find_diverged("decoration:shadow:color")?)
            }
            "shadow_inactive_opacity" => {
                black_opacity(self.find_diverged("decoration:shadow:color_inactive")?)
            }
            "traffic_light_size" => {
                match self
                    .find_diverged("plugin:hyprbars:button_rounding")?
                    .actual
                {
                    OptionValue::Int(value) => Some((value * 2) as f64),
                    _ => None,
                }
            }
            _ => None,
        }
    }

    pub fn effective_text(&self, key: &str) -> Option<String> {
        let option = match key {
            "traffic_lights_position" => "plugin:hyprbars:bar_buttons_alignment",
            "title_align" => "plugin:hyprbars:bar_text_align",
            _ => return None,
        };
        match &self.find_diverged(option)?.actual {
            OptionValue::Text(value) => Some(value.clone()),
            _ => None,
        }
    }

    pub fn page_warning(&self, page: &str) -> String {
        let mut toggle_names: Vec<&'static str> = Vec::new();
        let mut outside = false;
        for item in self
            .items
            .iter()
            .filter(|item| item.page == page && item.diverged())
        {
            match &item.source {
                Some(Source::Toggle(name)) => {
                    if !toggle_names.contains(name) {
                        toggle_names.push(name);
                    }
                }
                Some(Source::Outside { .. }) => outside = true,
                None => {}
            }
        }
        toggle_names.sort_by_key(|name| {
            toggles::WATCHED
                .iter()
                .position(|watched| watched == name)
                .unwrap_or(usize::MAX)
        });
        let labels: Vec<&str> = toggle_names
            .iter()
            .map(|name| toggles::label(name))
            .filter(|label| !label.is_empty())
            .collect();
        match (labels.is_empty(), outside) {
            (true, false) => String::new(),
            (false, false) => format!(
                "Some settings on this page are overridden by Omarchy: {}.",
                labels.join(", ")
            ),
            (true, true) => "Some settings on this page are set outside Aresta.".to_string(),
            (false, true) => format!(
                "Some settings on this page are overridden by Omarchy ({}) and outside Aresta.",
                labels.join(", ")
            ),
        }
    }

    pub fn issues_json(&self) -> String {
        let rows: Vec<serde_json::Value> = self
            .issues()
            .into_iter()
            .map(|issue| {
                let affects: Vec<serde_json::Value> = issue
                    .affects
                    .iter()
                    .map(|item| {
                        json!({
                            "label": item.label,
                            "option": item.option,
                            "expected": item.expected.display(),
                            "actual": item.actual.display(),
                        })
                    })
                    .collect();
                json!({
                    "kind": issue.kind,
                    "toggle": issue.toggle,
                    "title": issue.title,
                    "subtitle": issue.subtitle,
                    "action": issue.action,
                    "command": issue.command,
                    "affects": affects,
                })
            })
            .collect();
        serde_json::Value::Array(rows).to_string()
    }

    pub fn passed_json(&self) -> String {
        let rows: Vec<serde_json::Value> = self
            .passed()
            .into_iter()
            .map(|item| {
                json!({
                    "label": item.label,
                    "option": item.detail,
                    "actual": item.status,
                })
            })
            .collect();
        serde_json::Value::Array(rows).to_string()
    }

    pub fn report(
        &self,
        app_version: &str,
        hypr_version: &str,
        checked_at: &str,
        home: &Path,
    ) -> String {
        let mut lines = vec![
            "Aresta Doctor report".to_string(),
            format!("Aresta Settings {app_version} · Hyprland {hypr_version}"),
            format!("Checked {checked_at}"),
            String::new(),
        ];
        let issues = self.issues();
        let passed = self.passed();
        if issues.is_empty() {
            if passed.is_empty() {
                lines.push("Could not read Hyprland options.".to_string());
            } else {
                lines.push(format!(
                    "Your system is ready. All {} checks passed.",
                    passed.len()
                ));
            }
        } else {
            for issue in &issues {
                let prefix = if issue.kind == "err" {
                    "Error"
                } else {
                    "Warning"
                };
                lines.push(format!("{prefix}: {}", issue.title));
                lines.push(format!("  {}", issue.subtitle));
                for item in &issue.affects {
                    lines.push(format!(
                        "  {:<28}Aresta {}, effective {}",
                        item.option,
                        item.expected.display(),
                        item.actual.display()
                    ));
                }
                if !issue.command.is_empty() {
                    lines.push(format!("  Fix: {}", issue.command));
                }
                lines.push(String::new());
            }
            let suffix = if passed.len() == 1 {
                "1 other check passed.".to_string()
            } else {
                format!("{} other checks passed.", passed.len())
            };
            lines.push(suffix);
        }
        sanitize_home(&lines.join("\n"), home)
    }
}

fn black_opacity(item: &CheckItem) -> Option<f64> {
    match item.actual {
        OptionValue::Color(argb) if (argb & 0x00ff_ffff) == 0 => {
            let alpha = ((argb >> 24) & 0xff) as f64;
            Some((alpha * 100.0 / 255.0).round())
        }
        _ => None,
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::health::test_support::{TestHost, default_settings};
    use std::collections::HashMap;

    fn matching_responses(dark: bool, blurred: bool) -> HashMap<&'static str, String> {
        let border = if dark {
            "26000000 0deg"
        } else {
            "0d000000 0deg"
        };
        let range = if blurred { 60 } else { 45 };
        let offset = if blurred { "[0, 18]" } else { "[0, 0]" };
        HashMap::from([
            (
                "decoration:rounding",
                r#"{"option":"decoration:rounding","int":15,"set":true}"#.to_string(),
            ),
            (
                "decoration:rounding_power",
                r#"{"option":"decoration:rounding_power","float":3.100000,"set":true}"#.to_string(),
            ),
            (
                "general:border_size",
                r#"{"option":"general:border_size","int":1,"set":true}"#.to_string(),
            ),
            (
                "general:col.active_border",
                format!(
                    r#"{{"option":"general:col.active_border","gradient":"{border}","set":true}}"#
                ),
            ),
            (
                "general:col.inactive_border",
                format!(
                    r#"{{"option":"general:col.inactive_border","gradient":"{border}","set":true}}"#
                ),
            ),
            (
                "decoration:shadow:enabled",
                r#"{"option":"decoration:shadow:enabled","bool":true,"set":true}"#.to_string(),
            ),
            (
                "decoration:shadow:range",
                format!(r#"{{"option":"decoration:shadow:range","int":{range},"set":true}}"#),
            ),
            (
                "decoration:shadow:render_power",
                r#"{"option":"decoration:shadow:render_power","int":2,"set":true}"#.to_string(),
            ),
            (
                "decoration:shadow:offset",
                format!(r#"{{"option":"decoration:shadow:offset","vec2":{offset},"set":true}}"#),
            ),
            (
                "decoration:shadow:color",
                r#"{"option":"decoration:shadow:color","gradient":"33000000 0deg","set":true}"#
                    .to_string(),
            ),
            (
                "decoration:shadow:color_inactive",
                r#"{"option":"decoration:shadow:color_inactive","gradient":"21000000 0deg","set":true}"#
                    .to_string(),
            ),
            (
                "animations:enabled",
                r#"{"option":"animations:enabled","bool":true,"set":true}"#.to_string(),
            ),
        ])
    }

    #[test]
    fn expected_value_formulas_match_aresta_lua() {
        assert_eq!(expected_rounding(24.0, 3.1), 15);
        assert_eq!(expected_rounding(20.0, 2.0), 20);
        assert_eq!(expected_rounding(24.0, 2.0), 20);
        assert_eq!(expected_rounding(24.0, 4.0), 12);
        assert_eq!(expected_shadow_range(45.0, false), 45);
        assert_eq!(expected_shadow_range(45.0, true), 60);
        assert_eq!(expected_shadow_range(30.0, true), 40);
        assert_eq!(alpha_byte(5.0), 0x0d);
        assert_eq!(alpha_byte(15.0), 0x26);
        assert_eq!(alpha_byte(20.0), 0x33);
        assert_eq!(alpha_byte(13.0), 0x21);
        assert_eq!(
            OptionValue::Color(black_argb(15.0)).display(),
            "rgba(00000026)"
        );
    }

    #[test]
    fn parses_getoption_json_variants() {
        assert_eq!(
            parse_getoption(
                ValueKind::Int,
                r#"{"option":"decoration:rounding","int":15,"set":true}"#
            ),
            Some(OptionValue::Int(15))
        );
        assert_eq!(
            parse_getoption(
                ValueKind::Float,
                r#"{"option":"decoration:rounding_power","float":3.100000,"set":true}"#
            ),
            Some(OptionValue::Float(3.1))
        );
        assert_eq!(
            parse_getoption(
                ValueKind::Bool,
                r#"{"option":"animations:enabled","bool":false,"set":true}"#
            ),
            Some(OptionValue::Bool(false))
        );
        assert_eq!(
            parse_getoption(
                ValueKind::Bool,
                r#"{"option":"animations:enabled","int":0,"set":true}"#
            ),
            Some(OptionValue::Bool(false))
        );
        assert_eq!(
            parse_getoption(
                ValueKind::Vec2,
                r#"{"option":"decoration:shadow:offset","vec2":[0,18],"set":true}"#
            ),
            Some(OptionValue::Vec2(0, 18))
        );
        assert_eq!(
            parse_getoption(
                ValueKind::Color,
                r#"{"option":"general:col.active_border","gradient":"26000000 0deg","set":true}"#
            ),
            Some(OptionValue::Color(0x2600_0000))
        );
        assert_eq!(
            parse_getoption(
                ValueKind::Color,
                r#"{"option":"general:col.active_border","gradient":"d000000 0deg","set":true}"#
            ),
            Some(OptionValue::Color(0x0d00_0000))
        );
        assert_eq!(
            parse_getoption(
                ValueKind::Color,
                r#"{"option":"general:col.active_border","gradient":"0 0deg","set":true}"#
            ),
            Some(OptionValue::Color(0x0000_0000))
        );
        assert_eq!(
            parse_getoption(
                ValueKind::Color,
                r#"{"option":"general:col.active_border","gradient":"ff33ccff ff00ff99 45deg","set":true}"#
            ),
            Some(OptionValue::Text("ff33ccff ff00ff99 45deg".to_string()))
        );
        assert_eq!(
            parse_getoption(
                ValueKind::Color,
                r#"{"option":"general:col.active_border","gradient":"123456789 0deg","set":true}"#
            ),
            Some(OptionValue::Text("123456789 0deg".to_string()))
        );
        assert_eq!(
            parse_getoption(
                ValueKind::Color,
                r#"{"option":"plugin:hyprbars:inactive_button_color","int":2576256659,"set":true}"#
            ),
            Some(OptionValue::Color(0x998e_8e93))
        );
        assert_eq!(
            parse_getoption(
                ValueKind::Text,
                r#"{"option":"plugin:hyprbars:workspace_tag","str":"[[EMPTY]]","set":true}"#
            ),
            Some(OptionValue::Text(String::new()))
        );
        assert_eq!(
            parse_getoption(
                ValueKind::Text,
                r#"{"option":"plugin:hyprbars:bar_text_align","str":"center","set":true}"#
            ),
            Some(OptionValue::Text("center".to_string()))
        );
    }

    fn title_options(content: &str, app_icon: bool) -> Vec<(&'static str, OptionValue)> {
        let mut settings = default_settings();
        if !content.is_empty() {
            settings.set("title_bar_content", Value::Text(content.into()));
        }
        expected_options(&settings, true, true, true, app_icon, false)
            .into_iter()
            .filter(|spec| {
                matches!(
                    spec.option,
                    "plugin:hyprbars:bar_title_enabled" | "plugin:hyprbars:bar_app_icon"
                )
            })
            .map(|spec| (spec.option, spec.expected))
            .collect()
    }

    #[test]
    fn title_bar_content_sets_the_title_and_the_app_icon() {
        for (content, title, icon) in [
            ("", true, false),
            ("title", true, false),
            ("icon", false, true),
            ("both", true, true),
        ] {
            assert_eq!(
                title_options(content, true),
                [
                    (
                        "plugin:hyprbars:bar_title_enabled",
                        OptionValue::Bool(title)
                    ),
                    ("plugin:hyprbars:bar_app_icon", OptionValue::Bool(icon)),
                ],
                "{content}"
            );
            assert_eq!(
                title_options(content, false),
                [("plugin:hyprbars:bar_title_enabled", OptionValue::Bool(true))],
                "{content}"
            );
        }
    }

    #[test]
    fn scan_checks_the_app_icon_only_when_the_titlebars_have_it() {
        let host = TestHost::healthy("app-icon");
        let mut settings = default_settings();
        settings.set("title_bar_content", Value::Text("icon".into()));
        let env = scan_env(&host, true, true, true);
        let bars = |title: bool, icon: Option<bool>| {
            let mut responses = matching_responses(true, true);
            responses.insert(
                "plugin:hyprbars:bar_title_enabled",
                format!(
                    r#"{{"option":"plugin:hyprbars:bar_title_enabled","bool":{title},"set":true}}"#
                ),
            );
            responses.insert(
                "plugin:hyprbars:bar_app_icon",
                match icon {
                    Some(icon) => format!(
                        r#"{{"option":"plugin:hyprbars:bar_app_icon","bool":{icon},"set":true}}"#
                    ),
                    None => "no such option".to_string(),
                },
            );
            responses
        };
        let check = |responses: HashMap<&'static str, String>| {
            scan_with(&settings, &env, |opt| responses.get(opt).cloned())
        };

        let result = check(bars(false, Some(true)));
        assert_eq!(result.divergence_count(), 0);
        assert!(result.find("plugin:hyprbars:bar_app_icon").is_some());

        let result = check(bars(true, Some(false)));
        assert_eq!(result.divergence_count(), 2);
        assert!(result.row_disabled("title_bar_content"));
        assert!(!result.row_disabled("title_align"));

        let result = check(bars(true, None));
        assert_eq!(result.divergence_count(), 0);
        assert!(result.find("plugin:hyprbars:bar_app_icon").is_none());

        host.cleanup();
    }

    fn scan_env(
        host: &TestHost,
        blurred_shadow: bool,
        hyprbars_loaded: bool,
        auto_timer_active: bool,
    ) -> ScanEnv<'_> {
        ScanEnv {
            dark: true,
            blurred_shadow,
            hyprbars_loaded,
            software_rendering: false,
            auto_timer_active,
            toggles_dir: &host.toggles_dir,
            hypr_dir: &host.hypr_dir,
            omarchy_dir: &host.omarchy_dir,
            settings_path: &host.settings_path,
            titlebars_path: &host.titlebars_path,
            windows_plugin_path: &host.windows_plugin_path,
            home: &host.home,
        }
    }

    #[test]
    fn scan_reports_all_ok_when_values_match() {
        let host = TestHost::healthy("all-ok");
        let mut settings = default_settings();
        settings.set("traffic_lights_enabled", Value::Flag(false));
        let responses = matching_responses(true, true);
        let env = scan_env(&host, true, false, true);
        let result = scan_with(&settings, &env, |opt| responses.get(opt).cloned());

        assert_eq!(result.divergence_count(), 0);
        assert_eq!(result.issue_count(), 0);
        assert_eq!(result.items.len(), 12);
        assert!(result.items.iter().all(|item| !item.diverged()));
        assert_eq!(result.page_warning("windows"), "");
        assert_eq!(result.page_warning("animations"), "");
        assert!(!result.row_disabled("window_rounding"));

        host.cleanup();
    }

    #[test]
    fn scan_accepts_unpadded_light_border_gradient() {
        let host = TestHost::healthy("light-unpadded-border");
        let mut settings = default_settings();
        settings.set("traffic_lights_enabled", Value::Flag(false));
        settings.set("border_light_opacity", Value::Number(5.0));
        let mut responses = matching_responses(false, true);
        responses.insert(
            "general:col.active_border",
            r#"{"option":"general:col.active_border","gradient":"d000000 0deg","set":true}"#
                .to_string(),
        );
        responses.insert(
            "general:col.inactive_border",
            r#"{"option":"general:col.inactive_border","gradient":"d000000 0deg","set":true}"#
                .to_string(),
        );
        let mut env = scan_env(&host, true, false, true);
        env.dark = false;
        let result = scan_with(&settings, &env, |opt| responses.get(opt).cloned());

        assert_eq!(result.divergence_count(), 0);
        assert_eq!(result.issue_count(), 0);

        host.cleanup();
    }

    #[test]
    fn scan_checks_panel_blur_only_when_aresta_turns_it_on() {
        let host = TestHost::healthy("panel-blur");
        let blur =
            |on: bool| format!(r#"{{"option":"decoration:blur:enabled","bool":{on},"set":true}}"#);
        let mut settings = default_settings();
        settings.set("traffic_lights_enabled", Value::Flag(false));
        let mut responses = matching_responses(true, true);
        responses.insert("decoration:blur:enabled", blur(true));
        let mut env = scan_env(&host, true, false, true);

        let result = scan_with(&settings, &env, |opt| responses.get(opt).cloned());
        let item = result.find("decoration:blur:enabled").unwrap();
        assert_eq!(item.page, "appearance");
        assert!(!item.diverged());

        responses.insert("decoration:blur:enabled", blur(false));
        let result = scan_with(&settings, &env, |opt| responses.get(opt).cloned());
        assert_eq!(result.divergence_count(), 1);
        assert_eq!(
            result.find("decoration:blur:enabled").unwrap().source,
            Some(Source::Outside { location: None })
        );
        assert!(result.row_disabled("panels_blur"));
        assert_eq!(result.effective_flag("panels_blur"), Some(false));
        assert_eq!(
            result.page_warning("appearance"),
            "Some settings on this page are set outside Aresta."
        );

        env.software_rendering = true;
        let result = scan_with(&settings, &env, |opt| responses.get(opt).cloned());
        assert!(result.find("decoration:blur:enabled").is_none());

        env.software_rendering = false;
        for key in ["panels_blur", "panels_translucent"] {
            let mut off = settings.clone();
            off.set(key, Value::Flag(false));
            let result = scan_with(&off, &env, |opt| responses.get(opt).cloned());
            assert!(result.find("decoration:blur:enabled").is_none(), "{key}");
        }

        host.cleanup();
    }

    #[test]
    fn software_rendering_follows_the_omarchy_marker_and_the_animations_toggle() {
        let root = std::env::temp_dir().join(format!("aresta-software-{}", std::process::id()));
        let runtime = root.join("run");
        let home = root.join("home");
        let marker = runtime.join("hypr/sig");
        fs::create_dir_all(&marker).unwrap();
        fs::create_dir_all(home.join(".local/state/omarchy/toggles")).unwrap();
        let check =
            || software_rendering(Some(runtime.as_os_str()), Some(OsStr::new("sig")), &home);

        assert!(!check());
        fs::write(marker.join("omarchy-software-rendering"), "").unwrap();
        assert!(check());
        assert!(!software_rendering(None, Some(OsStr::new("sig")), &home));
        assert!(!software_rendering(
            Some(runtime.as_os_str()),
            Some(OsStr::new("")),
            &home
        ));
        fs::write(
            home.join(".local/state/omarchy/toggles/animations-without-gpu"),
            "",
        )
        .unwrap();
        assert!(!check());

        fs::remove_dir_all(&root).unwrap();
    }

    #[test]
    fn scan_detects_toggle_divergences_and_disables_rows() {
        let host = TestHost::healthy("toggles");
        fs::write(host.toggles_dir.join("window-no-gaps.lua"), "").unwrap();
        fs::write(host.toggles_dir.join("no-animations.lua"), "").unwrap();

        let mut settings = default_settings();
        settings.set("traffic_lights_enabled", Value::Flag(false));
        let mut responses = matching_responses(true, true);
        responses.insert(
            "decoration:rounding",
            r#"{"option":"decoration:rounding","int":0,"set":true}"#.to_string(),
        );
        responses.insert(
            "general:border_size",
            r#"{"option":"general:border_size","int":0,"set":true}"#.to_string(),
        );
        responses.insert(
            "decoration:shadow:enabled",
            r#"{"option":"decoration:shadow:enabled","bool":false,"set":true}"#.to_string(),
        );
        responses.insert(
            "animations:enabled",
            r#"{"option":"animations:enabled","bool":false,"set":true}"#.to_string(),
        );

        let env = scan_env(&host, true, false, false);
        let result = scan_with(&settings, &env, |opt| responses.get(opt).cloned());

        assert_eq!(result.divergence_count(), 4);
        assert!(result.items[..4].iter().all(|item| item.diverged()));
        assert!(result.items[4..].iter().all(|item| !item.diverged()));

        assert_eq!(
            result.find("decoration:rounding").unwrap().source,
            Some(Source::Toggle("window-no-gaps"))
        );
        assert_eq!(
            result.find("general:border_size").unwrap().source,
            Some(Source::Toggle("window-no-gaps"))
        );
        assert_eq!(
            result.find("decoration:shadow:enabled").unwrap().source,
            Some(Source::Toggle("no-animations"))
        );
        assert_eq!(
            result.find("animations:enabled").unwrap().source,
            Some(Source::Toggle("no-animations"))
        );

        assert!(result.row_disabled("corners_enabled"));
        assert!(result.row_disabled("window_rounding"));
        assert!(result.row_disabled("border_size"));
        assert!(result.row_disabled("border_dark_opacity"));
        assert!(result.row_disabled("shadow_enabled"));
        assert!(result.row_disabled("shadow_range"));
        assert!(result.row_disabled("transitions_enabled"));
        assert!(result.row_disabled("transitions_style"));
        assert!(!result.row_disabled("windows_enabled"));

        assert_eq!(result.effective_flag("corners_enabled"), Some(false));
        assert_eq!(result.effective_flag("border_enabled"), Some(false));
        assert_eq!(result.effective_flag("shadow_enabled"), Some(false));
        assert_eq!(result.effective_flag("transitions_enabled"), Some(false));
        assert_eq!(
            result.effective_number("window_rounding", &settings),
            Some(0.0)
        );
        assert_eq!(result.effective_number("border_size", &settings), Some(0.0));

        assert_eq!(
            result.page_warning("windows"),
            "Some settings on this page are overridden by Omarchy: No animations, No gaps."
        );
        assert_eq!(
            result.page_warning("animations"),
            "Some settings on this page are overridden by Omarchy: No animations."
        );

        host.cleanup();
    }

    #[test]
    fn scan_names_config_file_and_line_for_outside_divergences() {
        let host = TestHost::healthy("outside");
        fs::write(
            host.hypr_dir.join("aresta.lua"),
            "hl.config({ decoration = { rounding = 15 } })\n",
        )
        .unwrap();
        fs::write(
            host.hypr_dir.join("looknfeel.lua"),
            "-- hl.config({ decoration = { rounding = 2 } })\nhl.config({\n  decoration = {\n    blur = { enabled = false },\n    rounding = 8,\n  },\n})\no.window({ class = \"x\" }, { border_size = 0 })\n",
        )
        .unwrap();

        let mut settings = default_settings();
        settings.set("traffic_lights_enabled", Value::Flag(false));
        let mut responses = matching_responses(true, true);
        responses.insert(
            "decoration:rounding",
            r#"{"option":"decoration:rounding","int":8,"set":true}"#.to_string(),
        );
        responses.insert(
            "general:border_size",
            r#"{"option":"general:border_size","int":3,"set":true}"#.to_string(),
        );

        let env = scan_env(&host, true, false, false);
        let result = scan_with(&settings, &env, |opt| responses.get(opt).cloned());

        assert_eq!(result.divergence_count(), 2);
        assert_eq!(
            result.find("decoration:rounding").unwrap().source,
            Some(Source::Outside {
                location: Some("~/.config/hypr/looknfeel.lua:5".to_string())
            })
        );
        assert_eq!(
            result.find("general:border_size").unwrap().source,
            Some(Source::Outside { location: None })
        );
        assert_eq!(
            result.effective_number("window_rounding", &settings),
            Some(12.4)
        );
        assert_eq!(result.effective_number("border_size", &settings), Some(3.0));
        assert_eq!(
            result.page_warning("windows"),
            "Some settings on this page are set outside Aresta."
        );

        host.cleanup();
    }

    #[test]
    fn groups_toggle_divergences_by_cause_and_keeps_outside_per_setting() {
        let host = TestHost::healthy("grouping");
        fs::write(host.toggles_dir.join("window-no-gaps.lua"), "").unwrap();
        fs::write(host.toggles_dir.join("no-animations.lua"), "").unwrap();
        fs::write(
            host.hypr_dir.join("looknfeel.lua"),
            "hl.config({ decoration = { shadow = { range = 12 } } })\n",
        )
        .unwrap();

        let mut settings = default_settings();
        settings.set("traffic_lights_enabled", Value::Flag(false));
        let mut responses = matching_responses(true, true);
        responses.insert(
            "decoration:rounding",
            r#"{"option":"decoration:rounding","int":0,"set":true}"#.to_string(),
        );
        responses.insert(
            "general:border_size",
            r#"{"option":"general:border_size","int":0,"set":true}"#.to_string(),
        );
        responses.insert(
            "decoration:shadow:enabled",
            r#"{"option":"decoration:shadow:enabled","bool":false,"set":true}"#.to_string(),
        );
        responses.insert(
            "animations:enabled",
            r#"{"option":"animations:enabled","bool":false,"set":true}"#.to_string(),
        );
        responses.insert(
            "decoration:shadow:range",
            r#"{"option":"decoration:shadow:range","int":12,"set":true}"#.to_string(),
        );

        let env = scan_env(&host, true, false, false);
        let result = scan_with(&settings, &env, |opt| responses.get(opt).cloned());
        let issues = result.issues();

        assert_eq!(result.issue_count(), 3);
        assert_eq!(result.passed().len(), 12);

        assert_eq!(issues[0].kind, "toggle");
        assert_eq!(issues[0].toggle, "window-no-gaps");
        assert_eq!(issues[0].title, "Omarchy \"No gaps\" is on");
        assert_eq!(issues[0].subtitle, "It overrides 2 Aresta settings.");
        assert_eq!(issues[0].action, "Turn Off No gaps");
        assert_eq!(
            issues[0].command,
            "omarchy-hyprland-toggle window-no-gaps off"
        );
        assert_eq!(issues[0].affects.len(), 2);

        assert_eq!(issues[1].kind, "toggle");
        assert_eq!(issues[1].toggle, "no-animations");
        assert_eq!(issues[1].title, "Omarchy \"No animations\" is on");
        assert_eq!(issues[1].subtitle, "It overrides 2 Aresta settings.");
        assert_eq!(issues[1].action, "Turn Off No animations");
        assert_eq!(issues[1].command, "omarchy-toggle-animations on");
        assert_eq!(issues[1].affects.len(), 2);

        assert_eq!(issues[2].kind, "outside");
        assert_eq!(issues[2].title, "Shadow size is set outside Aresta");
        assert_eq!(
            issues[2].subtitle,
            "Set outside Aresta · ~/.config/hypr/looknfeel.lua:1"
        );
        assert!(issues[2].action.is_empty());
        assert_eq!(issues[2].affects.len(), 1);

        host.cleanup();
    }

    #[test]
    fn builds_plain_text_doctor_report_with_tilde_paths() {
        let host = TestHost::healthy("report");
        fs::write(host.toggles_dir.join("window-no-gaps.lua"), "").unwrap();
        fs::write(
            host.hypr_dir.join("looknfeel.lua"),
            "hl.config({ decoration = { shadow = { range = 12 } } })\n",
        )
        .unwrap();

        let mut settings = default_settings();
        settings.set("traffic_lights_enabled", Value::Flag(false));
        let mut responses = matching_responses(true, true);
        let ok_env = scan_env(&host, true, false, true);
        let all_ok = scan_with(&settings, &ok_env, |opt| responses.get(opt).cloned());
        let ok_report = all_ok.report("0.2.0", "0.56.2", "2026-12-01 17:15", &host.home);
        assert!(ok_report.contains("Aresta Doctor report\n"));
        assert!(ok_report.contains("Aresta Settings 0.2.0 · Hyprland 0.56.2\n"));
        assert!(ok_report.contains("Checked 2026-12-01 17:15\n"));
        assert!(ok_report.contains("Your system is ready. All 18 checks passed."));

        fs::write(&host.settings_path, "dock_size = \"large\"\n").unwrap();
        responses.insert(
            "decoration:rounding",
            r#"{"option":"decoration:rounding","int":0,"set":true}"#.to_string(),
        );
        responses.insert(
            "general:border_size",
            r#"{"option":"general:border_size","int":0,"set":true}"#.to_string(),
        );
        responses.insert(
            "decoration:shadow:range",
            r#"{"option":"decoration:shadow:range","int":12,"set":true}"#.to_string(),
        );
        let with_issues = scan_with(&settings, &ok_env, |opt| responses.get(opt).cloned());
        let text = with_issues.report("0.2.0", "0.56.2", "2026-12-01 17:15", &host.home);

        assert!(text.contains("Error: settings.toml has an error\n"));
        assert!(text.contains("  Fix: $EDITOR ~/.config/aresta/settings.toml\n"));
        assert!(text.contains("Warning: Omarchy \"No gaps\" is on\n"));
        assert!(text.contains("  It overrides 2 Aresta settings.\n"));
        assert!(text.contains("  decoration:rounding         Aresta 15, effective 0\n"));
        assert!(text.contains("  general:border_size         Aresta 1, effective 0\n"));
        assert!(text.contains("  Fix: omarchy-hyprland-toggle window-no-gaps off\n"));
        assert!(text.contains("Warning: Shadow size is set outside Aresta\n"));
        assert!(text.contains("  Set outside Aresta · ~/.config/hypr/looknfeel.lua:1\n"));
        assert!(text.contains("14 other checks passed."));
        assert!(!text.contains(&host.home.to_string_lossy().to_string()));

        host.cleanup();
    }

    #[test]
    fn issues_are_ordered_errors_then_toggles_then_outside_then_system_warnings() {
        let host = TestHost::healthy("ordering");
        fs::write(&host.settings_path, "bad_key = 1\n").unwrap();
        fs::write(host.toggles_dir.join("window-no-gaps.lua"), "").unwrap();
        fs::write(
            host.hypr_dir.join("looknfeel.lua"),
            "hl.config({ decoration = { shadow = { range = 12 } } })\n",
        )
        .unwrap();

        let mut settings = default_settings();
        settings.set("appearance_auto", Value::Flag(true));
        let mut responses = matching_responses(true, true);
        responses.insert(
            "decoration:rounding",
            r#"{"option":"decoration:rounding","int":0,"set":true}"#.to_string(),
        );
        responses.insert(
            "decoration:shadow:range",
            r#"{"option":"decoration:shadow:range","int":12,"set":true}"#.to_string(),
        );

        let result = scan_with(&settings, &scan_env(&host, true, false, false), |opt| {
            responses.get(opt).cloned()
        });
        let kinds: Vec<&str> = result.issues().into_iter().map(|i| i.kind).collect();
        assert_eq!(kinds, vec!["err", "toggle", "outside", "warn", "warn"]);

        host.cleanup();
    }
}
