use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};

pub const AGENT: &str = "dev.momoi-labs.aresta.polkit";
const STOCK: &str = "omarchy.polkit";

fn installer(plugins: &Path) -> Option<PathBuf> {
    let bar = plugins.join("dev.momoi-labs.aresta");
    let path = bar.canonicalize().ok()?;
    if !bar.is_symlink() || !path.ends_with("plugins/bar") {
        return None;
    }
    let helper = path.parent()?.parent()?.join("scripts/aresta-polkit");
    (helper.is_file() && !helper.is_symlink()).then_some(helper)
}

fn recovery(home: &Path, link: &Path) -> Option<PathBuf> {
    let state = home.join(".local/state/aresta/polkit");
    let current = state.join("current");
    let backup = current.canonicalize().ok()?;
    let helper = backup.join("aresta-polkit");
    (current.is_symlink()
        && backup.parent()? == state.canonicalize().ok()?
        && link.is_symlink()
        && link.canonicalize().ok()? == backup.join("plugin")
        && helper.is_file()
        && !helper.is_symlink())
    .then_some(helper)
}

pub fn state(home: &Path, list: &[serde_json::Value]) -> (&'static str, Option<PathBuf>) {
    let plugins = home.join(".config/omarchy/plugins");
    let link = plugins.join(AGENT);
    let managed = recovery(home, &link);
    if let Some(helper) = &managed
        && helper.with_file_name("pending").is_file()
    {
        return ("retry", managed);
    }
    let mut providers = list
        .iter()
        .filter(|p| p["enabled"] == true && (p["id"] == STOCK || p["clonedFrom"] == STOCK));
    let Some(id) = providers.next().and_then(|p| p["id"].as_str()) else {
        return ("unknown", None);
    };
    if providers.next().is_some() {
        return ("unknown", None);
    }
    if managed.is_some() {
        return match id {
            AGENT => ("on", managed),
            STOCK => ("off", managed),
            _ => ("conflict", None),
        };
    }
    if id == AGENT {
        return ("external", None);
    }
    if fs::symlink_metadata(&link).is_ok()
        || fs::symlink_metadata(home.join(".local/state/aresta/polkit/current")).is_ok()
    {
        return ("conflict", None);
    }
    match installer(&plugins) {
        Some(path) => ("off", Some(path)),
        None => ("missing", None),
    }
}

pub fn switch(home: &Path, list: &[serde_json::Value], enable: bool) -> Result<(), String> {
    let (status, helper) = state(home, list);
    let helper = helper
        .filter(|_| matches!((enable, status), (true, "off") | (false, "on" | "retry")))
        .ok_or("The authorization provider changed. Check its status and try again.")?;
    let output = Command::new(helper)
        .arg(match status {
            "retry" => "retry",
            "off" => "enable",
            _ => "disable",
        })
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .output()
        .map_err(|error| format!("aresta-polkit: {error}"))?;
    if !output.status.success() {
        let reason = String::from_utf8_lossy(&output.stderr);
        return Err(if reason.trim().is_empty() {
            format!("aresta-polkit: {}", output.status)
        } else {
            reason.trim().to_string()
        });
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    use std::os::unix::fs::symlink;

    #[test]
    fn switch_follows_the_sole_selected_provider_and_requires_ownership() {
        let home = std::env::temp_dir().join(format!("aresta-auth-{}", std::process::id()));
        fs::create_dir(&home).unwrap();
        let stock = json!({"id": STOCK, "enabled": true});
        let agent = json!({"id": AGENT, "clonedFrom": STOCK, "enabled": true, "active": false});
        let selected = std::slice::from_ref(&agent);
        let original = std::slice::from_ref(&stock);
        assert_eq!(state(&home, &[]), ("unknown", None));
        assert_eq!(
            state(&home, &[agent.clone(), stock.clone()]),
            ("unknown", None)
        );
        assert_eq!(state(&home, selected), ("external", None));
        assert_eq!(state(&home, original), ("missing", None));

        let plugins = home.join(".config/omarchy/plugins");
        let bar = plugins.join("dev.momoi-labs.aresta");
        let checkout = home.join("checkout");
        let enable = checkout.join("scripts/aresta-polkit");
        fs::create_dir_all(&plugins).unwrap();
        fs::create_dir_all(checkout.join("plugins/bar")).unwrap();
        fs::create_dir_all(checkout.join("scripts")).unwrap();
        fs::write(&enable, "").unwrap();
        symlink(checkout.join("plugins/bar"), &bar).unwrap();
        assert_eq!(state(&home, original), ("off", Some(enable)));
        fs::remove_dir_all(checkout).unwrap();
        assert_eq!(state(&home, original), ("missing", None));

        let base = home.join(".local/state/aresta/polkit");
        let backup = base.join("backup-example");
        let restore = backup.join("aresta-polkit");
        fs::create_dir_all(backup.join("plugin")).unwrap();
        fs::write(&restore, "").unwrap();
        symlink(&backup, base.join("current")).unwrap();
        assert_eq!(state(&home, original), ("conflict", None));
        assert_eq!(state(&home, selected), ("external", None));
        symlink(backup.join("plugin"), plugins.join(AGENT)).unwrap();
        assert_eq!(state(&home, original), ("off", Some(restore.clone())));
        fs::write(backup.join("pending"), "disable").unwrap();
        assert_eq!(state(&home, &[]), ("retry", Some(restore.clone())));
        assert_eq!(state(&home, original), ("retry", Some(restore.clone())));
        assert!(switch(&home, original, true).is_err());
        fs::remove_file(backup.join("pending")).unwrap();
        assert_eq!(state(&home, selected), ("on", Some(restore)));
        assert!(switch(&home, selected, true).is_err());
        fs::remove_dir_all(home).unwrap();
    }
}
