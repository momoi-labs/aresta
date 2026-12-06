use std::ffi::OsStr;
use std::fs;
use std::os::unix::fs::PermissionsExt;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

use chrono::Local;

use crate::theme;

pub const WATCHED: [&str; 4] = [
    "corners-rounded",
    "corners-sharp",
    "no-animations",
    "window-no-gaps",
];

#[derive(Clone, Debug, PartialEq)]
pub enum ToggleValue {
    Int(i64),
    Float(f64),
    Bool(bool),
}

#[derive(Clone, Debug, PartialEq, Eq)]
pub struct RevertedToggle {
    pub toggle: &'static str,
    pub backup_path: PathBuf,
}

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

const NO_ANIMATIONS_ROWS: [&str; 8] = [
    "panels_blur",
    "shadow_enabled",
    "shadow_range",
    "shadow_offset",
    "shadow_active_opacity",
    "shadow_inactive_opacity",
    "transitions_enabled",
    "transitions_style",
];

pub fn state_home_from(xdg_state_home: Option<&OsStr>, home: &Path) -> PathBuf {
    xdg_state_home
        .map(PathBuf::from)
        .filter(|path| path.is_absolute())
        .unwrap_or_else(|| home.join(".local/state"))
}

pub fn state_home() -> PathBuf {
    state_home_from(
        std::env::var_os("XDG_STATE_HOME").as_deref(),
        &theme::home(),
    )
}

fn directory_from(xdg_state_home: Option<&OsStr>, home: &Path) -> PathBuf {
    state_home_from(xdg_state_home, home).join("omarchy/toggles/hypr")
}

pub fn directory() -> PathBuf {
    directory_from(
        std::env::var_os("XDG_STATE_HOME").as_deref(),
        &theme::home(),
    )
}

pub fn backup_root() -> PathBuf {
    state_home().join("aresta/backups/toggles")
}

pub fn watched_name(name: &str) -> Option<&'static str> {
    WATCHED.into_iter().find(|watched| *watched == name)
}

pub fn label(name: &str) -> &'static str {
    match name {
        "corners-rounded" => "Rounded corners",
        "corners-sharp" => "Sharp corners",
        "no-animations" => "No animations",
        "window-no-gaps" => "No gaps",
        _ => "",
    }
}

pub fn active_in(dir: &Path) -> Vec<&'static str> {
    WATCHED
        .into_iter()
        .filter(|name| dir.join(format!("{name}.lua")).is_file())
        .collect()
}

pub fn disabled_rows(name: &str) -> &'static [&'static str] {
    match name {
        "corners-sharp" | "corners-rounded" => &CORNERS_ROWS,
        "window-no-gaps" => &NO_GAPS_ROWS,
        "no-animations" => &NO_ANIMATIONS_ROWS,
        _ => &[],
    }
}

pub fn option_value(name: &str, option: &str) -> Option<ToggleValue> {
    match (name, option) {
        ("corners-rounded", "decoration:rounding") => Some(ToggleValue::Int(6)),
        ("corners-rounded", "decoration:rounding_power") => Some(ToggleValue::Float(3.0)),
        ("corners-sharp", "decoration:rounding") => Some(ToggleValue::Int(0)),
        ("window-no-gaps", "general:border_size") => Some(ToggleValue::Int(0)),
        ("window-no-gaps", "decoration:rounding") => Some(ToggleValue::Int(0)),
        ("no-animations", "animations:enabled") => Some(ToggleValue::Bool(false)),
        ("no-animations", "decoration:shadow:enabled") => Some(ToggleValue::Bool(false)),
        ("no-animations", "decoration:blur:enabled") => Some(ToggleValue::Bool(false)),
        _ => None,
    }
}

pub fn revert_command(name: &str) -> Option<(&'static str, &'static [&'static str])> {
    match name {
        "no-animations" => Some(("omarchy-toggle-animations", &["on"])),
        "corners-sharp" | "corners-rounded" => Some(("omarchy-hyprland-corners", &["theme"])),
        "window-no-gaps" => Some(("omarchy-hyprland-toggle", &["window-no-gaps", "off"])),
        _ => None,
    }
}

pub fn undo_command(name: &str) -> Option<(&'static str, &'static [&'static str])> {
    match name {
        "no-animations" => Some(("omarchy-toggle-animations", &["off"])),
        "corners-sharp" => Some(("omarchy-hyprland-corners", &["sharp"])),
        "corners-rounded" => Some(("omarchy-hyprland-corners", &["rounded"])),
        "window-no-gaps" => Some(("omarchy-hyprland-toggle", &["window-no-gaps", "on"])),
        _ => None,
    }
}

fn affected_by_revert(toggle: &'static str) -> &'static [&'static str] {
    match toggle {
        "corners-sharp" | "corners-rounded" => &["corners-sharp", "corners-rounded"],
        "no-animations" => &["no-animations"],
        "window-no-gaps" => &["window-no-gaps"],
        _ => &[],
    }
}

fn find_on_path(program: &str, path_env: Option<&OsStr>) -> Option<PathBuf> {
    let path_env = path_env?;
    for dir in std::env::split_paths(path_env) {
        let candidate = dir.join(program);
        if let Ok(meta) = fs::metadata(&candidate)
            && meta.is_file()
            && meta.permissions().mode() & 0o111 != 0
        {
            return Some(candidate);
        }
    }
    None
}

fn unique_backup_dir(backup_root: &Path, stamp: &str) -> PathBuf {
    let primary = backup_root.join(stamp);
    if !primary.exists() {
        return primary;
    }
    for suffix in 1..1000 {
        let candidate = backup_root.join(format!("{stamp}-{suffix}"));
        if !candidate.exists() {
            return candidate;
        }
    }
    primary
}

fn backup_into_dir(
    toggles_dir: &Path,
    dir: &Path,
    toggle: &'static str,
) -> Result<PathBuf, String> {
    let source = toggles_dir.join(format!("{toggle}.lua"));
    if !source.is_file() {
        return Err(format!("Toggle file not found: {}", source.display()));
    }
    fs::create_dir_all(dir).map_err(|error| {
        format!(
            "Could not create backup directory {}: {error}",
            dir.display()
        )
    })?;
    let dest = dir.join(format!("{toggle}.lua"));
    fs::copy(&source, &dest)
        .map_err(|error| format!("Could not back up {}: {error}", source.display()))?;
    Ok(dest)
}

#[cfg(test)]
pub fn backup_file(
    toggles_dir: &Path,
    backup_root: &Path,
    name: &str,
    stamp: &str,
) -> Result<PathBuf, String> {
    let toggle = watched_name(name).ok_or_else(|| format!("Unknown toggle: {name}"))?;
    let dir = unique_backup_dir(backup_root, stamp);
    backup_into_dir(toggles_dir, &dir, toggle)
}

pub fn restore_file(backup_path: &Path, toggles_dir: &Path, name: &str) -> Result<PathBuf, String> {
    let toggle = watched_name(name).ok_or_else(|| format!("Unknown toggle: {name}"))?;
    if !backup_path.is_file() {
        return Err(format!("Backup file not found: {}", backup_path.display()));
    }
    fs::create_dir_all(toggles_dir).map_err(|error| {
        format!(
            "Could not create toggles directory {}: {error}",
            toggles_dir.display()
        )
    })?;
    let dest = toggles_dir.join(format!("{toggle}.lua"));
    fs::copy(backup_path, &dest)
        .map_err(|error| format!("Could not restore {}: {error}", dest.display()))?;
    Ok(dest)
}

fn run_command(binary: &Path, args: &[&str]) -> Result<(), String> {
    let output = Command::new(binary)
        .args(args)
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .output()
        .map_err(|error| format!("{}: {error}", binary.display()))?;
    if output.status.success() {
        Ok(())
    } else {
        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
        if stderr.is_empty() {
            Err(format!("{}: {}", binary.display(), output.status))
        } else {
            Err(stderr)
        }
    }
}

fn hyprctl_reload(path_env: Option<&OsStr>) -> Result<(), String> {
    let Some(program) = find_on_path("hyprctl", path_env) else {
        return Err("hyprctl reload: hyprctl not found".to_string());
    };
    let output = Command::new(&program)
        .arg("reload")
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .output()
        .map_err(|error| format!("hyprctl reload: {error}"))?;
    if output.status.success() {
        Ok(())
    } else {
        let stderr = String::from_utf8_lossy(&output.stderr).trim().to_string();
        if stderr.is_empty() {
            Err(format!("hyprctl reload: {}", output.status))
        } else {
            Err(stderr)
        }
    }
}

fn revert_toggle_in(
    name: &str,
    toggles_dir: &Path,
    backup_root: &Path,
    stamp: &str,
    path_env: Option<&OsStr>,
) -> Result<Vec<RevertedToggle>, String> {
    let toggle = watched_name(name).ok_or_else(|| format!("Unknown toggle: {name}"))?;
    let affected: Vec<&'static str> = affected_by_revert(toggle)
        .iter()
        .copied()
        .filter(|candidate| toggles_dir.join(format!("{candidate}.lua")).is_file())
        .collect();
    if affected.is_empty() {
        return Err(format!(
            "Toggle file not found: {}",
            toggles_dir.join(format!("{toggle}.lua")).display()
        ));
    }
    let dir = unique_backup_dir(backup_root, stamp);
    let mut reverted = Vec::with_capacity(affected.len());
    for candidate in &affected {
        let backup_path = backup_into_dir(toggles_dir, &dir, candidate)?;
        reverted.push(RevertedToggle {
            toggle: candidate,
            backup_path,
        });
    }
    let mut ran_command = false;
    if let Some((program, args)) = revert_command(toggle)
        && let Some(binary) = find_on_path(program, path_env)
    {
        run_command(&binary, args)?;
        ran_command = true;
    }
    let mut removed_locally = false;
    for entry in &reverted {
        let target = toggles_dir.join(format!("{}.lua", entry.toggle));
        if target.exists() {
            fs::remove_file(&target)
                .map_err(|error| format!("Could not remove {}: {error}", target.display()))?;
            removed_locally = true;
        }
    }
    if !ran_command || removed_locally {
        hyprctl_reload(path_env)?;
    }
    Ok(reverted)
}

pub fn revert_toggle(name: &str) -> Result<Vec<RevertedToggle>, String> {
    let toggles_dir = directory();
    let root = backup_root();
    let stamp = Local::now().format("%Y%m%d-%H%M%S").to_string();
    let path_env = std::env::var_os("PATH");
    revert_toggle_in(name, &toggles_dir, &root, &stamp, path_env.as_deref())
}

fn undo_toggle_in(
    name: &str,
    backup_path: &Path,
    toggles_dir: &Path,
    path_env: Option<&OsStr>,
) -> Result<(), String> {
    let toggle = watched_name(name).ok_or_else(|| format!("Unknown toggle: {name}"))?;
    let backup_bytes = fs::read(backup_path)
        .map_err(|error| format!("Could not read {}: {error}", backup_path.display()))?;
    let command_ok = undo_command(toggle)
        .and_then(|(program, args)| Some((find_on_path(program, path_env)?, args)))
        .is_some_and(|(binary, args)| run_command(&binary, args).is_ok());
    let target = toggles_dir.join(format!("{toggle}.lua"));
    if !command_ok || fs::read(&target).ok().as_deref() != Some(backup_bytes.as_slice()) {
        restore_file(backup_path, toggles_dir, toggle)?;
        hyprctl_reload(path_env)?;
    }
    Ok(())
}

pub fn undo_toggle(name: &str, backup_path: &Path) -> Result<(), String> {
    let toggles_dir = directory();
    let path_env = std::env::var_os("PATH");
    undo_toggle_in(name, backup_path, &toggles_dir, path_env.as_deref())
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
                "panels_blur",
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
            .filter(|page| {
                page.keys.iter().any(|key| {
                    WATCHED
                        .iter()
                        .any(|toggle| disabled_rows(toggle).contains(key))
                })
            })
            .map(|page| page.id)
            .collect();
        assert_eq!(affected_pages, ["appearance", "windows", "animations"]);
    }

    #[test]
    fn backs_up_and_restores_toggle_files() {
        let base = scratch("backup");
        let toggles_dir = base.join("omarchy/toggles/hypr");
        let backups = base.join("aresta/backups/toggles");
        fs::create_dir_all(&toggles_dir).unwrap();
        let content =
            "hl.config({ general = { border_size = 0 }, decoration = { rounding = 0 } })\n";
        let source = toggles_dir.join("window-no-gaps.lua");
        fs::write(&source, content).unwrap();

        let backup =
            backup_file(&toggles_dir, &backups, "window-no-gaps", "20261201-010203").unwrap();
        assert_eq!(backup, backups.join("20261201-010203/window-no-gaps.lua"));
        assert_eq!(fs::read_to_string(&backup).unwrap(), content);

        let second =
            backup_file(&toggles_dir, &backups, "window-no-gaps", "20261201-010203").unwrap();
        assert_eq!(second, backups.join("20261201-010203-1/window-no-gaps.lua"));

        fs::remove_file(&source).unwrap();
        assert!(!source.exists());

        let restored = restore_file(&backup, &toggles_dir, "window-no-gaps").unwrap();
        assert_eq!(restored, source);
        assert_eq!(fs::read_to_string(&source).unwrap(), content);

        assert!(backup_file(&toggles_dir, &backups, "../escape", "20261201-010203").is_err());
        assert!(restore_file(&backup, &toggles_dir, "unknown").is_err());

        fs::remove_dir_all(&base).unwrap();
    }

    fn write_script(path: &Path, body: &str) {
        fs::write(path, body).unwrap();
        fs::set_permissions(path, fs::Permissions::from_mode(0o755)).unwrap();
    }

    #[test]
    fn reverts_both_corner_toggles_with_backups_for_each() {
        let base = scratch("corners-both");
        let toggles_dir = base.join("omarchy/toggles/hypr");
        let backups = base.join("aresta/backups/toggles");
        let shim_dir = base.join("shims");
        let cmd_log = base.join("corners.log");
        let reload_log = base.join("hyprctl.log");
        fs::create_dir_all(&toggles_dir).unwrap();
        fs::create_dir_all(&shim_dir).unwrap();

        let sharp = "hl.config({ decoration = { rounding = 0 } })\n";
        let rounded = "hl.config({ decoration = { rounding = 6 } })\n";
        fs::write(toggles_dir.join("corners-sharp.lua"), sharp).unwrap();
        fs::write(toggles_dir.join("corners-rounded.lua"), rounded).unwrap();

        write_script(
            &shim_dir.join("omarchy-hyprland-corners"),
            &format!(
                "#!/bin/sh\necho \"$*\" >> '{}'\nrm -f '{}/corners-sharp.lua' '{}/corners-rounded.lua'\n",
                cmd_log.display(),
                toggles_dir.display(),
                toggles_dir.display(),
            ),
        );
        write_script(
            &shim_dir.join("hyprctl"),
            &format!("#!/bin/sh\necho \"$*\" >> '{}'\n", reload_log.display()),
        );

        let reverted = revert_toggle_in(
            "corners-sharp",
            &toggles_dir,
            &backups,
            "20261201-010203",
            Some(shim_dir.as_os_str()),
        )
        .unwrap();

        assert_eq!(reverted.len(), 2);
        assert_eq!(reverted[0].toggle, "corners-sharp");
        assert_eq!(reverted[1].toggle, "corners-rounded");
        assert_eq!(fs::read_to_string(&reverted[0].backup_path).unwrap(), sharp);
        assert_eq!(
            fs::read_to_string(&reverted[1].backup_path).unwrap(),
            rounded
        );
        assert!(!toggles_dir.join("corners-sharp.lua").exists());
        assert!(!toggles_dir.join("corners-rounded.lua").exists());
        assert_eq!(fs::read_to_string(&cmd_log).unwrap().trim(), "theme");
        assert!(!reload_log.exists());

        fs::remove_dir_all(&base).unwrap();
    }

    #[test]
    fn revert_removes_leftover_file_and_reloads() {
        let base = scratch("revert-leftover");
        let toggles_dir = base.join("omarchy/toggles/hypr");
        let backups = base.join("aresta/backups/toggles");
        let shim_dir = base.join("shims");
        let reload_log = base.join("hyprctl.log");
        fs::create_dir_all(&toggles_dir).unwrap();
        fs::create_dir_all(&shim_dir).unwrap();

        let content = "hl.config({ general = { border_size = 0 } })\n";
        fs::write(toggles_dir.join("window-no-gaps.lua"), content).unwrap();
        write_script(
            &shim_dir.join("omarchy-hyprland-toggle"),
            "#!/bin/sh\nexit 0\n",
        );
        write_script(
            &shim_dir.join("hyprctl"),
            &format!("#!/bin/sh\necho \"$*\" >> '{}'\n", reload_log.display()),
        );

        let reverted = revert_toggle_in(
            "window-no-gaps",
            &toggles_dir,
            &backups,
            "20261201-010203",
            Some(shim_dir.as_os_str()),
        )
        .unwrap();

        assert_eq!(reverted.len(), 1);
        assert_eq!(reverted[0].toggle, "window-no-gaps");
        assert_eq!(
            fs::read_to_string(&reverted[0].backup_path).unwrap(),
            content
        );
        assert!(!toggles_dir.join("window-no-gaps.lua").exists());
        assert_eq!(fs::read_to_string(&reload_log).unwrap().trim(), "reload");

        fs::remove_dir_all(&base).unwrap();
    }

    #[test]
    fn undo_falls_back_to_backup_when_command_fails() {
        let base = scratch("undo-fallback");
        let toggles_dir = base.join("omarchy/toggles/hypr");
        let backup_dir = base.join("aresta/backups/toggles/20261201-010203");
        let shim_dir = base.join("shims");
        let reload_log = base.join("hyprctl.log");
        fs::create_dir_all(&toggles_dir).unwrap();
        fs::create_dir_all(&backup_dir).unwrap();
        fs::create_dir_all(&shim_dir).unwrap();

        let content = "hl.config({ animations = { enabled = false } })\n";
        let backup_path = backup_dir.join("no-animations.lua");
        fs::write(&backup_path, content).unwrap();
        write_script(
            &shim_dir.join("omarchy-toggle-animations"),
            "#!/bin/sh\nexit 1\n",
        );
        write_script(
            &shim_dir.join("hyprctl"),
            &format!("#!/bin/sh\necho \"$*\" >> '{}'\n", reload_log.display()),
        );

        undo_toggle_in(
            "no-animations",
            &backup_path,
            &toggles_dir,
            Some(shim_dir.as_os_str()),
        )
        .unwrap();

        assert_eq!(
            fs::read_to_string(toggles_dir.join("no-animations.lua")).unwrap(),
            content
        );
        assert_eq!(fs::read_to_string(&reload_log).unwrap().trim(), "reload");

        fs::remove_dir_all(&base).unwrap();
    }
}
