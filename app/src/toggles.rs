use std::ffi::OsStr;
use std::path::{Path, PathBuf};

use crate::theme;

const WATCHED: [&str; 4] = [
    "corners-rounded",
    "corners-sharp",
    "no-animations",
    "window-no-gaps",
];

const CORNERS_ROWS: [&str; 3] = [
    "corners_enabled",
    "window_rounding",
    "window_rounding_power",
];

const NO_GAPS_ROWS: [&str; 7] = [
    "corners_enabled",
    "window_rounding",
    "window_rounding_power",
    "border_enabled",
    "border_size",
    "border_light_opacity",
    "border_dark_opacity",
];

const NO_ANIMATIONS_ROWS: [&str; 7] = [
    "shadow_enabled",
    "shadow_range",
    "shadow_offset",
    "shadow_active_opacity",
    "shadow_inactive_opacity",
    "transitions_enabled",
    "transitions_style",
];

const CORNERS_ROUNDED_HYPR_ROUNDING: f64 = 6.0;
const CORNERS_ROUNDED_POWER: f64 = 3.0;

fn aresta_rounding(hypr_rounding: f64, power: f64) -> f64 {
    hypr_rounding * power / 2.0
}

fn directory_from(xdg_state_home: Option<&OsStr>, home: &Path) -> PathBuf {
    xdg_state_home
        .map(PathBuf::from)
        .filter(|path| path.is_absolute())
        .unwrap_or_else(|| home.join(".local/state"))
        .join("omarchy/toggles/hypr")
}

pub fn directory() -> PathBuf {
    directory_from(
        std::env::var_os("XDG_STATE_HOME").as_deref(),
        &theme::home(),
    )
}

pub fn active_in(dir: &Path) -> Vec<&'static str> {
    WATCHED
        .into_iter()
        .filter(|name| dir.join(format!("{name}.lua")).is_file())
        .collect()
}

pub fn active() -> Vec<&'static str> {
    active_in(&directory())
}

pub fn disabled_rows(name: &str) -> &'static [&'static str] {
    match name {
        "corners-sharp" | "corners-rounded" => &CORNERS_ROWS,
        "window-no-gaps" => &NO_GAPS_ROWS,
        "no-animations" => &NO_ANIMATIONS_ROWS,
        _ => &[],
    }
}

pub fn row_disabled(active: &[&str], key: &str) -> bool {
    active
        .iter()
        .any(|toggle| disabled_rows(toggle).contains(&key))
}

pub fn effective_flag(active: &[&str], key: &str) -> Option<bool> {
    let mut result = None;
    for toggle in WATCHED {
        if !active.contains(&toggle) {
            continue;
        }
        let override_value = match (toggle, key) {
            ("corners-rounded", "corners_enabled") => Some(true),
            ("corners-sharp" | "window-no-gaps", "corners_enabled") => Some(false),
            ("window-no-gaps", "border_enabled") => Some(false),
            ("no-animations", "shadow_enabled" | "transitions_enabled") => Some(false),
            _ => None,
        };
        if override_value.is_some() {
            result = override_value;
        }
    }
    result
}

pub fn effective_number(active: &[&str], key: &str) -> Option<f64> {
    let mut result = None;
    for toggle in WATCHED {
        if !active.contains(&toggle) {
            continue;
        }
        let override_value = match (toggle, key) {
            ("corners-rounded", "window_rounding") => Some(aresta_rounding(
                CORNERS_ROUNDED_HYPR_ROUNDING,
                CORNERS_ROUNDED_POWER,
            )),
            ("corners-rounded", "window_rounding_power") => Some(CORNERS_ROUNDED_POWER),
            ("corners-sharp" | "window-no-gaps", "window_rounding") => Some(0.0),
            ("window-no-gaps", "border_size") => Some(0.0),
            _ => None,
        };
        if override_value.is_some() {
            result = override_value;
        }
    }
    result
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::settings;
    use std::fs;

    fn scratch(name: &str) -> PathBuf {
        let base =
            std::env::temp_dir().join(format!("aresta-toggles-{name}-{}", std::process::id()));
        let _ = fs::remove_dir_all(&base);
        fs::create_dir_all(&base).unwrap();
        base
    }

    #[test]
    fn directory_honors_xdg_state_home() {
        let home = Path::new("/home/tester");
        let default = PathBuf::from("/home/tester/.local/state/omarchy/toggles/hypr");
        assert_eq!(directory_from(None, home), default);
        assert_eq!(directory_from(Some(OsStr::new("")), home), default);
        assert_eq!(
            directory_from(Some(OsStr::new("relative/state")), home),
            default
        );
        assert_eq!(
            directory_from(Some(OsStr::new("/tmp/custom-state")), home),
            PathBuf::from("/tmp/custom-state/omarchy/toggles/hypr")
        );
    }

    #[test]
    fn detects_only_watched_toggle_files() {
        let dir = scratch("detect");
        assert!(active_in(&dir).is_empty());

        for ignored in [
            "bar-glassy.lua",
            "flags.lua",
            "single-window-aspect-ratio.lua",
            "window-glassy.lua",
            "window-opaque.lua",
        ] {
            fs::write(dir.join(ignored), "").unwrap();
        }
        assert!(active_in(&dir).is_empty());

        fs::write(dir.join("no-animations.lua"), "").unwrap();
        fs::write(dir.join("window-no-gaps.lua"), "").unwrap();
        assert_eq!(active_in(&dir), ["no-animations", "window-no-gaps"]);

        fs::write(dir.join("corners-sharp.lua"), "").unwrap();
        fs::write(dir.join("corners-rounded.lua"), "").unwrap();
        assert_eq!(
            active_in(&dir),
            [
                "corners-rounded",
                "corners-sharp",
                "no-animations",
                "window-no-gaps",
            ]
        );

        fs::remove_file(dir.join("window-no-gaps.lua")).unwrap();
        assert_eq!(
            active_in(&dir),
            ["corners-rounded", "corners-sharp", "no-animations"]
        );

        fs::remove_dir_all(&dir).unwrap();
    }

    #[test]
    fn maps_each_toggle_to_the_rows_it_disables() {
        let all_keys: Vec<&str> = settings::PAGES
            .iter()
            .flat_map(|page| page.keys.iter().copied())
            .collect();
        for toggle in WATCHED {
            for key in disabled_rows(toggle) {
                assert!(all_keys.contains(key), "{toggle}: {key}");
                assert_ne!(*key, "windows_enabled");
            }
        }
        assert_eq!(
            disabled_rows("corners-sharp"),
            [
                "corners_enabled",
                "window_rounding",
                "window_rounding_power"
            ]
        );
        assert_eq!(
            disabled_rows("corners-rounded"),
            [
                "corners_enabled",
                "window_rounding",
                "window_rounding_power"
            ]
        );
        assert_eq!(
            disabled_rows("window-no-gaps"),
            [
                "corners_enabled",
                "window_rounding",
                "window_rounding_power",
                "border_enabled",
                "border_size",
                "border_light_opacity",
                "border_dark_opacity",
            ]
        );
        assert_eq!(
            disabled_rows("no-animations"),
            [
                "shadow_enabled",
                "shadow_range",
                "shadow_offset",
                "shadow_active_opacity",
                "shadow_inactive_opacity",
                "transitions_enabled",
                "transitions_style",
            ]
        );
        for non_blocking in [
            "bar-glassy",
            "flags",
            "single-window-aspect-ratio",
            "window-glassy",
            "window-opaque",
            "unknown-toggle",
        ] {
            assert!(disabled_rows(non_blocking).is_empty(), "{non_blocking}");
        }

        let affected_pages: Vec<&str> = settings::PAGES
            .iter()
            .filter(|page| page.keys.iter().any(|key| row_disabled(&WATCHED, key)))
            .map(|page| page.id)
            .collect();
        assert_eq!(affected_pages, ["windows", "animations"]);

        assert!(!row_disabled(&[], "corners_enabled"));
        assert!(row_disabled(&["corners-sharp"], "window_rounding"));
        assert!(!row_disabled(&["corners-sharp"], "border_enabled"));
        assert!(row_disabled(&["window-no-gaps"], "border_dark_opacity"));
        assert!(!row_disabled(&["window-no-gaps"], "shadow_enabled"));
        assert!(row_disabled(&["no-animations"], "shadow_inactive_opacity"));
        assert!(row_disabled(&["no-animations"], "transitions_enabled"));
        assert!(row_disabled(&["no-animations"], "transitions_style"));
        assert!(!row_disabled(&["no-animations"], "corners_enabled"));
    }

    #[test]
    fn effective_values_reflect_active_toggles_in_load_order() {
        assert_eq!(effective_flag(&[], "corners_enabled"), None);
        assert_eq!(effective_number(&[], "window_rounding"), None);

        assert_eq!(
            effective_flag(&["corners-sharp"], "corners_enabled"),
            Some(false)
        );
        assert_eq!(
            effective_number(&["corners-sharp"], "window_rounding"),
            Some(0.0)
        );
        assert_eq!(
            effective_number(&["corners-sharp"], "window_rounding_power"),
            None
        );

        assert_eq!(
            effective_flag(&["corners-rounded"], "corners_enabled"),
            Some(true)
        );
        let rounded_radius = effective_number(&["corners-rounded"], "window_rounding").unwrap();
        let rounded_power =
            effective_number(&["corners-rounded"], "window_rounding_power").unwrap();
        assert_eq!(rounded_radius, 9.0);
        assert_eq!(rounded_power, 3.0);
        assert_eq!((rounded_radius * 2.0 / rounded_power).round(), 6.0);

        assert_eq!(
            effective_flag(&["window-no-gaps"], "corners_enabled"),
            Some(false)
        );
        assert_eq!(
            effective_number(&["window-no-gaps"], "window_rounding"),
            Some(0.0)
        );
        assert_eq!(
            effective_flag(&["window-no-gaps"], "border_enabled"),
            Some(false)
        );
        assert_eq!(
            effective_number(&["window-no-gaps"], "border_size"),
            Some(0.0)
        );
        assert_eq!(
            effective_number(&["window-no-gaps"], "border_light_opacity"),
            None
        );

        assert_eq!(
            effective_flag(&["no-animations"], "shadow_enabled"),
            Some(false)
        );
        assert_eq!(
            effective_flag(&["no-animations"], "transitions_enabled"),
            Some(false)
        );
        assert_eq!(effective_number(&["no-animations"], "shadow_range"), None);

        let stacked = ["window-no-gaps", "corners-rounded"];
        assert_eq!(effective_flag(&stacked, "corners_enabled"), Some(false));
        assert_eq!(effective_number(&stacked, "window_rounding"), Some(0.0));
        assert_eq!(
            effective_number(&stacked, "window_rounding_power"),
            Some(3.0)
        );
    }
}
