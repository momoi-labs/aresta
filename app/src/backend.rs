#[cxx_qt::bridge]
pub mod qobject {
    unsafe extern "C++" {
        include!("cxx-qt-lib/qstring.h");
        type QString = cxx_qt_lib::QString;
        include!("cxx-qt-lib/qstringlist.h");
        type QStringList = cxx_qt_lib::QStringList;
    }

    extern "RustQt" {
        #[qobject]
        #[qml_element]
        #[qproperty(QString, background)]
        #[qproperty(QString, foreground)]
        #[qproperty(QString, accent)]
        #[qproperty(QString, theme_name, cxx_name = "themeName")]
        #[qproperty(bool, appearance_dark, cxx_name = "appearanceDark")]
        #[qproperty(QStringList, themes)]
        #[qproperty(i32, revision)]
        #[qproperty(QString, recording)]
        #[qproperty(QString, error)]
        #[qproperty(QString, current_wallpaper, cxx_name = "currentWallpaper")]
        #[qproperty(f64, auto_next, cxx_name = "autoNext")]
        #[qproperty(bool, auto_next_dark, cxx_name = "autoNextDark")]
        #[qproperty(bool, auto_solar, cxx_name = "autoSolar")]
        #[qproperty(QString, auto_error, cxx_name = "autoError")]
        #[qproperty(i32, wallpapers)]
        #[qproperty(i32, thumbnails)]
        #[qproperty(i32, check_revision, cxx_name = "checkRevision")]
        #[qproperty(i32, issue_count, cxx_name = "issueCount")]
        #[qproperty(QString, authorization_state, cxx_name = "authorizationState")]
        #[qproperty(bool, authorization_busy, cxx_name = "authorizationBusy")]
        #[qproperty(bool, checking)]
        #[qproperty(QString, checked_at, cxx_name = "checkedAt")]
        type Backend = super::BackendRust;

        #[qinvokable]
        fn tick(self: Pin<&mut Self>);

        #[qinvokable]
        fn number(&self, key: &QString) -> f64;

        #[qinvokable]
        fn flag(&self, key: &QString) -> bool;

        #[qinvokable]
        fn text(&self, key: &QString) -> QString;

        #[qinvokable]
        #[cxx_name = "reservedHeight"]
        fn reserved_height(&self, name: &QString) -> i32;

        #[qinvokable]
        #[cxx_name = "previewQuake"]
        fn preview_quake(self: Pin<&mut Self>);

        #[qinvokable]
        #[cxx_name = "appLabel"]
        fn app_label(&self, value: &QString) -> QString;

        #[qinvokable]
        #[cxx_name = "appDetail"]
        fn app_detail(&self, value: &QString) -> QString;

        #[qinvokable]
        #[cxx_name = "appMissing"]
        fn app_missing(&self, value: &QString) -> bool;

        #[qinvokable]
        #[cxx_name = "desktopApps"]
        fn desktop_apps(&self) -> QString;

        #[qinvokable]
        #[cxx_name = "setNumber"]
        fn set_number(self: Pin<&mut Self>, key: &QString, value: f64);

        #[qinvokable]
        #[cxx_name = "setFlag"]
        fn set_flag(self: Pin<&mut Self>, key: &QString, value: bool);

        #[qinvokable]
        #[cxx_name = "clearList"]
        fn clear_list(self: Pin<&mut Self>, key: &QString);

        #[qinvokable]
        #[cxx_name = "setText"]
        fn set_text(self: Pin<&mut Self>, key: &QString, value: &QString);

        #[qinvokable]
        #[cxx_name = "shortcutLabels"]
        fn shortcut_labels(&self, key: &QString) -> QStringList;

        #[qinvokable]
        #[cxx_name = "startRecording"]
        fn start_recording(self: Pin<&mut Self>, key: &QString);

        #[qinvokable]
        #[cxx_name = "stopRecording"]
        fn stop_recording(self: Pin<&mut Self>);

        #[qinvokable]
        fn record(self: Pin<&mut Self>, modifiers: u32, keycode: i32) -> bool;

        #[qinvokable]
        #[cxx_name = "clearShortcut"]
        fn clear_shortcut(self: Pin<&mut Self>);

        #[qinvokable]
        #[cxx_name = "refreshThemes"]
        fn refresh_themes(self: Pin<&mut Self>);

        #[qinvokable]
        #[cxx_name = "reduceMotion"]
        fn reduce_motion(&self) -> bool;

        #[qinvokable]
        #[cxx_name = "themeSlug"]
        fn theme_slug(&self, name: &QString) -> QString;

        #[qinvokable]
        #[cxx_name = "themeTitle"]
        fn theme_title(&self, slug: &QString) -> QString;

        #[qinvokable]
        #[cxx_name = "themeNames"]
        fn theme_names(&self, dark: bool) -> QStringList;

        #[qinvokable]
        #[cxx_name = "themeDark"]
        fn theme_dark(&self, name: &QString) -> bool;

        #[qinvokable]
        #[cxx_name = "themeColors"]
        fn theme_colors(&self, name: &QString) -> QStringList;

        #[qinvokable]
        #[cxx_name = "themePalette"]
        fn theme_palette(&self, name: &QString) -> QStringList;

        #[qinvokable]
        #[cxx_name = "themeLuminance"]
        fn theme_luminance(&self, name: &QString) -> f64;

        #[qinvokable]
        #[cxx_name = "themeFile"]
        fn theme_file(&self, name: &QString) -> QString;

        #[qinvokable]
        #[cxx_name = "setAppearance"]
        fn set_appearance(self: Pin<&mut Self>, mode: &QString);

        #[qinvokable]
        #[cxx_name = "pickTheme"]
        fn pick_theme(self: Pin<&mut Self>, dark: bool, name: &QString);

        #[qinvokable]
        #[cxx_name = "wallpaperSources"]
        fn wallpaper_sources(&self) -> QStringList;

        #[qinvokable]
        #[cxx_name = "wallpaperImages"]
        fn wallpaper_images(&self, path: &QString) -> QStringList;

        #[qinvokable]
        fn thumbnail(&self, path: &QString, size: i32) -> QString;

        #[qinvokable]
        #[cxx_name = "setWallpaper"]
        fn set_wallpaper(self: Pin<&mut Self>, path: &QString);

        #[qinvokable]
        #[cxx_name = "addPhoto"]
        fn add_photo(self: Pin<&mut Self>, path: &QString);

        #[qinvokable]
        #[cxx_name = "addFolder"]
        fn add_folder(self: Pin<&mut Self>, path: &QString);

        #[qinvokable]
        #[cxx_name = "shortPath"]
        fn short_path(&self, path: &QString) -> QString;

        #[qinvokable]
        #[cxx_name = "hasBattery"]
        fn has_battery(&self) -> bool;

        #[qinvokable]
        #[cxx_name = "userName"]
        fn user_name(&self) -> QString;

        #[qinvokable]
        #[cxx_name = "refreshAuthorization"]
        fn refresh_authorization(self: Pin<&mut Self>);

        #[qinvokable]
        #[cxx_name = "switchAuthorization"]
        fn switch_authorization(self: Pin<&mut Self>, enable: bool);

        #[qinvokable]
        #[cxx_name = "pluginInstalled"]
        fn plugin_installed(&self, id: &QString) -> bool;

        #[qinvokable]
        #[cxx_name = "pluginEnabled"]
        fn plugin_enabled(&self, id: &QString) -> bool;

        #[qinvokable]
        #[cxx_name = "setPluginEnabled"]
        fn set_plugin_enabled(self: Pin<&mut Self>, id: &QString, value: bool, fallback: &QString);

        #[qinvokable]
        #[cxx_name = "pageDefault"]
        fn page_default(&self, page: &QString) -> bool;

        #[qinvokable]
        #[cxx_name = "restoreDefaults"]
        fn restore_defaults(self: Pin<&mut Self>, page: &QString);

        #[qinvokable]
        #[cxx_name = "refreshCheck"]
        fn refresh_check(self: Pin<&mut Self>);

        #[qinvokable]
        #[cxx_name = "checkAgain"]
        fn check_again(self: Pin<&mut Self>);

        #[qinvokable]
        #[cxx_name = "pageWarning"]
        fn page_warning(&self, page: &QString) -> QString;

        #[qinvokable]
        #[cxx_name = "doctorIssues"]
        fn doctor_issues(&self) -> QString;

        #[qinvokable]
        #[cxx_name = "passedChecks"]
        fn passed_checks(&self) -> QString;

        #[qinvokable]
        #[cxx_name = "doctorReport"]
        fn doctor_report(&self) -> QString;

        #[qinvokable]
        #[cxx_name = "revertedToggles"]
        fn reverted_toggles(&self) -> QString;

        #[qinvokable]
        #[cxx_name = "revertToggle"]
        fn revert_toggle(self: Pin<&mut Self>, name: &QString);

        #[qinvokable]
        #[cxx_name = "undoRevert"]
        fn undo_revert(self: Pin<&mut Self>, name: &QString);

        #[qinvokable]
        #[cxx_name = "exportSettings"]
        fn export_settings(self: Pin<&mut Self>, path: &QString) -> QString;

        #[qinvokable]
        #[cxx_name = "importSettings"]
        fn import_settings(self: Pin<&mut Self>, path: &QString) -> QString;

        #[qinvokable]
        #[cxx_name = "rowDisabled"]
        fn row_disabled(&self, key: &QString) -> bool;

        #[qinvokable]
        #[cxx_name = "effectiveFlag"]
        fn effective_flag(&self, key: &QString) -> bool;

        #[qinvokable]
        #[cxx_name = "effectiveNumber"]
        fn effective_number(&self, key: &QString) -> f64;

        #[qinvokable]
        #[cxx_name = "effectiveText"]
        fn effective_text(&self, key: &QString) -> QString;
    }

    impl cxx_qt::Initialize for Backend {}
    impl cxx_qt::Threading for Backend {}
}

use crate::apps;
use crate::authorization;
use crate::auto;
use crate::check::{self, ScanResult};
use crate::keys;
use crate::settings::{self, Page, Settings, Value};
use crate::theme;
use crate::thumbnail;
use crate::toggles::{self, RevertedToggle};
use crate::transfer;
use crate::wallpaper;
use chrono::Local;
use core::pin::Pin;
use cxx_qt::{CxxQtType, Threading};
use cxx_qt_lib::{QString, QStringList};
use serde_json::json;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::Arc;
use std::sync::atomic::AtomicU64;
use std::time::{Duration, Instant, SystemTime};

const RELOAD_DELAY: Duration = Duration::from_millis(250);
const CHECK_SPIN_MIN: Duration = Duration::from_millis(320);
const FREEZE_LIMIT: Duration = Duration::from_millis(200);
const FREEZE_PAINT: Duration = Duration::from_millis(34);
static HOLDS: AtomicU64 = AtomicU64::new(0);
const THEMES_DELAY: Duration = Duration::from_millis(300);
const RECORD_SUBMAP: &str = "aresta-record";

pub struct BackendRust {
    background: QString,
    foreground: QString,
    accent: QString,
    theme_name: QString,
    appearance_dark: bool,
    themes: QStringList,
    revision: i32,
    recording: QString,
    error: QString,
    current_wallpaper: QString,
    auto_next: f64,
    auto_next_dark: bool,
    auto_solar: bool,
    auto_error: QString,
    wallpapers: i32,
    thumbnails: i32,
    check_revision: i32,
    issue_count: i32,
    authorization_state: QString,
    authorization_busy: bool,
    checking: bool,
    checked_at: QString,
    thumbnail_queue: thumbnail::Queue,
    modes: Vec<(String, bool)>,
    theme_requests: Arc<AtomicU64>,
    check_requests: Arc<AtomicU64>,
    authorization_requests: Arc<AtomicU64>,
    themes_stamp: theme::Stamp,
    themes_at: Option<Instant>,
    plugins: Vec<String>,
    scan: ScanResult,
    checked_stamp: String,
    reverted: Vec<RevertedToggle>,
    settings: Settings,
    settings_stamp: Option<SystemTime>,
    colors_stamp: Option<SystemTime>,
    auto_stamp: Option<SystemTime>,
    reload_at: Option<Instant>,
}

impl Default for BackendRust {
    fn default() -> Self {
        Self {
            background: QString::from("#1e1e1e"),
            foreground: QString::from("#dddddd"),
            accent: QString::from("#0a84ff"),
            theme_name: QString::default(),
            appearance_dark: true,
            themes: QStringList::default(),
            revision: 0,
            recording: QString::default(),
            error: QString::default(),
            current_wallpaper: QString::default(),
            auto_next: 0.0,
            auto_next_dark: false,
            auto_solar: true,
            auto_error: QString::default(),
            wallpapers: 0,
            thumbnails: 0,
            check_revision: 0,
            issue_count: 0,
            authorization_state: QString::from("unknown"),
            authorization_busy: false,
            checking: false,
            checked_at: QString::default(),
            thumbnail_queue: thumbnail::Queue::default(),
            modes: Vec::new(),
            theme_requests: Arc::default(),
            check_requests: Arc::default(),
            authorization_requests: Arc::default(),
            themes_stamp: theme::Stamp::new(),
            themes_at: None,
            plugins: Vec::new(),
            scan: ScanResult::default(),
            checked_stamp: String::new(),
            reverted: Vec::new(),
            settings: Settings::load(),
            settings_stamp: modified(&Settings::path()),
            colors_stamp: None,
            auto_stamp: None,
            reload_at: None,
        }
    }
}

fn modified(path: &Path) -> Option<SystemTime> {
    fs::metadata(path).and_then(|meta| meta.modified()).ok()
}

fn spawn(program: &str, args: &[&str]) -> Result<(), String> {
    let mut command = Command::new(program);
    command.args(args);
    run_detached(command, program)
}

fn dark_in(modes: &[(String, bool)], name: &str) -> bool {
    let slug = theme::slug(name);
    modes
        .iter()
        .find(|(name, _)| theme::slug(name) == slug)
        .map(|(_, dark)| *dark)
        .or_else(|| theme::directory(&slug).and_then(|directory| theme::is_dark(&directory)))
        .unwrap_or(true)
}

fn run_detached(mut command: Command, program: &str) -> Result<(), String> {
    let mut child = command
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|error| format!("{program}: {error}"))?;
    std::thread::spawn(move || child.wait());
    Ok(())
}

fn plugin_list() -> Result<Vec<serde_json::Value>, String> {
    let output = Command::new("omarchy-plugin-list")
        .arg("--json")
        .stdin(Stdio::null())
        .stderr(Stdio::null())
        .output()
        .map_err(|error| format!("omarchy-plugin-list: {error}"))?;
    if !output.status.success() {
        return Err("Could not read the Omarchy plugin list".to_string());
    }
    serde_json::from_slice(&output.stdout)
        .map_err(|_| "Could not read the Omarchy plugin list".to_string())
}

fn enabled_plugins() -> Result<Vec<String>, String> {
    Ok(plugin_list()?
        .iter()
        .filter(|plugin| plugin["enabled"].as_bool() == Some(true))
        .filter_map(|plugin| plugin["id"].as_str().map(String::from))
        .collect())
}

fn hyprctl_dispatch(expression: &str) -> Result<(), String> {
    spawn("hyprctl", &["dispatch", expression])
}

fn freeze(name: &str) -> bool {
    Command::new("hyprctl")
        .args(["dispatch", &format!("hl.dsp.global(\"aresta:{name}\")")])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status()
        .is_ok_and(|status| status.success())
}

fn animations(method: &str, hold: &str) {
    let _ = Command::new("omarchy-shell")
        .args(["aresta.animations", method, hold])
        .stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::null())
        .status();
}

fn covered(layers: &str) -> bool {
    let text = format!("\n{layers}");
    let mut monitors = text.split("\nMonitor ").skip(1).peekable();
    monitors.peek().is_some()
        && monitors.all(|block| {
            block
                .lines()
                .any(|layer| layer.contains(", a: 1, namespace: aresta-transition,"))
        })
}

fn freeze_reload() {
    if freeze("freeze") {
        wait_covered();
    }
}

fn freeze_theme() -> Option<String> {
    if !freeze("freeze-theme") {
        return None;
    }
    let hold = format!(
        "{}-{}",
        std::process::id(),
        HOLDS.fetch_add(1, std::sync::atomic::Ordering::SeqCst)
    );
    wait_covered();
    Some(hold)
}

pub fn hold_theme(settings: &Settings) -> Option<String> {
    let smooth = matches!(settings.get("transitions_enabled"), Some(Value::Flag(true)))
        && enabled_plugins()
            .is_ok_and(|plugins| plugins.iter().any(|id| id.ends_with(".animations")));
    let hold = smooth.then(freeze_theme).flatten()?;
    animations("own", &hold);
    Some(hold)
}

pub fn thaw_theme(hold: &str) {
    animations("thaw", hold);
}

fn wait_covered() {
    let limit = Instant::now() + FREEZE_LIMIT;
    while Instant::now() < limit {
        let layers = Command::new("hyprctl")
            .arg("layers")
            .stdin(Stdio::null())
            .stderr(Stdio::null())
            .output();
        if layers.is_ok_and(|output| covered(&String::from_utf8_lossy(&output.stdout))) {
            std::thread::sleep(FREEZE_PAINT);
            return;
        }
        std::thread::sleep(Duration::from_millis(4));
    }
}

impl cxx_qt::Initialize for qobject::Backend {
    fn initialize(mut self: Pin<&mut Self>) {
        self.as_mut().rust_mut().themes_stamp = theme::stamp();
        self.as_mut().refresh_themes();
        self.as_mut().refresh_theme();
        self.as_mut().refresh_wallpaper();
        self.as_mut().refresh_auto();
        self.as_mut().refresh_plugins();
        self.as_mut().refresh_check();
    }
}

impl qobject::Backend {
    fn report(mut self: Pin<&mut Self>, result: Result<(), String>) {
        let message = result.err().unwrap_or_default();
        self.as_mut().set_error(QString::from(&message));
    }

    fn refresh_theme(mut self: Pin<&mut Self>) {
        let directory = theme::current_directory();
        let stamp = modified(&directory.join("colors.toml"));
        let name = QString::from(&theme::current_name());
        if *self.theme_name() != name {
            self.as_mut().set_theme_name(name);
        }
        if stamp == self.colors_stamp {
            return;
        }
        self.as_mut().rust_mut().colors_stamp = stamp;
        self.as_mut()
            .set_appearance_dark(theme::is_dark(&directory).unwrap_or(true));
        if let Some(colors) = theme::read_colors(&directory) {
            self.as_mut()
                .set_background(QString::from(&colors.background));
            self.as_mut()
                .set_foreground(QString::from(&colors.foreground));
            self.as_mut().set_accent(QString::from(&colors.accent));
        }
    }

    fn refresh_wallpaper(mut self: Pin<&mut Self>) {
        let path = wallpaper::current()
            .map(|path| QString::from(&path.display().to_string()))
            .unwrap_or_default();
        if *self.current_wallpaper() != path {
            self.as_mut().set_current_wallpaper(path);
        }
    }

    fn refresh_auto(mut self: Pin<&mut Self>) {
        let stamp = modified(&auto::status_path());
        if stamp == self.auto_stamp {
            return;
        }
        self.as_mut().rust_mut().auto_stamp = stamp;
        let text = fs::read_to_string(auto::status_path()).unwrap_or_default();
        let field = |name: &str| {
            text.lines()
                .find_map(|line| line.strip_prefix(name)?.strip_prefix('='))
                .unwrap_or_default()
                .to_string()
        };
        let next = field("next").parse::<f64>().unwrap_or_default() * 1000.0;
        self.as_mut().set_auto_next(next);
        self.as_mut()
            .set_auto_next_dark(field("next_dark") == "true");
        self.as_mut().set_auto_solar(field("schedule") != "custom");
        self.as_mut().set_auto_error(QString::from(&field("error")));
    }

    fn refresh_plugins(mut self: Pin<&mut Self>) {
        match enabled_plugins() {
            Ok(plugins) => self.as_mut().rust_mut().plugins = plugins,
            Err(message) => self.as_mut().report(Err(message)),
        }
    }

    fn slug_of(&self, key: &str) -> String {
        match self.settings.get(key) {
            Some(Value::Text(slug)) => slug.clone(),
            _ => String::new(),
        }
    }

    fn apply_theme(self: Pin<&mut Self>, slug: &str, mode: Option<bool>) {
        let keep = matches!(self.settings.get("wallpaper_keep"), Some(Value::Flag(true)));
        let slug = slug.to_string();
        let modes = self.modes.clone();
        let newest = theme::newest(&self.theme_requests);
        let hold = self.smooth().then(freeze_theme).flatten();
        let thread = self.qt_thread();
        std::thread::spawn(move || {
            if let Some(hold) = &hold {
                animations("own", hold);
            }
            let mut command = theme::set_command(&slug);
            command.stdout(Stdio::null()).stderr(Stdio::null());
            let result = theme::switch(&slug, command, |current| {
                if !newest() || mode == Some(dark_in(&modes, current)) {
                    return false;
                }
                wallpaper::prepare(&slug, keep);
                true
            });
            if let Some(hold) = hold {
                animations("thaw", &hold);
            }
            let _ = thread.queue(move |backend| backend.report(result));
        });
    }

    fn run_auto(mut self: Pin<&mut Self>) {
        let result = std::env::current_exe()
            .map_err(|error| error.to_string())
            .and_then(|exe| {
                let mut command = Command::new(exe);
                command.args(["--auto", "--force"]);
                run_detached(command, "aresta-settings --auto")
            });
        self.as_mut().report(result);
    }

    fn bump(mut self: Pin<&mut Self>) {
        let next = self.revision().wrapping_add(1);
        self.as_mut().set_revision(next);
    }

    fn folders(&self) -> Vec<String> {
        match self.settings.get("wallpaper_folders") {
            Some(Value::List(folders)) => folders.clone(),
            _ => Vec::new(),
        }
    }

    fn bump_wallpapers(mut self: Pin<&mut Self>) {
        let next = self.wallpapers().wrapping_add(1);
        self.as_mut().set_wallpapers(next);
    }

    fn smooth(&self) -> bool {
        matches!(
            self.settings.get("transitions_enabled"),
            Some(Value::Flag(true))
        ) && self.plugins.iter().any(|id| id.ends_with(".animations"))
    }

    fn store(mut self: Pin<&mut Self>, key: &QString, value: Value) {
        let folders = self.folders();
        let live = matches!(value, Value::Number(_));
        let key = key.to_string();
        let Some(hyprland) = self.as_mut().rust_mut().settings.set(&key, value) else {
            return;
        };
        let mut saved = self
            .settings
            .save()
            .map_err(|error| format!("Could not save {}: {error}", Settings::path().display()));
        if saved.is_ok() {
            let stamp = modified(&Settings::path());
            self.as_mut().rust_mut().settings_stamp = stamp;
            if hyprland && (key.starts_with("quake_") || key.starts_with("shortcut_quake_")) {
                saved = spawn(
                    "hyprctl",
                    &[
                        "eval",
                        r#"local q = package.loaded["aresta.quake"]; if q and q.refresh then q.refresh() else hl.reload_config() end"#,
                    ],
                );
            } else if hyprland {
                self.as_mut().rust_mut().reload_at = Some(Instant::now() + RELOAD_DELAY);
                if !live && self.smooth() {
                    freeze_reload();
                }
            }
        }
        self.as_mut().report(saved);
        if self.folders() != folders {
            self.as_mut().bump_wallpapers();
        }
        self.bump();
    }

    fn reload_themes(mut self: Pin<&mut Self>) -> bool {
        let Some(modes) = theme::with_mode() else {
            return false;
        };
        if modes == self.modes {
            return false;
        }
        let themes: QStringList = modes.iter().map(|(name, _)| QString::from(name)).collect();
        self.as_mut().rust_mut().modes = modes;
        self.as_mut().set_themes(themes);
        true
    }

    pub fn refresh_themes(mut self: Pin<&mut Self>) {
        if self.as_mut().reload_themes() {
            self.bump();
        }
    }

    pub fn tick(mut self: Pin<&mut Self>) {
        let stamp = theme::stamp();
        if stamp != self.themes_stamp {
            self.as_mut().rust_mut().themes_stamp = stamp;
            self.as_mut().rust_mut().themes_at = Some(Instant::now() + THEMES_DELAY);
        }
        if self.themes_at.is_some_and(|at| Instant::now() >= at) {
            self.as_mut().rust_mut().themes_at = None;
            self.as_mut().reload_themes();
            self.as_mut().bump();
        }

        self.as_mut().refresh_theme();
        self.as_mut().refresh_wallpaper();
        self.as_mut().refresh_auto();

        let stamp = modified(&Settings::path());
        if stamp != self.settings_stamp {
            self.as_mut().rust_mut().settings_stamp = stamp;
            let folders = self.folders();
            self.as_mut().rust_mut().settings.reload();
            if self.folders() != folders {
                self.as_mut().bump_wallpapers();
            }
            self.as_mut().bump();
            self.as_mut().refresh_check();
        }

        if self.reload_at.is_some_and(|at| Instant::now() >= at) {
            self.as_mut().rust_mut().reload_at = None;
            let thread = self.qt_thread();
            std::thread::spawn(move || {
                let result = Command::new("hyprctl")
                    .arg("reload")
                    .stdin(Stdio::null())
                    .stdout(Stdio::null())
                    .stderr(Stdio::null())
                    .status()
                    .map(|_| ())
                    .map_err(|error| format!("hyprctl: {error}"));
                let _ = thread.queue(move |mut backend| {
                    if result.is_err() {
                        backend.as_mut().report(result);
                    }
                    backend.refresh_check();
                });
            });
        }
    }

    pub fn number(&self, key: &QString) -> f64 {
        match self.settings.get(&key.to_string()) {
            Some(Value::Number(number)) => *number,
            _ => 0.0,
        }
    }

    pub fn flag(&self, key: &QString) -> bool {
        matches!(self.settings.get(&key.to_string()), Some(Value::Flag(true)))
    }

    pub fn text(&self, key: &QString) -> QString {
        match self.settings.get(&key.to_string()) {
            Some(Value::Text(text)) => QString::from(text),
            _ => QString::default(),
        }
    }

    pub fn reserved_height(&self, name: &QString) -> i32 {
        let name = name.to_string();
        Command::new("hyprctl")
            .args(["-j", "monitors"])
            .stderr(Stdio::null())
            .output()
            .ok()
            .and_then(|output| {
                serde_json::from_slice::<Vec<serde_json::Value>>(&output.stdout).ok()
            })
            .and_then(|monitors| monitors.into_iter().find(|m| m["name"] == name))
            .and_then(|m| Some(m["reserved"][1].as_i64()? + m["reserved"][3].as_i64()?))
            .unwrap_or_default() as i32
    }

    pub fn preview_quake(self: Pin<&mut Self>) {
        self.report(spawn("omarchy-shell", &["aresta.quake", "preview"]));
    }

    pub fn app_label(&self, value: &QString) -> QString {
        QString::from(&apps::describe(&value.to_string()).label)
    }

    pub fn app_detail(&self, value: &QString) -> QString {
        QString::from(&apps::describe(&value.to_string()).detail)
    }

    pub fn app_missing(&self, value: &QString) -> bool {
        apps::describe(&value.to_string()).missing
    }

    pub fn desktop_apps(&self) -> QString {
        let home = theme::home();
        let rows: Vec<serde_json::Value> = apps::installed()
            .into_iter()
            .map(|app| {
                let short = check::short_path(&app.path, &home);
                json!({
                    "name": app.name,
                    "id": app.id,
                    "path": app.path.display().to_string(),
                    "shortPath": short,
                })
            })
            .collect();
        QString::from(&serde_json::Value::Array(rows).to_string())
    }

    pub fn set_number(self: Pin<&mut Self>, key: &QString, value: f64) {
        let rounded = (value * 10.0).round() / 10.0;
        self.store(key, Value::Number(rounded));
    }

    pub fn set_flag(self: Pin<&mut Self>, key: &QString, value: bool) {
        self.store(key, Value::Flag(value));
    }

    pub fn set_text(mut self: Pin<&mut Self>, key: &QString, value: &QString) {
        let name = key.to_string();
        let text = value.to_string();
        if name == "quake_app"
            && let Err(message) = apps::valid_spec(&text)
        {
            self.as_mut().report(Err(message));
            return;
        }
        self.as_mut().store(key, Value::Text(text));
        if name.starts_with("appearance_auto_") && self.error().is_empty() {
            self.run_auto();
        }
    }

    pub fn clear_list(self: Pin<&mut Self>, key: &QString) {
        self.store(key, Value::List(Vec::new()));
    }

    pub fn shortcut_labels(&self, key: &QString) -> QStringList {
        match self.settings.get(&key.to_string()) {
            Some(Value::Text(binding)) => keys::labels(binding).iter().map(QString::from).collect(),
            _ => QStringList::default(),
        }
    }

    pub fn start_recording(mut self: Pin<&mut Self>, key: &QString) {
        let result = hyprctl_dispatch(&format!("hl.dsp.submap(\"{RECORD_SUBMAP}\")"));
        self.as_mut().report(result);
        self.set_recording(key.clone());
    }

    pub fn stop_recording(mut self: Pin<&mut Self>) {
        if self.recording().is_empty() {
            return;
        }
        let result = hyprctl_dispatch("hl.dsp.submap(\"reset\")");
        self.as_mut().report(result);
        self.set_recording(QString::default());
    }

    pub fn record(mut self: Pin<&mut Self>, modifiers: u32, keycode: i32) -> bool {
        let key = self.recording().clone();
        if key.is_empty() {
            return false;
        }
        let Some(binding) = keys::binding(modifiers, keycode) else {
            return false;
        };
        if self.settings.shortcut_in_use(&binding, &key.to_string()) {
            let labels = keys::labels(&binding).join("+");
            self.as_mut()
                .set_error(QString::from(&format!("{labels} is already in use")));
            return false;
        }
        self.as_mut().stop_recording();
        self.store(&key, Value::Text(binding));
        true
    }

    pub fn clear_shortcut(mut self: Pin<&mut Self>) {
        let key = self.recording().clone();
        if key.is_empty() {
            return;
        }
        self.as_mut().stop_recording();
        self.store(&key, Value::Text(String::new()));
    }

    pub fn theme_slug(&self, name: &QString) -> QString {
        QString::from(&theme::slug(&name.to_string()))
    }

    pub fn theme_title(&self, slug: &QString) -> QString {
        let slug = slug.to_string();
        self.modes
            .iter()
            .find(|(name, _)| theme::slug(name) == slug)
            .map(|(name, _)| QString::from(name))
            .unwrap_or_else(|| QString::from(&slug))
    }

    pub fn theme_names(&self, dark: bool) -> QStringList {
        let default = if dark { "aresta-dark" } else { "aresta-light" };
        let mut names: Vec<&String> = self
            .modes
            .iter()
            .filter(|(_, mode)| *mode == dark)
            .map(|(name, _)| name)
            .collect();
        names.sort_by_key(|name| theme::slug(name) != default);
        names.into_iter().map(QString::from).collect()
    }

    pub fn theme_dark(&self, name: &QString) -> bool {
        dark_in(&self.modes, &name.to_string())
    }

    pub fn theme_colors(&self, name: &QString) -> QStringList {
        theme::directory(&name.to_string())
            .and_then(|directory| theme::read_colors(&directory))
            .map(|colors| {
                [colors.background, colors.foreground, colors.accent]
                    .iter()
                    .map(QString::from)
                    .collect()
            })
            .unwrap_or_default()
    }

    pub fn theme_palette(&self, name: &QString) -> QStringList {
        theme::directory(&name.to_string())
            .map(|directory| {
                theme::palette(&directory)
                    .iter()
                    .map(|(key, value)| QString::from(&format!("{key}|{value}")))
                    .collect()
            })
            .unwrap_or_default()
    }

    pub fn theme_luminance(&self, name: &QString) -> f64 {
        theme::directory(&name.to_string())
            .and_then(|directory| theme::read_colors(&directory))
            .and_then(|colors| theme::luminance(&colors.background))
            .unwrap_or_default()
    }

    pub fn theme_file(&self, name: &QString) -> QString {
        theme::directory(&name.to_string())
            .map(|directory| {
                let path = directory.join("colors.toml").display().to_string();
                self.short_path(&QString::from(&path))
            })
            .unwrap_or_default()
    }

    pub fn set_appearance(mut self: Pin<&mut Self>, mode: &QString) {
        let was_auto = matches!(
            self.settings.get("appearance_auto"),
            Some(Value::Flag(true))
        );
        let choice = theme::appearance(
            &mode.to_string(),
            was_auto,
            &self.slug_of("light_theme"),
            &self.slug_of("dark_theme"),
        );
        if choice.auto != was_auto {
            self.as_mut()
                .store(&QString::from("appearance_auto"), Value::Flag(choice.auto));
        }
        if choice.start_auto {
            self.run_auto();
        } else if let Some((slug, dark)) = choice.theme {
            self.apply_theme(&slug, Some(dark));
        }
    }

    pub fn pick_theme(mut self: Pin<&mut Self>, dark: bool, name: &QString) {
        let slug = theme::slug(&name.to_string());
        let key = if dark { "dark_theme" } else { "light_theme" };
        self.as_mut()
            .store(&QString::from(key), Value::Text(slug.clone()));
        let current = self.theme_name().clone();
        if self.theme_dark(&current) == dark && current.to_string() != slug {
            self.apply_theme(&slug, None);
        }
    }

    pub fn wallpaper_sources(&self) -> QStringList {
        let folders = match self.settings.get("wallpaper_folders") {
            Some(Value::List(folders)) => folders.clone(),
            _ => Vec::new(),
        };
        let title = self.theme_title(&QString::from(&theme::current_name()));
        wallpaper::sources(&title.to_string(), &folders)
            .iter()
            .map(|source| {
                QString::from(&format!(
                    "{}\t{}\t{}",
                    source.title,
                    source.detail,
                    source.path.display()
                ))
            })
            .collect()
    }

    pub fn wallpaper_images(&self, path: &QString) -> QStringList {
        wallpaper::images(Path::new(&path.to_string()))
            .iter()
            .map(|image| QString::from(&image.display().to_string()))
            .collect()
    }

    pub fn reduce_motion(&self) -> bool {
        Command::new("hyprctl")
            .args(["-j", "getoption", "animations:enabled"])
            .stdin(Stdio::null())
            .stderr(Stdio::null())
            .output()
            .ok()
            .and_then(|output| String::from_utf8(output.stdout).ok())
            .and_then(|raw| check::parse_getoption(check::ValueKind::Bool, &raw))
            == Some(check::OptionValue::Bool(false))
    }

    pub fn thumbnail(&self, path: &QString, size: i32) -> QString {
        let path = PathBuf::from(path.to_string());
        let size = size.max(1) as u32;
        match thumbnail::cached(&path, size) {
            Ok(url) => QString::from(&url),
            Err(None) => QString::default(),
            Err(Some(mtime)) => {
                let thread = self.qt_thread();
                self.thumbnail_queue.request(&path, size, mtime, move || {
                    let _ = thread.queue(|mut backend| {
                        let next = backend.thumbnails().wrapping_add(1);
                        backend.as_mut().set_thumbnails(next);
                    });
                });
                QString::default()
            }
        }
    }

    pub fn set_wallpaper(mut self: Pin<&mut Self>, path: &QString) {
        let path = wallpaper::staged(Path::new(&path.to_string()));
        let Some(hold) = self.smooth().then(freeze_theme).flatten() else {
            let result = spawn("omarchy-theme-bg-set", &[&path.display().to_string()]);
            self.as_mut().report(result);
            return;
        };
        let thread = self.qt_thread();
        std::thread::spawn(move || {
            animations("own", &hold);
            let result = Command::new("omarchy-theme-bg-set")
                .arg(&path)
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .status()
                .map(|_| ())
                .map_err(|error| format!("omarchy-theme-bg-set: {error}"));
            animations("thaw", &hold);
            let _ = thread.queue(move |backend| backend.report(result));
        });
    }

    pub fn add_photo(mut self: Pin<&mut Self>, path: &QString) {
        let result = wallpaper::add_photo(Path::new(&path.to_string()))
            .map(|_| ())
            .map_err(|error| format!("Could not add the photo: {error}"));
        self.as_mut().report(result);
        self.bump_wallpapers();
    }

    pub fn add_folder(self: Pin<&mut Self>, path: &QString) {
        let path = path.to_string();
        let mut folders = match self.settings.get("wallpaper_folders") {
            Some(Value::List(folders)) => folders.clone(),
            _ => Vec::new(),
        };
        if path.is_empty() || folders.contains(&path) {
            return;
        }
        folders.push(path);
        self.store(&QString::from("wallpaper_folders"), Value::List(folders));
    }

    pub fn short_path(&self, path: &QString) -> QString {
        let path = PathBuf::from(path.to_string());
        let shown = path
            .strip_prefix(theme::home())
            .map(|rest| format!("~/{}", rest.display()))
            .unwrap_or_else(|_| path.display().to_string());
        QString::from(&shown)
    }

    pub fn has_battery(&self) -> bool {
        let Ok(supplies) = fs::read_dir("/sys/class/power_supply") else {
            return false;
        };
        supplies.flatten().any(|supply| {
            let read =
                |name: &str| fs::read_to_string(supply.path().join(name)).unwrap_or_default();
            read("type").trim() == "Battery" && read("scope").trim() != "Device"
        })
    }

    pub fn user_name(&self) -> QString {
        let name = std::env::var("USER")
            .ok()
            .map(|value| value.trim().to_string())
            .filter(|value| !value.is_empty())
            .unwrap_or_else(|| "user".to_string());
        QString::from(&name)
    }

    pub fn refresh_authorization(self: Pin<&mut Self>) {
        self.authorization_action(None);
    }

    pub fn switch_authorization(self: Pin<&mut Self>, enable: bool) {
        self.authorization_action(Some(enable));
    }

    fn authorization_action(mut self: Pin<&mut Self>, change: Option<bool>) {
        if *self.authorization_busy() {
            return;
        }
        let switching = change.is_some();
        if switching {
            self.as_mut().set_authorization_busy(true);
        }
        let newest = theme::newest(&self.authorization_requests);
        let thread = self.qt_thread();
        std::thread::spawn(move || {
            let home = theme::home();
            let result = match change {
                Some(enable) => {
                    authorization::switch(&home, &plugin_list().unwrap_or_default(), enable)
                }
                None => Ok(()),
            };
            let status = authorization::state(&home, &plugin_list().unwrap_or_default()).0;
            let _ = thread.queue(move |mut backend| {
                if !newest() || (!switching && *backend.authorization_busy()) {
                    return;
                }
                backend
                    .as_mut()
                    .set_authorization_state(QString::from(status));
                if switching {
                    backend.as_mut().set_authorization_busy(false);
                    backend.report(result);
                }
            });
        });
    }

    pub fn plugin_installed(&self, id: &QString) -> bool {
        theme::home()
            .join(".config/omarchy/plugins")
            .join(id.to_string())
            .join("manifest.json")
            .is_file()
    }

    pub fn plugin_enabled(&self, id: &QString) -> bool {
        self.plugins.contains(&id.to_string())
    }

    pub fn set_plugin_enabled(
        mut self: Pin<&mut Self>,
        id: &QString,
        value: bool,
        fallback: &QString,
    ) {
        let (program, target) = match (value, fallback.is_empty()) {
            (true, _) => ("omarchy-plugin-enable", id.to_string()),
            (false, true) => ("omarchy-plugin-disable", id.to_string()),
            (false, false) => ("omarchy-plugin-enable", fallback.to_string()),
        };
        let result = Command::new(program)
            .arg(&target)
            .stdin(Stdio::null())
            .stdout(Stdio::null())
            .output()
            .map_err(|error| format!("{program}: {error}"))
            .and_then(|output| match output.status.success() {
                true => Ok(()),
                false => Err(String::from_utf8_lossy(&output.stderr).trim().to_string()),
            });
        if result.is_ok() && id.to_string() == transfer::BAR_PLUGIN {
            self.as_mut().rust_mut().reload_at = Some(Instant::now() + RELOAD_DELAY);
        }
        self.as_mut().report(result);
        self.as_mut().refresh_plugins();
        self.bump();
    }

    fn plugin_off(&self, page: &Page) -> Option<QString> {
        let id = QString::from(page.plugin?);
        (self.plugin_installed(&id) && !self.plugin_enabled(&id)).then_some(id)
    }

    fn wallpaper_off(&self, page: &Page) -> Option<PathBuf> {
        if page.id != "wallpaper" {
            return None;
        }
        wallpaper::default().filter(|path| wallpaper::current().as_ref() != Some(path))
    }

    fn theme_off(&self, page: &Page) -> Option<(bool, String)> {
        if page.id != "appearance" {
            return None;
        }
        let current = self.theme_name().clone();
        let dark = self.theme_dark(&current);
        let key = if dark { "dark_theme" } else { "light_theme" };
        match Settings::default(key) {
            Some(Value::Text(slug)) if slug != current.to_string() => Some((dark, slug)),
            _ => None,
        }
    }

    pub fn page_default(&self, page: &QString) -> bool {
        let Some(page) = settings::page(&page.to_string()) else {
            return true;
        };
        self.settings.restores(page).is_empty()
            && self.plugin_off(page).is_none()
            && self.wallpaper_off(page).is_none()
            && self.theme_off(page).is_none()
    }

    pub fn restore_defaults(mut self: Pin<&mut Self>, page: &QString) {
        let Some(page) = settings::page(&page.to_string()) else {
            return;
        };
        self.as_mut().stop_recording();
        let (changes, held) = self.settings.restorable(page);
        let theme = self.theme_off(page).filter(|(dark, _)| {
            let key = if *dark { "dark_theme" } else { "light_theme" };
            !changes.iter().any(|(change, _)| *change == key)
        });
        for (key, value) in changes {
            let name = QString::from(key);
            match value {
                Value::Number(number) => self.as_mut().set_number(&name, number),
                Value::Flag(flag) => self.as_mut().set_flag(&name, flag),
                Value::Text(slug) if key == "light_theme" || key == "dark_theme" => {
                    self.as_mut()
                        .pick_theme(key == "dark_theme", &QString::from(&slug));
                }
                Value::Text(text) => self.as_mut().set_text(&name, &QString::from(&text)),
                Value::List(_) => self.as_mut().clear_list(&name),
            }
        }
        if let Some((dark, slug)) = theme {
            self.as_mut().pick_theme(dark, &QString::from(&slug));
        }
        if let Some(id) = self.plugin_off(page) {
            self.as_mut()
                .set_plugin_enabled(&id, true, &QString::default());
        }
        if let Some(path) = self.wallpaper_off(page) {
            self.as_mut()
                .set_wallpaper(&QString::from(&path.display().to_string()));
        }
        if let Some(binding) = held.first() {
            let labels = keys::labels(binding).join("+");
            self.set_error(QString::from(&format!("{labels} is already in use")));
        }
    }

    fn bump_check(mut self: Pin<&mut Self>) {
        let next = self.check_revision().wrapping_add(1);
        self.as_mut().set_check_revision(next);
    }

    fn apply_scan(mut self: Pin<&mut Self>, result: ScanResult, force_bump: bool) {
        let now = Local::now();
        let time_label = QString::from(&now.format("%H:%M").to_string());
        let stamp = now.format("%Y-%m-%d %H:%M").to_string();
        let count = result.issue_count() as i32;
        let changed = self.scan != result || *self.issue_count() != count;
        self.as_mut().rust_mut().checked_stamp = stamp;
        if *self.checked_at() != time_label {
            self.as_mut().set_checked_at(time_label);
        }
        if changed {
            self.as_mut().rust_mut().scan = result;
            self.as_mut().set_issue_count(count);
        }
        if changed || force_bump {
            self.bump_check();
        }
    }

    fn start_scan(mut self: Pin<&mut Self>, show_spinner: bool, force_bump: bool) {
        let needs_reload = self.as_mut().rust_mut().reload_at.take().is_some();
        let settings = self.settings.clone();
        let newest = theme::newest(&self.check_requests);
        let thread = self.qt_thread();
        if show_spinner {
            self.as_mut().set_checking(true);
        }
        std::thread::spawn(move || {
            let started = Instant::now();
            if needs_reload {
                let _ = Command::new("hyprctl")
                    .arg("reload")
                    .stdin(Stdio::null())
                    .stdout(Stdio::null())
                    .stderr(Stdio::null())
                    .status();
            }
            let result = check::scan(&settings);
            if show_spinner && let Some(remaining) = CHECK_SPIN_MIN.checked_sub(started.elapsed()) {
                std::thread::sleep(remaining);
            }
            let _ = thread.queue(move |mut backend| {
                if !newest() {
                    return;
                }
                if *backend.checking() {
                    backend.as_mut().set_checking(false);
                }
                backend.apply_scan(result, force_bump);
            });
        });
    }

    fn refresh_check_sync(mut self: Pin<&mut Self>) {
        if self.as_mut().rust_mut().reload_at.take().is_some() {
            let _ = Command::new("hyprctl")
                .arg("reload")
                .stdin(Stdio::null())
                .stdout(Stdio::null())
                .stderr(Stdio::null())
                .status();
        }
        let _ = theme::newest(&self.check_requests);
        if *self.checking() {
            self.as_mut().set_checking(false);
        }
        let result = check::scan(&self.settings);
        self.apply_scan(result, true);
    }

    pub fn refresh_check(self: Pin<&mut Self>) {
        self.start_scan(false, false);
    }

    pub fn check_again(self: Pin<&mut Self>) {
        self.start_scan(true, true);
    }

    pub fn page_warning(&self, page: &QString) -> QString {
        QString::from(&self.scan.page_warning(&page.to_string()))
    }

    pub fn doctor_issues(&self) -> QString {
        QString::from(&self.scan.issues_json())
    }

    pub fn passed_checks(&self) -> QString {
        QString::from(&self.scan.passed_json())
    }

    pub fn doctor_report(&self) -> QString {
        let checked_at = if self.checked_stamp.is_empty() {
            Local::now().format("%Y-%m-%d %H:%M").to_string()
        } else {
            self.checked_stamp.clone()
        };
        let hypr_version = check::hyprland_version();
        let report = self.scan.report(
            env!("CARGO_PKG_VERSION"),
            &hypr_version,
            &checked_at,
            &theme::home(),
        );
        QString::from(&report)
    }

    pub fn reverted_toggles(&self) -> QString {
        let home = theme::home();
        let rows: Vec<serde_json::Value> = self
            .reverted
            .iter()
            .map(|entry| {
                json!({
                    "toggle": entry.toggle,
                    "label": toggles::label(entry.toggle),
                    "backupPath": check::short_path(&entry.backup_path, &home),
                })
            })
            .collect();
        QString::from(&serde_json::Value::Array(rows).to_string())
    }

    pub fn revert_toggle(mut self: Pin<&mut Self>, name: &QString) {
        let toggle = name.to_string();
        match toggles::revert_toggle(&toggle) {
            Ok(entries) => {
                let reverted = &mut self.as_mut().rust_mut().reverted;
                for entry in entries {
                    reverted.retain(|existing| existing.toggle != entry.toggle);
                    reverted.push(entry);
                }
                self.as_mut().report(Ok(()));
            }
            Err(message) => {
                self.as_mut().report(Err(message));
            }
        }
        self.as_mut().refresh_check_sync();
    }

    pub fn undo_revert(mut self: Pin<&mut Self>, name: &QString) {
        let toggle = name.to_string();
        let backup = self
            .reverted
            .iter()
            .find(|entry| entry.toggle == toggle)
            .map(|entry| entry.backup_path.clone());
        let Some(backup_path) = backup else {
            return;
        };
        match toggles::undo_toggle(&toggle, &backup_path) {
            Ok(()) => {
                self.as_mut()
                    .rust_mut()
                    .reverted
                    .retain(|entry| entry.toggle != toggle);
                self.as_mut().report(Ok(()));
            }
            Err(message) => {
                self.as_mut().report(Err(message));
            }
        }
        self.as_mut().refresh_check_sync();
    }

    fn plugin_states(&self) -> Vec<(&'static str, bool)> {
        transfer::PLUGINS
            .into_iter()
            .filter(|id| self.plugin_installed(&QString::from(*id)))
            .map(|id| (id, self.plugins.iter().any(|enabled| enabled == id)))
            .collect()
    }

    pub fn export_settings(mut self: Pin<&mut Self>, path: &QString) -> QString {
        self.as_mut().refresh_plugins();
        let path = PathBuf::from(path.to_string());
        let shown = self.short_path(&QString::from(&path.display().to_string()));
        let result = transfer::export(&path, &self.settings, &self.plugin_states());
        let reply = match result {
            Ok(()) => json!({ "ok": true, "message": format!("Exported to {shown}") }),
            Err(message) => json!({ "ok": false, "message": message }),
        };
        QString::from(&reply.to_string())
    }

    pub fn import_settings(mut self: Pin<&mut Self>, path: &QString) -> QString {
        let path = PathBuf::from(path.to_string());
        let backup = match transfer::read(&path) {
            Ok(backup) => backup,
            Err(errors) => {
                let reply = json!({
                    "ok": false,
                    "message": format!("{} was not imported", self.short_path(&QString::from(&path.display().to_string()))),
                    "details": transfer::summary(&errors),
                });
                return QString::from(&reply.to_string());
            }
        };
        self.as_mut().stop_recording();
        self.as_mut().refresh_plugins();
        let current = self.plugin_states();
        let stamp = Local::now().format("%Y%m%d-%H%M%S").to_string();
        let backups = settings::config_home().join("aresta/backups");
        let imported =
            match transfer::import(&backup, &Settings::path(), &backups, &current, &stamp) {
                Ok(imported) => imported,
                Err(message) => {
                    let reply = json!({ "ok": false, "message": message, "details": "" });
                    return QString::from(&reply.to_string());
                }
            };
        let changes = transfer::plugin_changes(&backup.plugins, &current);
        let failures = transfer::apply_plugins(&changes, None);
        self.as_mut().refresh_plugins();
        let folders = self.folders();
        self.as_mut().rust_mut().settings.reload();
        self.as_mut().rust_mut().settings_stamp = modified(&Settings::path());
        self.as_mut().rust_mut().reload_at = Some(Instant::now() + RELOAD_DELAY);
        if self.folders() != folders {
            self.as_mut().bump_wallpapers();
        }
        self.as_mut().report(match failures.is_empty() {
            true => Ok(()),
            false => Err(failures.join("\n")),
        });
        if matches!(
            self.settings.get("appearance_auto"),
            Some(Value::Flag(true))
        ) {
            self.as_mut().run_auto();
        } else {
            let current = self.theme_name().clone();
            let key = if self.theme_dark(&current) {
                "dark_theme"
            } else {
                "light_theme"
            };
            let slug = self.slug_of(key);
            if !slug.is_empty() && slug != current.to_string() {
                self.as_mut().apply_theme(&slug, None);
            }
        }
        self.as_mut().bump();
        self.as_mut().refresh_check();
        let backup_path = self.short_path(&QString::from(&imported.backup.display().to_string()));
        let mut details = vec![format!("Previous settings saved to {backup_path}")];
        details.extend(
            imported
                .missing_folders
                .iter()
                .map(|folder| format!("Wallpaper folder not found: {folder}")),
        );
        if let Some(app) = &imported.skipped_quake_app {
            details.push(format!(
                "Quake default app kept unchanged (re-select in Quake Console): {app}"
            ));
        }
        details.extend(
            failures
                .iter()
                .map(|failure| format!("Plugin did not change: {failure}")),
        );
        let restored = match changes.len() - failures.len() {
            0 => "Settings restored".to_string(),
            1 => "Settings and 1 plugin restored".to_string(),
            count => format!("Settings and {count} plugins restored"),
        };
        let reply = json!({
            "ok": true,
            "message": restored,
            "backup": backup_path.to_string(),
            "details": details.join("\n"),
        });
        QString::from(&reply.to_string())
    }

    pub fn row_disabled(&self, key: &QString) -> bool {
        let key = key.to_string();
        self.scan.row_disabled(&key) || (key == "quake_duration" && self.reduce_motion())
    }

    pub fn effective_flag(&self, key: &QString) -> bool {
        let key = key.to_string();
        if let Some(value) = self.scan.effective_flag(&key) {
            return value;
        }
        matches!(self.settings.get(&key), Some(Value::Flag(true)))
    }

    pub fn effective_number(&self, key: &QString) -> f64 {
        let key = key.to_string();
        if let Some(value) = self.scan.effective_number(&key, &self.settings) {
            return value;
        }
        match self.settings.get(&key) {
            Some(Value::Number(number)) => *number,
            _ => 0.0,
        }
    }

    pub fn effective_text(&self, key: &QString) -> QString {
        let key = key.to_string();
        if let Some(value) = self.scan.effective_text(&key) {
            return QString::from(&value);
        }
        match self.settings.get(&key) {
            Some(Value::Text(text)) => QString::from(text),
            _ => QString::default(),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::covered;

    fn monitor(name: &str, layers: &[&str]) -> String {
        let overlay: String = layers
            .iter()
            .map(|layer| format!("\t\tLayer 55df: xywh: 0 0 10 10, a: {layer}, pid: 1\n"))
            .collect();
        format!("Monitor {name}:\n\tLayer level 2 (top):\n\tLayer level 3 (overlay):\n{overlay}\n")
    }

    #[test]
    fn every_monitor_needs_its_own_picture() {
        let shown = "1, namespace: aresta-transition";
        let one = monitor("DP-1", &[shown]);
        let two = monitor("DP-1", &[shown, shown]);
        let bare = monitor("DP-2", &["1, namespace: aresta-bar"]);
        let unmapped = monitor("DP-2", &["0, namespace: aresta-transition"]);
        assert!(covered(&one));
        assert!(covered(&format!("{one}{one}")));
        assert!(!covered(&format!("{two}{bare}")));
        assert!(!covered(&format!("{bare}{one}")));
        assert!(!covered(&format!("{one}{unmapped}")));
        assert!(!covered(""));
    }
}
