import { Canvas, computed, effect, Image, keymap, mount, cleanup, Scroll, setColorScheme, setFontScale, signal, Text, untracked, View, type InputRef, type JSX, type ScrollRef, type ViewRef } from "nsh";
import { Button as BaseButton, Input as BaseInput } from "nsh/base";
import { Application, currentWindow, windowState } from "nsh/desktop";
import {
  AppShell,
  applyKisoTheme,
  createOmarchyThemeOverrides,
  Icon,
  isLinuxRuntime,
  isPhoneViewport,
  KISO_APPEARANCE_PRESETS,
  setKisoAppearance,
  type NavItem,
} from "kiso-nsh";
import { autoHint, autoStatusHint, canonicalChord, clampQuakeCenter, DEFAULTS, FIXTURE_NOW, formatShortcutKeys, fullAnsi, themeCount, luminance, PAGES, quakeMinWidth, quakeWidth, recordShortcut, restoreDefaults, savedApp, screenSize, shortcutConflict, uiSwatches, searchHits, SECTIONS, sectionMatches, themeName, validTime, type AppSummary, type DesktopApp, type DoctorCheck, type Dependency, type Group, type OmarchyTheme, type Requires, type Row as RowSpec, type Settings, type Value } from "./data";
import { activeTheme as liveTheme, bootState, emptySnapshot, FIXTURE_SNAPSHOT, loadAppSummary, loadDesktopApps, loadHostSnapshot, themeFor, type HostSnapshot } from "./host";
import { hostActions } from "./actions";
import { AUTHORIZATION_HINTS, createAuthorizationStatus, type AuthorizationState } from "./authorization";
import { chooseMode, createBackend, type Gallery, type Message, type OmarchyRestoreUndo, type RevertedToggle } from "./backend";
import { doctorReport, effectiveValue, NO_SCAN, pageWarning, rowDisabled, scanChecks, TOGGLES, type Scan } from "./doctor";
import { alpha, badgeInk, elevatedSurface, linkColor, mix, mutedColor, palette, svg, Wallpaper, type Draw } from "./drawing";
import find from "./assets/find.svg";
import markErr from "./assets/mark-err.svg";
import markOk from "./assets/mark-ok.svg";
import markWarn from "./assets/mark-warn.svg";
import navBack from "./assets/nav-back.svg";
import navForward from "./assets/nav-forward.svg";
import manifest from "./nsh.json";
import { FIXTURE_GALLERY, PREVIEWS, ThemeStage, wallpaperImage, type PreviewProps } from "./previews";
import { pluginMissing } from "./plugins";
import { createPreviewMotion } from "./preview-motion";
import { createRefresh, sameValue } from "./refresh";
import { atDefaults, atOmarchyDefaults, dropReverted, OMARCHY_PLUGIN_OFF, persistChanges, persistUndo, restorePlan, undoPlan, type UndoPlan } from "./restore";
import { SectionIcon } from "./section-icons";
import { ActionButton, AppPicker, Card, CompactSelect, InlineSlider, InlineStepper, KeyCaps, LiveCard, Recorder, Row, Segmented, ThemePicker, Toggle } from "./ui";

const arestaPreset = KISO_APPEARANCE_PRESETS.find((p) => p.id === "aresta");
if (arestaPreset) setKisoAppearance(arestaPreset.appearance);
setKisoAppearance({ visualStyle: "aresta" });

const clock = () => (isLinuxRuntime() ? new Date() : new Date(FIXTURE_NOW));
const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

export function App() {
  const snapshot = signal<HostSnapshot>(isLinuxRuntime() ? emptySnapshot() : FIXTURE_SNAPSHOT);
  const settings = signal<Settings>(bootState(snapshot(), DEFAULTS).settings);
  const section = signal("appearance");
  const back = signal<string[]>([]);
  const forward = signal<string[]>([]);
  const query = signal("");
  const editing = signal("");
  const highlight = signal("");
  const stageWidth = signal(0);
  const rootWidth = signal(1040);
  const shortcutError = signal("");
  const notice = signal<{ key: string; text: string }>({ key: "", text: "" });
  const undo = signal<UndoPlan | null>(null);
  const now = signal(clock());
  const checkedAt = signal(clock());
  const showPassed = signal(false);
  const apps = signal<DesktopApp[]>([]);
  const galleryExpanded = signal<number[]>([]);
  const gallery = signal<Gallery>(isLinuxRuntime() ? { sources: [], current: "" } : FIXTURE_GALLERY);
  const scan = signal<Scan>(NO_SCAN);
  const motion = createPreviewMotion(settings, () => scan().still);
  const autoStatus = signal("");
  const authorization = signal<AuthorizationState>(isLinuxRuntime() ? "unknown" : "on");
  const authorizing = signal(false);
  const toast = signal("");
  const failure = signal("");
  const transfer = signal<Message | null>(null);
  const report = signal("");
  const reverted = signal<RevertedToggle[]>([]);
  const omarchyUndo = signal<OmarchyRestoreUndo | null>(null);
  const restoringOmarchy = signal(false);

  void loadHostSnapshot().then((snap) => {
    const boot = bootState(snap, DEFAULTS);
    snapshot.set({ ...snap, themes: boot.themes });
    settings.set(boot.settings);
    if (snap.problem || snap.warning) failure.set(snap.problem ?? snap.warning ?? "");
    if (snap.source === "host" && !snap.problem) void backend.then((b) => b.confirm(snap.settings));
    styleArmed = true;
    if (snap.source === "host") void rescan();
  });

  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  let transferring = 0;
  const flash = (text: string) => {
    clearTimeout(toastTimer);
    toast.set(text);
    toastTimer = setTimeout(() => toast.set(""), 2600);
  };
  const say = (message: Message) => {
    if (transferring) transfer.set(message);
    if (!message.failed) return flash(message.backup ? `${message.text} · Backup in ${message.backup}` : message.text);
    if (!transferring) failure.set(message.text);
  };
  const actions = hostActions();
  const revert = (values: Settings) => {
    settings.set({ ...settings(), ...values });
    undo.set(dropReverted(undo(), values));
  };
  const backend = actions.then((a) => createBackend(a, { say, rescan: () => void rescan(), revert }));
  let preferences = () => snapshot().settings;
  void backend.then((b) => (preferences = b.preferences));
  const showAuthorization = (state: AuthorizationState) => {
    authorization.set(state);
    settings.set({ ...settings(), authorization_enabled: state === "on" || state === "external" });
  };
  const authorizationStatus = createAuthorizationStatus(showAuthorization, (on) => authorizing.set(on));
  const refreshAuthorization = async () => {
    if (snapshot().source !== "host") return;
    const b = await backend;
    await authorizationStatus.refresh(() => b.authorization());
  };
  const switchAuthorization = async (on: boolean) => {
    if (authorizing()) return;
    undo.set(null);
    if (snapshot().source !== "host") return showAuthorization(on ? "on" : "off");
    failure.set("");
    const b = await backend;
    await authorizationStatus.change(() => b.switchAuthorization(on), () => b.authorization());
  };
  const update = (next: Settings) => {
    const before = settings();
    if (Object.keys(next).some((key) => !sameValue(before[key], next[key]))) undo.set(null);
    failure.set("");
    settings.set(next);
    void backend.then((b) => persistChanges(b, before, next));
  };
  const firstWallpaper = () => gallery().sources.find((source) => source.detail === "from the theme")?.items[0]?.id ?? gallery().current;
  const { loadGallery, recheck, rescan } = createRefresh({
    actions,
    backend,
    load: loadHostSnapshot,
    theme: () => activeTheme(),
    snapshot,
    settings,
    gallery,
    scan,
    autoStatus,
    loaded: () => now.set(clock()),
    scanned: () => checkedAt.set(clock()),
  });

  const refreshApps = () => void loadDesktopApps().then((next) => apps.set(next));
  const described = signal<{ value: string; summary: AppSummary } | null>(null);
  const quakeApp = computed(() => String(settings().quake_app ?? ""));
  const saved = () => (described()?.value === quakeApp() ? described()!.summary : savedApp(quakeApp(), apps()));
  const describeSaved = () => {
    const value = quakeApp();
    void loadAppSummary(value).then((summary) => (value === quakeApp() ? described.set({ value, summary }) : undefined)).catch(() => undefined);
  };
  effect(() => {
    if (section() === "quake") untracked(refreshApps);
  });
  effect(() => {
    quakeApp();
    if (section() === "quake") untracked(describeSaved);
  });

  if (isLinuxRuntime() && typeof setInterval === "function") {
    const timers = [setInterval(() => now.set(clock()), 1000), setInterval(() => (snapshot().source === "host" ? void recheck() : undefined), 15000)];
    cleanup(() => timers.forEach((timer) => clearInterval(timer)));
  }

  const cells = new Map(Object.keys(DEFAULTS).map((key) => [key, computed(() => settings()[key], { equals: sameValue })]));
  const get = (key: string) => (cells.get(key) ?? (() => settings()[key]))();
  const flag = (key: string) => get(key) === true;
  const num = (key: string) => Number(get(key) ?? 0);
  const str = (key: string) => String(get(key) ?? "");
  const effective = (key: string) => effectiveValue(scan(), settings(), key) ?? get(key);
  const shown = new Proxy({} as Settings, { get: (_, key) => effective(String(key)) });
  const win = currentWindow();
  const display = computed(() => screenSize(win.state()?.display?.bounds.size), { equals: (a, b) => a.width === b.width && a.height === b.height });
  const screen = () => ({ ...display(), consoleArea: Math.max(1, display().height - ((section() === "quake" && scan().reserved[win.state()?.display?.name ?? ""]) || num("bar_height"))) });
  const set = (key: string, value: Value) => {
    const next = { ...settings(), [key]: value };
    const sc = screen();
    update(key === "quake_width" ? clampQuakeCenter(next, sc.width, sc.consoleArea) : next);
  };
  let styleArmed = false;
  let lastStyle = "";
  effect(() => {
    const enabled = flag("transitions_enabled");
    const style = str("transitions_style");
    untracked(() => {
      if (!enabled) motion.stopTransition();
      else if (styleArmed && style !== lastStyle) motion.playTransition();
      lastStyle = style;
    });
  });
  const quakeStyle = computed(() => str("quake_style"));
  const quakeDuration = computed(() => num("quake_duration"));
  const quakeActive = computed(() => flag("plugin_bar") && flag("quake_expand"));
  const dockAutohide = computed(() => flag("dock_autohide"));
  const whenArmed = (run: () => void) => untracked(() => (styleArmed && section() === "quake" ? run() : motion.settleQuake()));
  effect(() => {
    quakeStyle();
    whenArmed(motion.quakeStyleChanged);
  });
  effect(() => {
    quakeDuration();
    whenArmed(motion.quakeDurationChanged);
  });
  effect(() => {
    quakeActive();
    whenArmed(motion.quakeActiveChanged);
  });
  effect(() => {
    const hidden = dockAutohide();
    untracked(() => motion.moveDock(hidden, styleArmed));
  });
  let recording = false;
  effect(() => {
    if (recording === (editing() !== "")) return;
    recording = !recording;
    const on = recording;
    void backend.then((b) => b.record(on));
  });
  const settle = () => backend.then((b) => b.settle());
  const leave = () => void settle().finally(() => Application.quit());
  if (isLinuxRuntime()) {
    win.set({ title: "Aresta Settings", closeOnPress: false });
    cleanup(win.on("closePress", leave));
    cleanup(Application.on("quitRequest", () => (editing() === "" ? leave() : undefined)));
    cleanup(Application.on("quit", settle));
  }
  const refreshPage = (focused: boolean) => {
    if (section() === "authorization" || section() === "doctor") void refreshAuthorization();
    if (snapshot().source === "host" && (focused || section() === "doctor")) void rescan();
  };
  effect(() => {
    const focused = windowState()?.focused;
    untracked(() => {
      if (focused === false) editing.set("");
      if (focused === true) refreshPage(true);
    });
  });
  effect(() => {
    section();
    untracked(() => refreshPage(false));
  });

  effect(() => {
    section();
    untracked(() => {
      motion.stopTransition();
      motion.settleQuake();
    });
  });
  effect(() => {
    section();
    untracked(() => galleryExpanded.set([]));
  });
  effect(() => {
    section();
    untracked(() => undo.set(null));
  });
  effect(() => {
    section();
    untracked(() => (notice().text ? notice.set({ key: "", text: "" }) : undefined));
  });

  const themes = () => snapshot().themes;
  const themeById = (id: string, dark: boolean): OmarchyTheme => themeFor(snapshot(), id, dark);
  const mode = () => (flag("appearance_auto") ? "auto" : str("appearance_mode") === "dark" ? "dark" : "light");
  const activeTheme = computed(() => liveTheme(snapshot(), settings()));

  effect(() => {
    const t = activeTheme();
    const { mode, light } = createOmarchyThemeOverrides({ background: t.background, foreground: t.foreground, accent: t.accent, mode: t.light ? "light" : "dark" });
    const look = palette(t);
    const vars = {
      ...light,
      foreground: look.text,
      "card-foreground": look.text,
      "popover-foreground": look.text,
      "sidebar-foreground": look.text,
      "muted-foreground": mutedColor(t, [t.background, light.card ?? t.background, light.sidebar ?? t.background, elevatedSurface(t)], 4.5),
      "subtle-foreground": mix(t.background, t.foreground, 0.38),
      primary: t.accent,
      "primary-foreground": look.accentText,
      border: look.separator,
      danger: "#ff5f57",
      "elevated-surface": elevatedSurface(t),
      link: linkColor(t, [t.background, light.card ?? t.background, elevatedSurface(t)], 4.5),
    };
    applyKisoTheme({ accent: "aresta", neutral: "aresta", overrides: { theme: { "font-sans": '"Noto Sans", sans-serif', "font-heading": '"Noto Sans", sans-serif', "font-mono": "monospace" }, light: vars, dark: vars } });
    setColorScheme(mode);
  });

  let scroller: ScrollRef | undefined;
  let column: ViewRef | undefined;
  const toTop = () => scroller?.scrollTo({ y: 0, animated: false });
  const go = (id: string) => {
    editing.set("");
    if (id === section()) return;
    toTop();
    back.set([...back(), section()]);
    forward.set([]);
    section.set(id);
  };
  const goBack = () => {
    const stack = back();
    if (!stack.length) return;
    editing.set("");
    toTop();
    forward.set([section(), ...forward()]);
    section.set(stack[stack.length - 1]);
    back.set(stack.slice(0, -1));
  };
  const goForward = () => {
    const stack = forward();
    if (!stack.length) return;
    editing.set("");
    toTop();
    back.set([...back(), section()]);
    section.set(stack[0]);
    forward.set(stack.slice(1));
  };
  const target = signal("");
  const reveal = async (row: ViewRef) => {
    const [found, page, port] = await Promise.all([row.measure(), column?.measure(), scroller?.measure()]);
    if (!found || !page || !port) return;
    const top = found.pagePosition.y - page.pagePosition.y - 40;
    scroller?.scrollTo({ y: Math.max(0, Math.min(top, page.bounds.size.height - port.bounds.size.height)), animated: false });
  };
  let searchInput: InputRef | undefined;
  const searching = signal(false);
  const leaveSearch = () => {
    query.set("");
    searchInput?.blur();
  };
  effect(() => {
    if (searching()) cleanup(keymap.bind({ escape: leaveSearch }, { when: "always", forFocus: true }));
  });
  effect(() => {
    if (editing() !== "") return;
    cleanup(keymap.bind({ "ctrl+f": () => searchInput?.focus(), "ctrl+w": leave, "alt+left": goBack, "alt+right": goForward }, { when: "always" }));
  });

  const checks = computed(() => (snapshot().source === "host" ? scanChecks(scan()) : snapshot().checks.filter((check) => !reverted().some((entry) => entry.toggle === check.toggle))));
  const issues = () => checks().filter((c) => c.level !== "ok");
  const hasErrors = () => issues().some((c) => c.level === "err");

  const requiresMet = (req: Requires | undefined): boolean => {
    if (!req) return true;
    if (typeof req === "string") return flag(req);
    if (req.plugin && !flag(req.plugin)) return false;
    if (req.flag && !flag(req.flag)) return false;
    if (req.authorization && (!flag("authorization_enabled") || authorizing())) return false;
    return true;
  };

  const rowShown = (row: RowSpec) => {
    if (row.type === "schedule") return mode() === "auto";
    if (row.type === "time") return mode() === "auto" && str("appearance_auto_schedule") === "custom";
    return true;
  };

  const unpowered = (row: RowSpec) => row.key === "cc_bar_power" && !snapshot().battery;
  const available = (row: RowSpec) => !unpowered(row) && requiresMet(row.requires) && !(row.unless && str(row.unless[0]) === row.unless[1]) && !(row.key !== undefined && rowDisabled(scan(), row.key));
  const visibleSections = computed(() => SECTIONS.filter((s) => sectionMatches(s, query(), rowShown)));
  const hits = computed(() => searchHits(query(), rowShown));
  const current = () => SECTIONS.find((s) => s.id === section()) ?? SECTIONS[0];

  const navItems = computed<NavItem[]>(() =>
    visibleSections().map((s) => ({
      id: s.id,
      label: s.name,
      iconElement: <SectionIcon id={s.id} />,
      group: s.block === 1 ? undefined : s.block === 2 ? " " : "  ",
      badge: s.id === "doctor" && issues().length > 0 ? String(issues().length) : undefined,
      badgeTone: s.id === "doctor" ? "warning" : undefined,
    })),
  );

  const appearanceHint = computed(() => {
    if (mode() === "auto") return snapshot().source === "host" ? autoStatusHint(autoStatus(), now()) : autoHint(settings(), now());
    return "Auto follows sunrise and sunset, or your own times";
  });

  const themeList = (key: string) => {
    const dark = key === "dark_theme";
    const list = themes().filter((t) => t.light !== dark);
    const value = str(key);
    if (value && !list.some((t) => t.id === value)) list.push({ ...themeById(value, dark), id: value, name: `${themeName(value)} (not readable)` });
    return list;
  };

  function resetShortcut(row: RowSpec, key: string) {
    const value = String(DEFAULTS[key] ?? "");
    const taken = value ? shortcutConflict(settings(), key, value) : null;
    if (taken) return notice.set({ key, text: `${formatShortcutKeys(value).join("+")} is already used by ${taken}, so ${row.label} kept its shortcut` });
    notice.set({ key: "", text: "" });
    set(key, value);
  }

  const dependencyUnmet = (group: Group) => group.dependency !== undefined && !flag(group.dependency.plugin);
  const restorable = () => (section() !== "quake" || quakeActive()) && !current().groups.some(dependencyUnmet);

  const restoring = () => ({ snap: snapshot(), live: activeTheme(), wallpaper: firstWallpaper() });

  function restoreSection() {
    const r = restorePlan(settings(), section(), restoring());
    const retheme = r.retheme;
    const plan = undoPlan(settings(), r.next, section(), activeTheme(), preferences(), undo());
    update(r.next);
    if (retheme) void backend.then((b) => b.change({ ...r.next, appearance_mode: retheme === "dark_theme" ? "dark" : "light" }, retheme));
    notice.set(r.held.length ? { key: "restore", text: `${r.held.map((b) => formatShortcutKeys(b).join("+")).join(", ")} ${r.held.length > 1 ? "are" : "is"} already in use, so ${r.held.length > 1 ? "those shortcuts were" : "that shortcut was"} not restored` } : { key: "", text: "" });
    undo.set(plan);
  }

  function undoRestore() {
    const last = undo();
    if (!last) return;
    const before = settings();
    undo.set(null);
    failure.set("");
    settings.set({ ...before, ...last.values });
    void backend.then((b) => persistUndo(b, before, last));
    if (notice().key === "restore") notice.set({ key: "", text: "" });
  }

  function shortcutControl(row: RowSpec, key: string, disabled: () => boolean) {
    const recording = computed(() => editing() === key && !disabled());
    effect(() => {
      if (editing() === key && disabled()) untracked(() => editing.set(""));
    });
    const modified = () => (canonicalChord(str(key)) ?? str(key)) !== (canonicalChord(String(DEFAULTS[key] ?? "")) ?? String(DEFAULTS[key] ?? ""));
    const recorder = () => (
      <Recorder
        label={row.label}
        error={shortcutError()}
        onCommit={(v) => {
          const recorded = recordShortcut(settings(), key, v);
          if ("error" in recorded) return shortcutError.set(recorded.error);
          set(key, recorded.chord);
          shortcutError.set("");
          editing.set("");
        }}
        onCancel={() => {
          shortcutError.set("");
          editing.set("");
        }}
      />
    );
    const chord = () => (
      <View class="flex-row items-center gap-1.5">
        <BaseButton accessibilityLabel={`Edit ${row.label}`} disabled={disabled()} onPress={() => {
          shortcutError.set("");
          notice.set({ key: "", text: "" });
          editing.set(key);
        }} class="rounded-[8px] hover:bg-foreground/6 focus-visible:ring-2 focus-visible:ring-ring">
          {() => {
            const keys = formatShortcutKeys(str(key));
            return keys.length ? <KeyCaps label={row.label} keys={keys} /> : <View class="h-7 px-1.5 justify-center"><Text class="text-[12px] text-muted-foreground">None</Text></View>;
          }}
        </BaseButton>
        {() => modified() ? (
          <BaseButton accessibilityLabel={`Reset ${row.label}`} disabled={disabled()} onPress={() => resetShortcut(row, key)} class="h-5 w-5 rounded-full bg-secondary items-center justify-center focus-visible:ring-2 focus-visible:ring-ring">
            <Icon name="rotate-ccw" size={11} tone="muted" />
          </BaseButton>
        ) : null}
      </View>
    );
    return <View>{() => (recording() ? untracked(recorder) : untracked(chord))}</View>;
  }

  async function pressButton(label: string) {
    if (label === "Position") return update({ ...settings(), search_position: [], search_height: [] });
    const b = await backend;
    if (label === "Add Photo") {
      await b.addPhoto();
    } else {
      const folders = await b.addFolder();
      if (folders) {
        undo.set(null);
        settings.set({ ...settings(), wallpaper_folders: folders });
      }
    }
    await loadGallery();
  }

  async function moveSettings<T>(work: () => Promise<T>): Promise<T> {
    transferring++;
    try {
      return await work();
    } finally {
      transferring--;
    }
  }

  async function copyCommand(command: string) {
    (await actions).copy(command);
    flash("Command copied");
  }

  async function importSettings() {
    const b = await backend;
    const next = await moveSettings(() => b.importSettings(settings));
    if (!next) return;
    omarchyUndo.set(null);
    settings.set(next);
    await rescan();
  }

  async function restoreOmarchyDefaults() {
    if (restoringOmarchy()) return;
    restoringOmarchy.set(true);
    failure.set("");
    try {
      undo.set(null);
      const before = settings();
      const b = await backend;
      const result = await moveSettings(() => b.restoreOmarchyDefaults(settings));
      if (!result) return;
      const fixture = snapshot().source !== "host";
      const authWasOn = fixture && before.authorization_enabled === true;
      settings.set(fixture ? { ...result.settings, ...OMARCHY_PLUGIN_OFF, authorization_enabled: false } : result.settings);
      if (authWasOn) authorization.set("off");
      if (!omarchyUndo()) omarchyUndo.set(fixture ? { ...result.undo, settings: before, authorization: authWasOn } : result.undo);
      if (!fixture) await Promise.all([refreshAuthorization(), rescan()]);
    } finally {
      restoringOmarchy.set(false);
    }
  }

  async function undoOmarchyDefaults() {
    const last = omarchyUndo();
    if (!last || restoringOmarchy()) return;
    restoringOmarchy.set(true);
    failure.set("");
    try {
      const fixture = snapshot().source !== "host";
      const b = await backend;
      const restored = await moveSettings(() => b.undoOmarchyDefaults(fixture ? { ...last, authorization: false } : last, settings));
      if (!restored) return;
      undo.set(null);
      settings.set(fixture ? { ...restored, ...last.settings } : restored);
      if (fixture) authorization.set(last.authorization ? "on" : "off");
      if (!transfer()?.failed) omarchyUndo.set(null);
      if (!fixture) await Promise.all([refreshAuthorization(), rescan()]);
    } finally {
      restoringOmarchy.set(false);
    }
  }

  async function copyReport() {
    const a = await actions;
    const text = doctorReport(scan(), manifest.version, hhmm(checkedAt()), a.home);
    a.copy(text);
    report.set(text);
  }

  async function turnOff(toggle: string) {
    failure.set("");
    const entries = await (await backend).turnOff(toggle);
    if (entries) reverted.set([...reverted().filter((old) => !entries.some((entry) => entry.toggle === old.toggle)), ...entries]);
  }

  async function undoTurnOff(entry: RevertedToggle) {
    failure.set("");
    if (await (await backend).undoTurnOff(entry)) reverted.set(reverted().filter((old) => old.toggle !== entry.toggle));
  }

  function control(row: RowSpec, disabled: () => boolean): JSX.Element {
    const key = row.key ?? "";
    switch (row.type) {
      case "toggle":
        if (key === "authorization_enabled")
          return (
            <View>
              {() =>
                authorization() === "retry" ? (
                  <ActionButton label="Retry switch" disabled={disabled() || authorizing()} onPress={() => void switchAuthorization(false)} />
                ) : (
                  <Toggle accessibilityLabel={row.accessibilityLabel ?? row.label} checked={flag(key)} disabled={disabled() || authorizing() || !["on", "off"].includes(authorization())} onChange={(on) => void switchAuthorization(on)} />
                )
              }
            </View>
          );
        return <Toggle accessibilityLabel={row.accessibilityLabel ?? row.label} checked={effective(key) === true} disabled={disabled() || pluginMissing(snapshot(), key)} onChange={(v) => set(key, v)} />;
      case "slider":
        if (key === "quake_width") return <InlineSlider accessibilityLabel={row.label} value={Math.round(quakeWidth(num(key), screen().width, screen().consoleArea))} min={quakeMinWidth(screen().width)} max={row.max} step={row.step} unit={row.unit} disabled={disabled()} onChange={(v) => set(key, v)} />;
        return <InlineSlider accessibilityLabel={row.label} value={Number(effective(key) ?? 0)} min={row.min} max={row.max} step={row.step} unit={row.unit} disabled={disabled()} onChange={(v) => set(key, v)} />;
      case "stepper":
        return <InlineStepper accessibilityLabel={row.label} value={Number(effective(key) ?? 0)} min={row.min ?? 0} max={row.max ?? 100} unit={row.unit} disabled={disabled()} onChange={(v) => set(key, v)} />;
      case "segment":
      case "schedule":
        return <Segmented accessibilityLabel={row.label} value={String(effective(key) ?? "")} options={row.options ?? []} disabled={disabled()} onChange={(v) => set(key, v)} />;
      case "select":
        return <CompactSelect accessibilityLabel={row.label} value={String(effective(key) ?? "")} options={row.options ?? []} disabled={disabled()} onChange={(v) => set(key, v)} />;
      case "text":
      case "time":
        return (
          <BaseInput
            accessibilityLabel={row.label}
            value={str(key)}
            disabled={disabled()}
            onChange={(e) => set(key, e.value)}
            class={`h-[26px] px-2 rounded-[7px] bg-muted border focus:border-primary text-foreground ${row.type === "time" ? "w-16 text-center text-[13px] tabular-nums" : "w-[190px] max-w-full pb-0.5 font-mono text-[12px]"} ${row.type === "time" && !validTime(str(key)) ? "border-danger" : "border-foreground/[0.064]"}`}
          />
        );
      case "app":
        return <AppPicker label={row.label} value={str(key)} apps={apps()} saved={saved()} onOpen={() => {
          refreshApps();
          describeSaved();
        }} disabled={disabled()} onChange={(v) => set(key, v)} onChoose={() => void backend.then((b) => b.chooseApp()).then((path) => (path ? set(key, path) : undefined))} />;
      case "shortcut":
        return shortcutControl(row, key, disabled);
      case "omarchy":
        return (
          <View class="flex-row items-center gap-2">
            <View class="h-[18px] px-1.5 rounded-[6px] bg-secondary items-center justify-center">
              <Text class="text-[11px] text-muted-foreground">Omarchy</Text>
            </View>
            <KeyCaps label={row.label} keys={row.keys ?? []} locked />
          </View>
        );
      case "button":
        return <ActionButton label={row.button ?? row.label} disabled={disabled()} onPress={() => void pressButton(row.label)} />;
      case "appearance":
        return (
          <Segmented
            accessibilityLabel={row.label}
            value={mode()}
            options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }, { value: "auto", label: "Auto" }]}
            onChange={(v) => {
              const next = chooseMode(settings(), v);
              if (next) update(next);
            }}
          />
        );
      case "theme":
        return (
          <ThemePicker
            label={row.label}
            value={str(key)}
            themes={themeList(key)}
            current={themeList(key).find((t) => t.id === str(key)) ?? themeById(str(key), key === "dark_theme")}
            footer={(theme) => theme.folder ?? (snapshot().source === "host" ? "~/.config/omarchy/themes" : "Built-in sample themes")}
            onChange={(id) => set(key, id)}
          />
        );
      default:
        return <View />;
    }
  }

  function description(row: RowSpec): string | undefined {
    if (row.type === "appearance") return appearanceHint();
    if (row.type === "theme") {
      const dark = row.key === "dark_theme";
      const missing = !themes().some((t) => t.id === str(row.key ?? ""));
      return missing ? `${themeName(str(row.key ?? ""))} is saved but its files are not readable here` : themeCount(themes(), dark);
    }
    if (row.type === "time" && !validTime(str(row.key ?? ""))) return "Use 24-hour HH:mm, like 07:00";
    if (row.type === "shortcut" && editing() === row.key) return shortcutError() || "Esc cancels. Backspace removes the shortcut.";
    if (row.type === "shortcut" && row.key && notice().key === row.key) return notice().text;
    if (row.type === "app") return saved().detail;
    if (row.key === "authorization_enabled") return authorizing() ? "Switching authorization dialog..." : (AUTHORIZATION_HINTS[authorization()] ?? row.hint);
    if (row.type === "toggle" && pluginMissing(snapshot(), row.key)) return "Not installed. Run install.sh to add it to ~/.config/omarchy/plugins.";
    if (unpowered(row)) return "This computer has no battery";
    return row.hint;
  }

  function renderRow(row: RowSpec, groupDisabled: () => boolean): JSX.Element {
    if (row.type === "appearance_preview") return found(row, <AppearancePreview />);
    const disabled = () => groupDisabled() || !available(row);
    const preview = PREVIEWS[row.type];
    if (preview) {
      const props = previewProps(disabled);
      return found(row, <View>{() => preview(props) as JSX.Element}</View>);
    }
    const item = control(row, disabled);
    return found(row, <Row title={row.label} accessibilityLabel={row.accessibilityLabel} hint={description(row)} hintDanger={row.type === "app" && saved().missing} disabled={disabled()} fadesItself={row.type === "toggle" || row.type === "slider"} control={item} />);
  }

  function found(row: RowSpec, item: JSX.Element): JSX.Element {
    const marked = () => highlight() === `${section()}:${row.key ?? row.label}`;
    let view: ViewRef | undefined;
    effect(() => {
      if (target() !== `${section()}:${row.key ?? row.label}`) return;
      untracked(() => target.set(""));
      setTimeout(() => (view ? void reveal(view) : undefined), 0);
    });
    return <View ref={(v: ViewRef) => void (view = v)} class={marked() ? "rounded-[12px] bg-accent-surface" : ""} accessibilityLabel={marked() ? `Found: ${row.searchLabel ?? row.label}` : undefined}>{item}</View>;
  }

  function renderGroup(group: Group) {
    const unmet = () => !requiresMet(group.requires) || dependencyUnmet(group);
    if (group.inline) return <View class="flex-row justify-end gap-2">{group.rows.map((row) => found(row, control(row, unmet)))}</View>;
    if (group.rows[0]?.type === "wallpaper_gallery") return renderRow(group.rows[0], unmet);
    const master = group.rows[0]?.key ?? "";
    const items = group.rows.map((row) => {
      const preview = row.type in PREVIEWS;
      const blocked = preview && group.dependency ? () => unmet() && flag(master) : unmet;
      return { shown: () => rowShown(row), render: () => renderRow(row, blocked), faded: () => blocked() || !available(row), undivided: preview };
    });
    const { dependency } = group;
    if (dependency) items.splice(1, 0, { shown: () => dependencyUnmet(group), render: () => dependencyNotice(dependency), faded: () => false, undivided: false });
    return <LiveCard title={group.title} note={typeof group.note === "function" ? group.note(shown) : group.note} items={items} />;
  }

  function dependencyNotice(dependency: Dependency) {
    return (
      <View class="min-h-[42px] py-[7px] px-3 flex-row flex-wrap items-center gap-x-3.5 gap-y-1.5">
        <Text class="flex-1 min-w-[150px] text-[12px] leading-[17px] text-muted-foreground">{dependency.message}</Text>
        <BaseButton accessibilityLabel={dependency.actionLabel} onPress={() => go(dependency.targetSection)} class="group h-[26px] px-1.5 rounded-[6px] justify-center focus-visible:ring-2 focus-visible:ring-ring">
          <Text class="text-[12px] text-link group-hover:underline">{dependency.actionLabel}</Text>
        </BaseButton>
      </View>
    );
  }

  const previewProps = (disabled: () => boolean): PreviewProps => ({
    s: shown,
    get battery() {
      return snapshot().battery;
    },
    get t() {
      return activeTheme();
    },
    get themes() {
      return themes();
    },
    get disabled() {
      return disabled();
    },
    get user() {
      return snapshot().user;
    },
    get gallery() {
      return gallery();
    },
    get screen() {
      return screen();
    },
    set,
    motion,
    now,
    quakeActive,
    previewQuake: () => void backend.then((b) => b.previewQuake()),
    expanded: galleryExpanded,
    expand: (i: number) => galleryExpanded.set(galleryExpanded().includes(i) ? galleryExpanded().filter((n) => n !== i) : [...galleryExpanded(), i]),
    width: stageWidth,
    onWidth: (w: number) => (w !== stageWidth() ? stageWidth.set(w) : undefined),
  });

  function AppearancePreview() {
    return (
      <View>
        {() => {
          const t = activeTheme();
          const phone = isPhoneViewport();
          const ui = uiSwatches(t);
          const ansiNames = ["Red", "Orange", "Yellow", "Green", "Cyan", "Blue", "Magenta"];
          const [red, orange, yellow, green, cyan, blue, magenta] = fullAnsi(t);
          const muted = t.dark_foreground ?? `${t.foreground}99`;
          const mono = "font-mono text-[11px] whitespace-nowrap";
          const span = (text: string, color: string, bold = false) => <Text class={`${mono} ${bold ? "font-bold" : ""}`} style={{ color }}>{text.replace(/ /g, "\u00a0")}</Text>;
          const line = (...parts: JSX.Element[]) => <View class="flex-row overflow-hidden">{parts}</View>;
          const terminal = () => (
            <View class="w-full rounded-[10px] overflow-hidden border border-black/10" style={{ backgroundColor: t.background }}>
              <View class="h-7 flex-row items-center px-2.5 gap-1.5" style={{ backgroundColor: `${t.foreground}0d` }}>
                {[0, 1, 2].map(() => <View class="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: `${t.foreground}40` }} />)}
                <Text class="flex-1 text-center font-mono text-[11px] truncate" style={{ color: t.foreground }}>seba@omarchy — ~/aresta</Text>
              </View>
              <View class="px-2.5 py-2 gap-[3px]">
                {line(span("~/aresta ", blue, true), span("main ", magenta), span("❯ cargo test --quiet", t.foreground))}
                {line(span("   Compiling ", cyan), span("aresta-settings v0.4.2", t.foreground))}
                {line(span("warning", yellow, true), span(": ", t.foreground), span("unused ", orange), span("token ", t.foreground), span("brown", orange))}
                {line(span("test ", muted), span("theme::load_toml  ... ", t.foreground), span("ok", green, true))}
                {line(span("test ", muted), span("bar::live_preview ... ", t.foreground), span("ok", green, true))}
                {line(span("test ", muted), span("contrast::aa_min  ... ", t.foreground), span("FAILED", red, true))}
                {line(span("diff ", muted), span("+14 ", green), span("-3 ", red), span(" 2 files changed", muted))}
              </View>
            </View>
          );
          const accentText = luminance(t.accent) > 0.5 ? "#111113" : "#ffffff";
          const themeWindow = () => (
            <View class="w-full rounded-[10px] overflow-hidden border border-black/10" style={{ backgroundColor: t.background }}>
              <View class="h-7 flex-row items-center px-2.5 gap-1.5">
                {["#ff5f57", "#febc2e", "#28c840"].map((c) => <View class="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: c }} />)}
                <Text class="ml-2 font-mono text-[11px] truncate" style={{ color: t.foreground }}>{t.name}</Text>
              </View>
              <View class="flex-row">
                <View class="w-[92px] p-1.5 gap-0.5" style={{ backgroundColor: `${t.foreground}0a` }}>
                  {["Inbox", "Projects", "Notes", "Archive"].map((n, i) => (
                    <View class="h-5 px-1.5 rounded-[5px] flex-row items-center gap-1" style={i === 0 ? { backgroundColor: t.accent } : undefined}>
                      <View class="w-1 h-1 rounded-full" style={{ backgroundColor: i === 0 ? accentText : [blue, magenta, orange][i - 1] }} />
                      <Text class="text-[10px]" style={{ color: i === 0 ? accentText : t.foreground }}>{n}</Text>
                    </View>
                  ))}
                </View>
                <View class="flex-1 min-w-0 p-2 gap-1.5">
                  <View class="flex-row items-center justify-between">
                    <Text class="text-[11px] font-bold truncate" style={{ color: t.foreground }}>Theme Preview</Text>
                    <View class="px-1.5 rounded-full" style={{ backgroundColor: `${t.foreground}14` }}>
                      <Text class="text-[9px]" style={{ color: `${t.foreground}aa` }}>{t.light ? "light" : "dark"}</Text>
                    </View>
                  </View>
                  <View class="rounded-[5px] px-1.5 py-1" style={{ backgroundColor: `${t.foreground}14` }}>
                    <Text class="text-[9px] truncate" style={{ color: t.foreground }}>Selected item uses selection tint</Text>
                  </View>
                  <View class="rounded-[5px] px-1.5 py-1 flex-row items-center justify-between" style={{ backgroundColor: `${t.foreground}0a` }}>
                    <Text class="text-[9px] truncate" style={{ color: t.foreground }}>Adaptive tint</Text>
                    <View class="w-5 h-3 rounded-full p-[1px] items-end" style={{ backgroundColor: t.accent }}>
                      <View class="w-3 h-2.5 rounded-full bg-white" />
                    </View>
                  </View>
                  <View class="flex-row items-center justify-between gap-1">
                    <Text class="text-[9px] truncate" style={{ color: `${t.foreground}aa` }}>{t.name}</Text>
                    <BaseButton accessibilityLabel="Apply" onPress={() => undefined} class="h-[18px] px-2 rounded-[5px] items-center justify-center" style={{ backgroundColor: t.accent }}>
                      <Text class="text-[9px] font-medium" style={{ color: accentText }}>Apply</Text>
                    </BaseButton>
                  </View>
                </View>
              </View>
            </View>
          );
          return (
            <View>
              {phone ? (
                <View class="px-3 pt-3 pb-3">
                  <View class="rounded-[10px] border border-border overflow-hidden p-3 gap-3" accessibilityLabel="Theme preview">
                    <Wallpaper src={wallpaperImage(t.light, str("wallpaper_current"))} class="absolute inset-0 w-full h-full" />
                    {terminal()}
                    {themeWindow()}
                    <View class={`self-start h-[22px] px-2 rounded-full flex-row items-center gap-1.5 ${t.light ? "bg-white/75" : "bg-black/55"}`}>
                      <View class="w-2 h-2 rounded-full" style={{ backgroundColor: t.accent }} />
                      <Text class={`text-[11px] ${t.light ? "text-black" : "text-white"}`}>{`${t.name} · ${t.light ? "Light" : "Dark"}`}</Text>
                    </View>
                  </View>
                </View>
              ) : (
                ThemeStage(previewProps(() => false)) as JSX.Element
              )}
              <View class="-mt-0.5 px-3 pb-3 flex-row items-center gap-1 flex-wrap">
                <Text class="text-[11px] font-medium text-muted-foreground mr-0.5">UI</Text>
                {ui.map(([name, c]) => <View accessibilityLabel={name} class="h-5 w-5 rounded-[6px] border border-border" style={{ backgroundColor: c }} />)}
                <View class="w-px h-4 bg-border mx-1.5" />
                <Text class="text-[11px] font-medium text-muted-foreground mr-0.5">ANSI</Text>
                {[red, orange, yellow, green, cyan, blue, magenta].map((c, i) => <View accessibilityLabel={ansiNames[i]} class="h-5 w-5 rounded-[6px] border border-border" style={{ backgroundColor: c }} />)}
                <View class="flex-1" />
                <Text class="text-[11px] text-muted-foreground">{`${t.name} · L ${luminance(t.background).toFixed(2)}`}</Text>
              </View>
            </View>
          );
        }}
      </View>
    );
  }

  function DoctorPage() {
    const passed = () => checks().filter((c) => c.level === "ok");
    const status = () => (issues().length === 0 ? "ok" : hasErrors() ? "err" : "warn");
    const circle = (level: string, size: number) => {
      const light = activeTheme().light;
      const color = level === "ok" ? (light ? "#248a3d" : "#30d158") : level === "warn" ? (light ? "#c97400" : "#e08600") : light ? "#d70015" : "#ff453a";
      return (
        <View class="rounded-full items-center justify-center shrink-0" style={{ width: size, height: size, backgroundColor: color }}>
          <Image src={level === "ok" ? markOk : level === "warn" ? markWarn : markErr} style={{ width: size * 0.56, height: size * 0.56 }} />
        </View>
      );
    };
    const revertedRow = (entry: RevertedToggle) => (
      <View class="min-h-12 py-2 px-3 flex-row items-center gap-3.5">
        <View class="flex-1 min-w-0 gap-0.5">
          <Text class="text-[13px] leading-[18px] text-foreground truncate">{`${TOGGLES[entry.toggle].label} turned off`}</Text>
          <Text class="text-[11px] leading-[15px] text-muted-foreground" numberOfLines={1} style={{ textOverflow: "ellipsis-middle" }}>{`Backup: ${entry.shown}`}</Text>
        </View>
        <ActionButton label="Undo" accessibilityLabel={`Undo ${TOGGLES[entry.toggle].label}`} onPress={() => void undoTurnOff(entry)} />
      </View>
    );
    const issue = (c: DoctorCheck) => (
      <View class="p-3 gap-2">
        <View class="flex-row items-center gap-3">
          <View class="flex-1 min-w-0 min-h-[26px] flex-row gap-2.5">
            <View class="pt-px">{circle(c.level, 18)}</View>
            <View class="flex-1 min-w-0 gap-0.5">
              <Text class="text-[13px] leading-[18px] font-medium text-foreground">{c.label}</Text>
              <Text class="text-[12px] leading-[17px] text-muted-foreground">{c.detail}</Text>
            </View>
          </View>
          {c.toggle ? <ActionButton label={`Turn Off ${TOGGLES[c.toggle].label}`} onPress={() => void turnOff(c.toggle ?? "")} /> : null}
        </View>
        {c.affects?.length ? (
          <View class="pl-7 gap-1">
            {c.affects.map((item) => (
              <View class="flex-row items-center gap-3">
                <Text class="w-[176px] max-w-[34%] text-[12px] leading-[17px] text-foreground truncate">{item.label}</Text>
                <Text class="flex-1 min-w-0 font-mono text-[11px] text-muted-foreground truncate">{item.option}</Text>
                <Text class="text-[12px] leading-[17px] text-muted-foreground tabular-nums whitespace-nowrap">{item.value}</Text>
              </View>
            ))}
          </View>
        ) : null}
        {c.command && !c.toggle ? (
          <View class="ml-7 min-h-[34px] pl-[9px] pr-1 py-1 rounded-[6px] bg-muted border border-foreground/[0.064] flex-row items-center gap-2.5">
            <Text class="flex-1 min-w-0 mb-px font-mono text-[12px] text-foreground">{c.command}</Text>
            <ActionButton label="Copy" accessibilityLabel={`Copy ${c.command}`} onPress={() => void copyCommand(c.command ?? "")} />
          </View>
        ) : null}
      </View>
    );
    return (
      <View class="gap-[18px]">
        <Card
          rows={[
            <View class={`p-[18px] gap-3.5 ${isPhoneViewport() ? "flex-col" : "flex-row items-center"}`}>
              <View class={`flex-row items-center gap-4 min-w-0 ${isPhoneViewport() ? "" : "flex-1"}`}>
                {circle(status(), 46)}
                <View class="flex-1 min-w-0 gap-0.5 pb-0.5">
                  <Text class="text-[16px] leading-[22px] font-medium text-foreground">{issues().length === 0 ? "Your system is ready" : issues().length === 1 ? "1 issue found" : `${issues().length} issues found`}</Text>
                  <Text class="text-[12px] leading-[17px] text-muted-foreground tabular-nums">
                    {`${snapshot().source === "host" ? "" : "Sample checks (no host files read) · "}${issues().length === 0 ? `All ${passed().length}` : passed().length} checks passed${snapshot().source === "host" ? ` · Last checked today at ${hhmm(checkedAt())}` : ""}`}
                  </Text>
                </View>
              </View>
              <View class="flex-row flex-wrap gap-2 justify-end">
                <ActionButton label="Copy Report" onPress={() => void copyReport()} />
                <ActionButton label="Check Again" onPress={() => void rescan()} />
              </View>
            </View>,
          ]}
        />
        {reverted().length ? <Card title="Reverted" rows={reverted().map(revertedRow)} /> : null}
        {issues().length ? <Card title="Issues" rows={issues().map(issue)} /> : null}
        <Card
          rows={[
            <BaseButton accessibilityLabel={`${passed().length} checks passed`} expanded={showPassed()} onPress={() => showPassed.set(!showPassed())} class="h-10 px-3 rounded-[12px] flex-row items-center gap-2 focus-visible:ring-2 focus-visible:ring-ring">
              <Text class={`text-[14px] text-muted-foreground ${showPassed() ? "rotate-90" : ""}`}>›</Text>
              {circle("ok", 18)}
              <Text class="text-[13px] text-muted-foreground">{`${passed().length} checks passed`}</Text>
            </BaseButton>,
            ...(showPassed()
              ? passed().map((c) => {
                  const [option, value] = c.detail.split(" · ");
                  return (
                    <View class="min-h-11 py-[7px] px-3 flex-row items-center gap-3">
                      {circle("ok", 18)}
                      <View class="flex-1 min-w-0 gap-px">
                        <Text class="text-[13px] leading-[18px] text-foreground truncate">{c.label}</Text>
                        <Text class="font-mono text-[11px] text-muted-foreground truncate">{option}</Text>
                      </View>
                      {value ? <Text class="text-[12px] text-muted-foreground tabular-nums">{value}</Text> : null}
                    </View>
                  );
                })
              : []),
          ]}
        />
        <Card
          title="Backup & Restore"
          rows={[
            <View class="p-3">
              <View class={`gap-3.5 ${isPhoneViewport() ? "" : "flex-row items-center"}`}>
                <View class={`min-w-0 gap-0.5 ${isPhoneViewport() ? "" : "flex-1"}`}>
                  <Text class="text-[13px] leading-[18px] font-medium text-foreground">Settings file</Text>
                  <Text class="text-[12px] leading-[17px] text-muted-foreground">Export your Aresta settings and plugin choices to a file, or import them from one. Import keeps a copy of your current settings first.</Text>
                </View>
                <View class="flex-row gap-2">
                  <ActionButton label="Export…" onPress={() => void backend.then((b) => moveSettings(() => b.exportSettings()))} />
                  <ActionButton label="Import…" onPress={() => void importSettings()} />
                </View>
              </View>
            </View>,
            <View class="p-3 gap-3">
              <View class={`gap-3.5 ${isPhoneViewport() ? "" : "flex-row items-center"}`}>
                <View class={`min-w-0 gap-0.5 ${isPhoneViewport() ? "" : "flex-1"}`}>
                  <Text class="text-[13px] leading-[18px] font-medium text-foreground">Omarchy defaults</Text>
                  <Text class="text-[12px] leading-[17px] text-muted-foreground">{omarchyUndo() ? "Undo returns to the setup before the first reset and discards later changes. Available until you close Settings or import a file." : "Switch to Tokyo Night, restore Omarchy’s bar and dock pins, and turn off Aresta features. Saves a backup and resets each feature to its original settings."}</Text>
                </View>
                <View class="flex-row flex-wrap gap-2 justify-end">
                  {() =>
                    omarchyUndo() ? (
                      <ActionButton label="Undo" accessibilityLabel="Undo Restore Omarchy defaults" disabled={restoringOmarchy()} onPress={() => void undoOmarchyDefaults()} />
                    ) : null
                  }
                  <ActionButton
                    label="Restore Omarchy defaults"
                    disabled={restoringOmarchy() || (!!omarchyUndo() && !transfer()?.failed && atOmarchyDefaults(settings(), snapshot(), authorization()))}
                    onPress={() => void restoreOmarchyDefaults()}
                  />
                </View>
              </View>
              {() => {
                const result = transfer();
                return result ? (
                  <View class="flex-row gap-2.5" accessibilityLabel="Transfer result">
                    <View class="pt-px">{circle(result.failed ? "err" : "ok", 18)}</View>
                    <View class="flex-1 min-w-0 gap-1">
                      <Text class="text-[13px] leading-[18px] font-medium text-foreground">{result.text}</Text>
                      {result.details?.length ? <Text class={result.failed ? "font-mono text-[11px] leading-[14px] text-foreground" : "text-[12px] leading-[17px] text-muted-foreground"}>{result.details.join("\n")}</Text> : null}
                    </View>
                  </View>
                ) : null;
              }}
            </View>,
          ]}
        />
      </View>
    );
  }

  const searchBox = (
    <View class="h-[30px] rounded-full bg-secondary border border-foreground/[0.018] focus-within:border-primary pl-[9px] pr-2.5 flex-row items-center gap-1.5">
      <Image src={find} class="w-3.5 h-3.5 tint-muted-foreground" />
      <BaseInput ref={(v: InputRef) => void (searchInput = v)} accessibilityLabel="Search" placeholder="Search" value={query()} onFocus={() => searching.set(true)} onBlur={() => searching.set(false)} onChange={(e) => query.set(e.value)} class="flex-1 h-[26px] bg-transparent text-[13px] text-foreground placeholder:text-muted-foreground" />
    </View>
  );

  const searchResults = () => (
    <View accessibilityLabel="Search results">
      {hits().map((h) => (
        <BaseButton
          accessibilityLabel={`${h.displayLabel} in ${h.sectionName}`}
          onPress={() => {
            query.set("");
            go(h.section);
            highlight.set(`${h.section}:${h.id}`);
            target.set(`${h.section}:${h.id}`);
          }}
          class="h-10 px-2 rounded-[10px] hover:bg-foreground/6 flex-row items-center gap-[9px] focus-visible:ring-2 focus-visible:ring-ring"
        >
          <SectionIcon id={h.section} />
          <View class="flex-1 min-w-0">
            <Text class="text-[13px] leading-[18px] text-foreground truncate">{h.displayLabel}</Text>
            <Text class="text-[11px] leading-[15px] text-muted-foreground truncate">{h.sectionName}</Text>
          </View>
        </BaseButton>
      ))}
    </View>
  );

  const noResults = () => (
    <View class="flex-1 px-4 gap-1 justify-center">
      <Text class="text-[15px] leading-[20px] font-bold text-center text-foreground">No Results</Text>
      <Text class="text-[13px] leading-[18px] text-center text-muted-foreground">{`Nothing matches "${query()}". Check the spelling, or search for a section name.`}</Text>
    </View>
  );

  const navButton = (s: (typeof SECTIONS)[number]) => {
    const active = () => section() === s.id;
    const badge = () => s.id === "doctor" && issues().length > 0;
    return (
      <BaseButton accessibilityLabel={s.name} selected={active()} onPress={() => go(s.id)} class={`h-[34px] rounded-[10px] px-2 flex-row items-center gap-[9px] focus-visible:ring-2 ${active() ? "bg-primary focus-visible:ring-foreground" : "hover:bg-foreground/6 focus-visible:ring-ring"}`}>
        <SectionIcon id={s.id} />
        <Text class={`flex-1 text-[13px] truncate ${active() ? "text-primary-foreground" : "text-foreground"}`}>{s.name}</Text>
        {() => badge() ? (
          <View class={`h-[18px] min-w-[18px] px-[5px] rounded-full items-center justify-center ${active() ? "bg-primary-foreground" : ""}`} style={active() ? undefined : { backgroundColor: activeTheme().light ? "#c97400" : "#e08600" }}>
            <Text class="text-[11px] font-bold tabular-nums" style={{ color: active() ? badgeInk(activeTheme()) : "#151411" }}>{String(issues().length)}</Text>
          </View>
        ) : null}
      </BaseButton>
    );
  };

  const sidebar = () => (
    <View class="m-2 mr-0 rounded-[15px] bg-sidebar border border-foreground/[0.045] pt-[11px] overflow-hidden" style={{ width: Math.max(232, Math.round(rootWidth() * 0.276)) }} accessibilityLabel="Sections">
      <View class="px-[9px] pb-3">{searchBox}</View>
      {() => (query().trim() && !hits().length ? noResults() : (
        <Scroll class="flex-1">
          <View class="px-[9px] pt-0.5 pb-3">
            {query().trim() ? searchResults() : untracked(() => [1, 2, 3].map((block) => <View class={block > 1 ? "mt-4" : ""}>{SECTIONS.filter((s) => s.block === block).map(navButton)}</View>))}
          </View>
        </Scroll>
      ))}
    </View>
  );

  const header = (
    <View class="flex-row items-center min-w-0">
      <View class="w-[72px] h-8 rounded-full bg-card border border-foreground/[0.052] flex-row items-center">
        <BaseButton accessibilityLabel="Back" disabled={back().length === 0} onPress={goBack} class="flex-1 h-full items-center justify-center rounded-l-full hover:bg-foreground/6 focus-visible:ring-2 focus-visible:ring-ring">
          <Image src={navBack} class={`w-2 h-[13px] ${back().length ? "tint-foreground" : "tint-subtle-foreground"}`} />
        </BaseButton>
        <BaseButton accessibilityLabel="Forward" disabled={forward().length === 0} onPress={goForward} class="flex-1 h-full items-center justify-center rounded-r-full hover:bg-foreground/6 focus-visible:ring-2 focus-visible:ring-ring">
          <Image src={navForward} class={`w-2 h-[13px] ${forward().length ? "tint-foreground" : "tint-subtle-foreground"}`} />
        </BaseButton>
      </View>
      <Text class="ml-3 -mt-px text-[15px] font-bold text-foreground truncate">{current().name}</Text>
      <View class="flex-1" />
      {() => (failure() ? <Text class="ml-3 text-[12px] text-danger truncate">{failure()}</Text> : null)}
    </View>
  );

  const drawWarning = (cx: Draw) => {
    const ink = palette(activeTheme()).textSecondary;
    svg(cx, "M7 1.6 L12.8 11.8 Q13.2 12.5 12.4 12.5 H1.6 Q0.8 12.5 1.2 11.8 Z M7 5.2 V8.3", 0, 0, { stroke: ink, width: 1.3 });
    svg(cx, "M7 9.65 A0.75 0.75 0 1 1 7 11.15 A0.75 0.75 0 1 1 7 9.65", 0, 0, { fill: ink });
  };

  const warning = () => pageWarning(scan(), section()) || (section() === "appearance" && issues().length > 0 ? (issues().length === 1 ? "1 issue found." : `${issues().length} issues found.`) : "");

  const page = (id: string) =>
    id === "doctor" ? (
      <DoctorPage />
    ) : (
      <View class="gap-5">
        {() => !isPhoneViewport() && warning() ? (
          <View class="flex-row items-center justify-center gap-1.5">
            <Canvas class="h-3.5 w-3.5" draw={drawWarning} />
            <Text class="text-[11px] text-muted-foreground">{warning()}</Text>
            <BaseButton accessibilityLabel="Details" onPress={() => go("doctor")} class="px-1 rounded-[4px] focus-visible:ring-2 focus-visible:ring-ring">
              <Text class="text-[11px] text-link">Details…</Text>
            </BaseButton>
          </View>
        ) : null}
        {(SECTIONS.find((s) => s.id === id) ?? SECTIONS[0]).groups.map((g) => renderGroup(g))}
        {() => (notice().key === "restore" ? <Text class="px-2.5 text-[12px] leading-[17px] text-danger">{notice().text}</Text> : null)}
        <View class="flex-row flex-wrap items-center justify-end gap-2.5">
          {() =>
            undo() ? (
              <View class="flex-row items-center gap-2.5" accessibilityLabel="Defaults restored">
                <Text class="text-[13px] leading-[18px] text-muted-foreground">Defaults restored</Text>
                <ActionButton label="Undo" onPress={undoRestore} />
              </View>
            ) : null
          }
          <ActionButton label="Restore Defaults" disabled={atDefaults(settings(), section(), restoring()) || !restorable()} onPress={restoreSection} />
        </View>
      </View>
    );

  const content = () => (
    <View ref={(v: ViewRef) => void (column = v)} class={isPhoneViewport() ? "w-full p-4" : "w-full pl-2 pr-6 pt-0 pb-6"}>
      <View class="w-full max-w-[720px] gap-5 pt-0.5">
        {() => {
          const id = section();
          return untracked(() => page(id));
        }}
      </View>
    </View>
  );

  const phoneLayout = () => (
    <AppShell
      navItems={navItems()}
      activeNavId={section()}
      onSelectNav={go}
      sidebarHeader={<View class="gap-2 pb-2">{searchBox}{() => (query().trim() ? (hits().length ? searchResults() : noResults()) : null)}</View>}
      headerStart={header}
      accessibilityLabel="Aresta Settings"
    >
      <Scroll ref={(v: ScrollRef) => void (scroller = v)} class="flex-1">{content()}</Scroll>
    </AppShell>
  );

  const desktopLayout = () => (
    <View class="flex-1 flex-row" accessibilityLabel="Aresta Settings">
      {sidebar()}
      <View class="flex-1 min-w-0">
        <View class="h-[54px] pl-2 pr-6 pb-0 justify-center">{header}</View>
        <Scroll ref={(v: ScrollRef) => void (scroller = v)} class="flex-1">{content()}</Scroll>
      </View>
    </View>
  );

  const reportSheet = () => (
    <View class="absolute inset-0 items-center pt-12 px-6" focusable ref={(view: ViewRef) => void setTimeout(() => view.focus(), 0)} onKeyDown={(e) => (e.key === "Escape" ? report.set("") : undefined)}>
      <BaseButton accessibilityLabel="Close report" focusable={false} onPress={() => report.set("")} class="absolute inset-0 bg-black/35" />
      <View class="w-full max-w-[540px] rounded-[12px] bg-background border border-border p-[17px] gap-3" accessibilityLabel="Report copied">
        <View class="gap-[3px]">
          <Text class="text-[14px] leading-[19px] font-bold text-foreground">Report copied</Text>
          <Text class="text-[12px] leading-[17px] text-muted-foreground">Paste it in an issue or a chat. It has no personal paths beyond ~.</Text>
        </View>
        <Scroll class="min-h-24 max-h-[340px] rounded-[8px] bg-card">
          <Text class="p-3 font-mono text-[11px] text-foreground" selectable>{report()}</Text>
        </Scroll>
        <BaseButton accessibilityLabel="Done" onPress={() => report.set("")} class="self-end h-7 px-3.5 rounded-[7px] bg-primary items-center justify-center focus-visible:ring-2 focus-visible:ring-ring">
          <Text class="text-[12px] font-medium text-primary-foreground">Done</Text>
        </BaseButton>
      </View>
    </View>
  );

  return (
    <View class="flex-1 bg-background" onLayout={(e) => {
      const w = Math.round(e.bounds.size.width);
      if (w > 0 && w !== rootWidth()) rootWidth.set(w);
    }}>
      {() => (isPhoneViewport() ? untracked(phoneLayout) : untracked(desktopLayout))}
      {() => (toast() ? (
        <View class="absolute bottom-[18px] left-4 right-4 items-center">
          <View class="max-w-full rounded-[9px] bg-foreground px-3.5 py-[9px]" accessibilityLabel="Message">
            <Text class="text-[12px] leading-[17px] text-center text-background">{toast()}</Text>
          </View>
        </View>
      ) : null)}
      {() => (report() ? untracked(reportSheet) : null)}
    </View>
  );
}

setFontScale(1);
mount(App);
