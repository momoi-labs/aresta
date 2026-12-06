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
    let check = || software_rendering(Some(runtime.as_os_str()), Some(OsStr::new("sig")), &home);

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
