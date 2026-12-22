import { Canvas, computed, effect, Image, mount, cleanup, Scroll, signal, Text, untracked, View, type JSX } from "nsh";
import { Button as BaseButton, Input as BaseInput } from "nsh/base";
import { Application, currentWindow, windowState } from "nsh/desktop";
import {
  Alert,
  AppShell,
  applyOmarchyTheme,
  Icon,
  isLinuxRuntime,
  isPhoneViewport,
  KISO_APPEARANCE_PRESETS,
  loadBundledKisoFonts,
  Input,
  setKisoAppearance,
  Stepper,
  type NavItem,
} from "@momoi-labs/kiso-nsh";
import { autoHint, autoStatusHint, canonicalChord, clampQuakeCenter, DEFAULTS, FIXTURE_NOW, FIXTURE_THEMES, formatShortcutKeys, luminance, PAGES, quakeMinWidth, quakeWidth, recordShortcut, restoreDefaults, savedApp, screenSize, shortcutConflict, uiSwatches, searchHits, SECTIONS, sectionMatches, themeName, validTime, type AppSummary, type DesktopApp, type Group, type OmarchyTheme, type Requires, type Row as RowSpec, type Settings, type Value } from "./data";
import { bootState, FIXTURE_SNAPSHOT, loadAppSummary, loadDesktopApps, loadHostSnapshot, refreshHostSnapshot, type HostSnapshot } from "./host";
import { hostActions } from "./actions";
import { chooseMode, createBackend, type Gallery, type Message } from "./backend";
import { doctorReport, effectiveValue, NO_SCAN, pageWarning, rowDisabled, scanChecks, scanHost, TOGGLES, type Scan } from "./doctor";
import { palette, svg, type Draw } from "./drawing";
import manifest from "./nsh.json";
import { FIXTURE_GALLERY, PREVIEWS, ThemeStage, wallpaperImage, type PreviewProps } from "./previews";
import { createPreviewMotion } from "./preview-motion";
import { SectionIcon } from "./section-icons";
import { ActionButton, AppPicker, Card, CompactSelect, InlineSlider, KeyCaps, LiveCard, Recorder, Row, Segmented, ThemePicker, Toggle } from "./ui";

const arestaPreset = KISO_APPEARANCE_PRESETS.find((p) => p.id === "aresta");
if (arestaPreset) setKisoAppearance(arestaPreset.appearance);
setKisoAppearance({ visualStyle: "aresta" });

const sameValue = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);
const clock = () => (isLinuxRuntime() ? new Date() : new Date(FIXTURE_NOW));
const hhmm = (d: Date) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

export function App() {
  const snapshot = signal<HostSnapshot>(FIXTURE_SNAPSHOT);
  const settings = signal<Settings>({ ...DEFAULTS });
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
  const motion = createPreviewMotion(settings);
  const now = signal(clock());
  const checkedAt = signal(clock());
  const showPassed = signal(false);
  const apps = signal<DesktopApp[]>([]);
  const galleryExpanded = signal<number[]>([]);
  const gallery = signal<Gallery>(FIXTURE_GALLERY);
  const scan = signal<Scan>(NO_SCAN);
  const autoStatus = signal("");
  const toast = signal<Message | null>(null);

  void loadBundledKisoFonts().catch(() => undefined);
  void loadHostSnapshot().then((snap) => {
    const boot = bootState(snap, DEFAULTS);
    snapshot.set({ ...snap, themes: boot.themes });
    settings.set(boot.settings);
    styleArmed = true;
    if (snap.source === "host") void rescan();
  });

  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  const say = (message: Message) => {
    clearTimeout(toastTimer);
    toast.set(message);
    if (!message.details?.length) toastTimer = setTimeout(() => toast.set(null), 2600);
  };
  const actions = hostActions();
  const backend = actions.then((a) => createBackend(a, { say, rescan: () => void rescan() }));
  const persist = (before: Settings, next: Settings) =>
    void backend.then((b) => {
      const changed = Object.keys(next).filter((key) => !sameValue(before[key], next[key]));
      const mode = changed.filter((key) => key === "appearance_auto" || key === "appearance_mode");
      for (const key of changed) if (!mode.includes(key)) void b.change(next, key);
      if (mode.length) void b.applyMode(next, before);
    });
  const update = (next: Settings) => {
    const before = settings();
    settings.set(next);
    persist(before, next);
  };
  const firstWallpaper = () => gallery().sources.find((source) => source.detail === "from the theme")?.items[0]?.id ?? gallery().current;
  const loadGallery = async () => {
    if (snapshot().source !== "host") return;
    const next = await (await backend).gallery(activeTheme().name);
    if (sameValue(gallery(), next)) return;
    gallery.set(next);
    settings.set({ ...settings(), wallpaper_current: next.current });
  };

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

  const recheck = async () => {
    const b = await backend;
    if (b.busy()) return;
    const next = await loadHostSnapshot();
    const status = await b.autoStatus();
    if (b.busy()) return;
    const r = refreshHostSnapshot(snapshot(), settings(), next);
    if (!sameValue(snapshot(), r.snapshot)) snapshot.set(r.snapshot);
    if (!sameValue(settings(), r.settings)) settings.set(r.settings);
    autoStatus.set(status);
    now.set(clock());
    await loadGallery();
  };
  let scanning = 0;
  const rescan = async () => {
    const mine = ++scanning;
    await (await backend).idle();
    if (mine !== scanning) return;
    await recheck();
    if (snapshot().source === "host") {
      const found = await scanHost(await actions, settings(), !activeTheme().light);
      if (mine !== scanning) return;
      if (!sameValue(scan(), found)) scan.set(found);
    }
    checkedAt.set(clock());
  };
  if (isLinuxRuntime() && typeof setInterval === "function") {
    setInterval(() => now.set(clock()), 1000);
    setInterval(() => (snapshot().source === "host" ? void recheck() : undefined), 15000);
  }

  const cells = new Map(Object.keys(DEFAULTS).map((key) => [key, computed(() => settings()[key], { equals: sameValue })]));
  const get = (key: string) => (cells.get(key) ?? (() => settings()[key]))();
  const live = new Proxy({} as Settings, { get: (_, key) => get(String(key)) });
  const flag = (key: string) => get(key) === true;
  const num = (key: string) => Number(get(key) ?? 0);
  const str = (key: string) => String(get(key) ?? "");
  const effective = (key: string) => effectiveValue(scan(), settings(), key) ?? get(key);
  const win = currentWindow();
  const display = computed(() => screenSize(win.state()?.display?.bounds.size), { equals: (a, b) => a.width === b.width && a.height === b.height });
  const screen = () => ({ ...display(), consoleArea: Math.max(1, display().height - num("bar_height")) });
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
  if (isLinuxRuntime()) cleanup(Application.on("quit", () => (recording ? backend.then((b) => b.record(false)).then(() => undefined) : undefined)));
  effect(() => {
    if (windowState()?.focused === false) untracked(() => editing.set(""));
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
    untracked(() => (notice().text ? notice.set({ key: "", text: "" }) : undefined));
  });

  const themes = () => snapshot().themes;
  const themeById = (id: string): OmarchyTheme => themes().find((t) => t.id === id) ?? FIXTURE_THEMES.find((t) => t.id === id) ?? FIXTURE_THEMES[0];
  const mode = () => (flag("appearance_auto") ? "auto" : str("appearance_mode") === "dark" ? "dark" : "light");
  const activeTheme = computed(() => themeById(str("appearance_mode") === "dark" ? str("dark_theme") : str("light_theme")));

  effect(() => {
    const t = activeTheme();
    applyOmarchyTheme({ background: t.background, foreground: t.foreground, accent: t.accent, mode: t.light ? "light" : "dark" });
  });

  const go = (id: string) => {
    editing.set("");
    if (id === section()) return;
    back.set([...back(), section()]);
    forward.set([]);
    section.set(id);
  };
  const goBack = () => {
    const stack = back();
    if (!stack.length) return;
    editing.set("");
    forward.set([section(), ...forward()]);
    section.set(stack[stack.length - 1]);
    back.set(stack.slice(0, -1));
  };
  const goForward = () => {
    const stack = forward();
    if (!stack.length) return;
    editing.set("");
    back.set([...back(), section()]);
    section.set(stack[0]);
    forward.set(stack.slice(1));
  };

  const checks = computed(() => (snapshot().source === "host" ? scanChecks(scan()) : snapshot().checks));
  const issues = () => checks().filter((c) => c.level !== "ok");
  const hasErrors = () => issues().some((c) => c.level === "err");

  const requiresMet = (req: Requires | undefined): boolean => {
    if (!req) return true;
    if (typeof req === "string") return flag(req);
    if (req.plugin && !flag(req.plugin)) return false;
    if (req.flag && !flag(req.flag)) return false;
    if (req.authorization && !flag("authorization_enabled")) return false;
    return true;
  };

  const rowShown = (row: RowSpec) => {
    if (row.type === "schedule") return mode() === "auto";
    if (row.type === "time") return mode() === "auto" && str("appearance_auto_schedule") === "custom";
    if (row.unless && str(row.unless[0]) === row.unless[1]) return false;
    return true;
  };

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
    return mode() === "dark" ? "Always uses your dark theme" : "Always uses your light theme";
  });

  const themeList = (key: string) => {
    const dark = key === "dark_theme";
    const list = themes().filter((t) => t.light !== dark);
    const value = str(key);
    if (value && !list.some((t) => t.id === value)) list.push({ ...themeById(value), id: value, name: `${themeName(value)} (not readable)` });
    return list;
  };

  function resetShortcut(row: RowSpec, key: string) {
    const value = String(DEFAULTS[key] ?? "");
    const taken = value ? shortcutConflict(settings(), key, value) : null;
    if (taken) return notice.set({ key, text: `${formatShortcutKeys(value).join("+")} is already used by ${taken}, so ${row.label} kept its shortcut` });
    notice.set({ key: "", text: "" });
    set(key, value);
  }

  const atDefaults = () => {
    const now = settings();
    return (PAGES[section()] ?? []).every((key) => (key === "wallpaper_current" ? now[key] === firstWallpaper() : sameValue(now[key], DEFAULTS[key]))) && (section() !== "appearance" || now.appearance_mode === DEFAULTS.appearance_mode);
  };

  function restoreSection() {
    const r = restoreDefaults(settings(), section());
    update(section() === "wallpaper" ? { ...r.settings, wallpaper_current: firstWallpaper() } : r.settings);
    notice.set(r.held.length ? { key: "restore", text: `${r.held.map((b) => formatShortcutKeys(b).join("+")).join(", ")} ${r.held.length > 1 ? "are" : "is"} already in use, so ${r.held.length > 1 ? "those shortcuts were" : "that shortcut was"} not restored` } : { key: "", text: "" });
  }

  function shortcutControl(row: RowSpec, key: string, disabled: () => boolean) {
    const recording = computed(() => editing() === key && !disabled());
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
        }} class="rounded-[6px] focus-visible:ring-2 focus-visible:ring-ring">
          {() => {
            const keys = formatShortcutKeys(str(key));
            return keys.length ? <KeyCaps label={row.label} keys={keys} /> : <Text class="text-[13px] text-muted-foreground">None</Text>;
          }}
        </BaseButton>
        {() => modified() ? (
          <BaseButton accessibilityLabel={`Reset ${row.label}`} disabled={disabled()} onPress={() => resetShortcut(row, key)} class="h-5 w-5 rounded-full bg-secondary items-center justify-center">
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
      const photo = await b.addPhoto();
      if (photo) settings.set({ ...settings(), wallpaper_current: photo });
    } else {
      const folders = await b.addFolder();
      if (folders) settings.set({ ...settings(), wallpaper_folders: folders });
    }
    await loadGallery();
  }

  async function importSettings() {
    const next = await (await backend).importSettings();
    if (!next) return;
    settings.set({ ...settings(), ...next });
    if (next.appearance_auto !== true) await (await backend).applyMode(settings(), settings());
    await rescan();
  }

  async function copyReport() {
    const a = await actions;
    a.copy(doctorReport(scan(), manifest.version, hhmm(checkedAt()), a.home));
    say({ text: "Report copied" });
  }

  const turnOff = (toggles: string[]) => void backend.then((b) => b.turnOff([...new Set(toggles)]));

  function control(row: RowSpec, disabled: () => boolean): JSX.Element {
    const key = row.key ?? "";
    switch (row.type) {
      case "toggle":
        return <Toggle accessibilityLabel={row.label} checked={effective(key) === true} disabled={disabled()} onChange={(v) => set(key, v)} />;
      case "slider":
        if (key === "quake_width") return <InlineSlider accessibilityLabel={row.label} value={Math.round(quakeWidth(num(key), screen().width, screen().consoleArea))} text={num(key) <= 0 ? "Auto" : undefined} min={quakeMinWidth(screen().width)} max={row.max} step={row.step} unit={row.unit} disabled={disabled()} onChange={(v) => set(key, v)} />;
        return <InlineSlider accessibilityLabel={row.label} value={Number(effective(key) ?? 0)} min={row.min} max={row.max} step={row.step} unit={row.unit} disabled={disabled()} onChange={(v) => set(key, v)} />;
      case "stepper":
        return <Stepper accessibilityLabel={row.label} value={Number(effective(key) ?? 0)} min={row.min ?? 0} max={row.max ?? 100} unit={row.unit} disabled={disabled()} onChange={(v) => set(key, v)} />;
      case "segment":
      case "schedule":
        return <Segmented accessibilityLabel={row.label} value={String(effective(key) ?? "")} options={row.options ?? []} disabled={disabled()} onChange={(v) => set(key, v)} />;
      case "select":
        return <CompactSelect accessibilityLabel={row.label} value={str(key)} options={row.options ?? []} disabled={disabled()} onChange={(v) => set(key, v)} />;
      case "text":
      case "time":
        return (
          <View class={row.type === "time" ? "w-[96px]" : isPhoneViewport() ? "w-[200px] max-w-full" : "w-[220px] max-w-full"}>
            <Input accessibilityLabel={row.label} value={str(key)} placeholder={row.type === "time" ? "HH:mm" : undefined} invalid={row.type === "time" && !validTime(str(key))} disabled={disabled()} onChange={(v) => set(key, v)} />
          </View>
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
            accessibilityLabel="Appearance"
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
            current={themeList(key).find((t) => t.id === str(key)) ?? themeById(str(key))}
            footer={snapshot().source === "host" ? "~/.config/omarchy/themes" : "Built-in sample themes"}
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
      const n = themes().filter((t) => t.light !== dark).length;
      const missing = !themes().some((t) => t.id === str(row.key ?? ""));
      return missing ? `${themeName(str(row.key ?? ""))} is saved but its files are not readable here` : `${n} ${dark ? "dark" : "light"} theme(s) installed`;
    }
    if (row.type === "time" && !validTime(str(row.key ?? ""))) return "Use 24-hour HH:mm, like 07:00";
    if (row.type === "shortcut" && editing() === row.key) return shortcutError() || "Esc cancels. Backspace removes the shortcut.";
    if (row.type === "shortcut" && row.key && notice().key === row.key) return notice().text;
    if (row.type === "app") return saved().isDefault ? undefined : saved().detail;
    return row.hint;
  }

  function renderRow(row: RowSpec, groupDisabled: () => boolean): JSX.Element {
    if (row.type === "appearance_preview") return <AppearancePreview />;
    const disabled = () => groupDisabled() || !requiresMet(row.requires) || (row.key !== undefined && rowDisabled(scan(), row.key));
    const preview = PREVIEWS[row.type];
    if (preview) {
      const props = previewProps(disabled);
      return <View>{() => preview(props) as JSX.Element}</View>;
    }
    const item = control(row, disabled);
    return found(row, <Row title={row.label} hint={description(row)} hintDanger={row.type === "app" && saved().missing} disabled={disabled()} control={item} />);
  }

  function found(row: RowSpec, item: JSX.Element): JSX.Element {
    const marked = () => highlight() === `${section()}:${row.label}`;
    return <View class={marked() ? "rounded-[12px] bg-accent-surface" : ""} accessibilityLabel={marked() ? `Found: ${row.label}` : undefined}>{item}</View>;
  }

  function renderGroup(group: Group) {
    const unmet = () => !requiresMet(group.requires);
    if (group.inline) return <View class="flex-row justify-end gap-2">{group.rows.map((row) => found(row, control(row, unmet)))}</View>;
    const preview = group.rows.findIndex((row) => row.type in PREVIEWS);
    return (
      <View class="gap-2">
        {() => (group.warning && unmet() ? <Alert tone="warning" description={group.warning} /> : null)}
        {group.rows[0]?.type === "wallpaper_gallery" ? renderRow(group.rows[0], unmet) : <LiveCard title={group.title} note={group.note} items={group.rows.map((row, i) => ({ shown: () => rowShown(row), render: () => renderRow(row, unmet), undivided: i === preview }))} />}
      </View>
    );
  }

  const previewProps = (disabled: () => boolean): PreviewProps => ({
    s: live,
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
          const [red, orange, yellow, green, cyan, blue, magenta] = [...t.ansi, ...FIXTURE_THEMES[0].ansi].slice(0, 7);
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
                      <Text class="text-[9px] font-semibold" style={{ color: accentText }}>Apply</Text>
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
                    <Image src={wallpaperImage(t.light, str("wallpaper_current"))} class="absolute inset-0 w-full h-full" style={{ objectFit: "cover" }} />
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
                <Text class="text-[11px] font-semibold text-muted-foreground mr-0.5">UI</Text>
                {ui.map(([name, c]) => <View accessibilityLabel={name} class="h-5 w-5 rounded-[6px] border border-border" style={{ backgroundColor: c }} />)}
                <View class="w-px h-4 bg-border mx-1.5" />
                <Text class="text-[11px] font-semibold text-muted-foreground mr-0.5">ANSI</Text>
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
    const circle = (level: string, size: number) => (
      <View class={`rounded-full items-center justify-center shrink-0 ${level === "ok" ? "bg-success" : level === "warn" ? "bg-warning" : "bg-danger"}`} style={{ width: size, height: size }}>
        <Icon name={level === "ok" ? "check" : level === "warn" ? "alert-triangle" : "x"} size={Math.round(size * 0.5)} tone="inherit" class="tint-white" />
      </View>
    );
    return (
      <View class="gap-6">
        <Card
          rows={[
            <View class={`p-[18px] gap-4 ${isPhoneViewport() ? "flex-col" : "flex-row items-center"}`}>
              <View class="flex-row items-center gap-4 flex-1 min-w-0">
                {circle(status(), 46)}
                <View class="flex-1 min-w-0 gap-0.5">
                  <Text class="text-[16px] font-semibold text-foreground">{issues().length === 0 ? "Your system is ready" : issues().length === 1 ? "1 issue found" : `${issues().length} issues found`}</Text>
                  <Text class="text-[11px] text-muted-foreground">
                    {`${snapshot().source === "host" ? "" : "Sample checks (no host files read) · "}${issues().length === 0 ? `All ${passed().length}` : passed().length} checks passed${snapshot().source === "host" ? ` · Last checked today at ${hhmm(checkedAt())}` : ""}`}
                  </Text>
                </View>
              </View>
              <View class="flex-row flex-wrap gap-2 justify-end">
                <ActionButton label="Copy Report" onPress={() => void copyReport()} />
                <ActionButton label="Check Again" onPress={() => void rescan()} />
                {issues().some((c) => c.toggle) ? <ActionButton label="First Aid" primary onPress={() => turnOff(issues().flatMap((c) => c.toggle ?? []))} /> : null}
              </View>
            </View>,
          ]}
        />
        {issues().length ? (
          <Card
            title="Issues"
            rows={issues().map((c) => (
              <View class="min-h-[42px] py-2 px-3 flex-row items-center gap-3">
                {circle(c.level, 20)}
                <View class="flex-1 min-w-0 gap-0.5">
                  <Text class="text-[13px] text-foreground">{c.label}</Text>
                  <Text class="text-[11px] text-muted-foreground">{c.detail}</Text>
                </View>
                {c.toggle ? <ActionButton label={`Turn Off ${TOGGLES[c.toggle].label}`} onPress={() => turnOff([c.toggle ?? ""])} /> : null}
              </View>
            ))}
          />
        ) : null}
        <Card
          rows={[
            <BaseButton accessibilityLabel={`${passed().length} checks passed`} expanded={showPassed()} onPress={() => showPassed.set(!showPassed())} class="h-[42px] px-3 flex-row items-center gap-2">
              <Icon name={showPassed() ? "chevron-down" : "chevron-right"} size={13} tone="muted" />
              {circle("ok", 16)}
              <Text class="text-[13px] text-foreground">{`${passed().length} checks passed`}</Text>
            </BaseButton>,
            ...(showPassed()
              ? passed().map((c) => (
                  <View class="min-h-[36px] py-1.5 pl-9 pr-3 gap-0.5">
                    <Text class="text-[13px] text-foreground">{c.label}</Text>
                    <Text class="text-[11px] text-muted-foreground">{c.detail}</Text>
                  </View>
                ))
              : []),
          ]}
        />
        <Card
          title="Backup & Restore"
          rows={[
            <Row
              title="Settings file"
              hint="Export your Aresta settings and plugin choices to a file, or import them from one. Import keeps a copy of your current settings first."
              control={
                <View class="flex-row gap-2">
                  <ActionButton label="Export…" onPress={() => void backend.then((b) => b.exportSettings())} />
                  <ActionButton label="Import…" onPress={() => void importSettings()} />
                </View>
              }
            />,
          ]}
        />
      </View>
    );
  }

  const searchBox = (
    <View class="h-[30px] rounded-full bg-secondary border border-border px-2.5 flex-row items-center gap-2">
      <Icon name="search" size={13} tone="muted" />
      <BaseInput accessibilityLabel="Search" placeholder="Search" value={query()} onChange={(e) => query.set(e.value)} class="flex-1 h-[26px] bg-transparent text-[13px] text-foreground placeholder:text-muted-foreground" />
    </View>
  );

  const searchResults = () => (
    <View class="gap-1">
      {visibleSections().length === 0 && hits().length === 0 ? <Text class="px-2 text-[11px] text-muted-foreground">{`No settings match "${query()}"`}</Text> : null}
      {hits().length ? (
        <View class="gap-0.5" accessibilityLabel="Search results">
          {hits().map((h) => (
            <BaseButton
              accessibilityLabel={`${h.label} in ${h.sectionName}`}
              onPress={() => {
                query.set("");
                go(h.section);
                highlight.set(`${h.section}:${h.label}`);
              }}
              class="min-h-[30px] px-2 py-1 rounded-[8px] hover:bg-secondary gap-0"
            >
              <Text class="text-[13px] text-foreground truncate">{h.label}</Text>
              <Text class="text-[11px] text-muted-foreground truncate">{h.sectionName}</Text>
            </BaseButton>
          ))}
          <View class="mx-2 my-1 h-px bg-border" />
        </View>
      ) : null}
    </View>
  );

  const navButton = (s: (typeof SECTIONS)[number]) => {
    const active = () => section() === s.id;
    const badge = () => s.id === "doctor" && issues().length > 0;
    return (
      <BaseButton accessibilityLabel={s.name} selected={active()} onPress={() => go(s.id)} class={`h-[34px] rounded-[10px] px-2 flex-row items-center gap-[9px] ${active() ? "bg-primary" : "hover:bg-secondary"}`}>
        <SectionIcon id={s.id} />
        <Text class={`flex-1 text-[13px] truncate ${active() ? "text-primary-foreground" : "text-foreground"}`}>{s.name}</Text>
        {() => badge() ? (
          <View class={`h-[18px] min-w-[18px] px-1.5 rounded-full items-center justify-center ${active() ? "bg-primary-foreground" : ""}`} style={active() ? undefined : { backgroundColor: activeTheme().light ? "#c97400" : "#e08600" }}>
            <Text class={`text-[11px] font-bold tabular-nums ${active() ? "text-primary" : "text-white"}`}>{String(issues().length)}</Text>
          </View>
        ) : null}
      </BaseButton>
    );
  };

  const sidebar = () => (
    <View class="m-2 mr-0 rounded-[15px] bg-sidebar border border-border pt-[11px] overflow-hidden" style={{ width: Math.max(232, Math.round(rootWidth() * 0.276)) }} accessibilityLabel="Sections">
      <View class="px-[9px] pb-3">{searchBox}</View>
      <Scroll class="flex-1">
        <View class="px-[9px] pb-3">
          {() => searchResults()}
          {[1, 2, 3].map((block) => () => {
            const list = visibleSections().filter((s) => s.block === block);
            return list.length ? untracked(() => <View class={block > 1 ? "mt-4" : ""}>{list.map(navButton)}</View>) : null;
          })}
        </View>
      </Scroll>
    </View>
  );

  const header = (
    <View class="flex-row items-center min-w-0">
      <View class="w-[72px] h-8 rounded-full bg-card border border-border flex-row items-center">
        <BaseButton accessibilityLabel="Back" disabled={back().length === 0} onPress={goBack} class="flex-1 h-full items-center justify-center rounded-l-full disabled:opacity-35">
          <Icon name="chevron-left" size={15} tone="foreground" />
        </BaseButton>
        <BaseButton accessibilityLabel="Forward" disabled={forward().length === 0} onPress={goForward} class="flex-1 h-full items-center justify-center rounded-r-full disabled:opacity-35">
          <Icon name="chevron-right" size={15} tone="foreground" />
        </BaseButton>
      </View>
      <Text class="ml-3 text-[15px] font-bold text-foreground truncate">{current().name}</Text>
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
          <View class="-mb-px flex-row items-center justify-center gap-1.5">
            <Canvas class="h-3.5 w-3.5" draw={drawWarning} />
            <Text class="text-[11px] text-muted-foreground">{warning()}</Text>
            <BaseButton accessibilityLabel="Details" onPress={() => go("doctor")}>
              <Text class="text-[11px] text-primary">Details…</Text>
            </BaseButton>
          </View>
        ) : null}
        {(SECTIONS.find((s) => s.id === id) ?? SECTIONS[0]).groups.map((g) => renderGroup(g))}
        {() => (notice().key === "restore" ? <Alert tone="warning" description={notice().text} /> : null)}
        <View class="flex-row justify-end">
          <ActionButton label="Restore Defaults" disabled={atDefaults()} onPress={restoreSection} />
        </View>
      </View>
    );

  const content = () => (
    <View class={isPhoneViewport() ? "w-full p-4" : "w-full pl-2 pr-6 pt-0 pb-6"}>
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
      sidebarHeader={<View class="gap-2 pb-2">{searchBox}{() => searchResults()}</View>}
      headerStart={header}
      accessibilityLabel="Aresta Settings"
    >
      <Scroll class="flex-1">{content()}</Scroll>
    </AppShell>
  );

  const desktopLayout = () => (
    <View class="flex-1 flex-row" accessibilityLabel="Aresta Settings">
      {sidebar()}
      <View class="flex-1 min-w-0">
        <View class="h-[54px] pl-2 pr-4 pb-0.5 justify-center">{header}</View>
        <Scroll class="flex-1">{content()}</Scroll>
      </View>
    </View>
  );

  return (
    <View class="flex-1 bg-background" onLayout={(e) => {
      const w = Math.round(e.bounds.size.width);
      if (w > 0 && w !== rootWidth()) rootWidth.set(w);
    }}>
      {() => (isPhoneViewport() ? untracked(phoneLayout) : untracked(desktopLayout))}
      {() => {
        const message = toast();
        return message ? (
          <View class="absolute bottom-6 self-center">
            <View class="max-w-[560px] rounded-[12px] bg-popover border border-border px-4 py-2.5 gap-1.5" accessibilityLabel="Message">
              <Text class="text-[13px] text-foreground">{message.text}</Text>
              {(message.details ?? []).map((detail) => <Text class="text-[11px] text-muted-foreground">{detail}</Text>)}
              {message.details?.length ? (
                <View class="items-end">
                  <ActionButton label="Dismiss" onPress={() => toast.set(null)} />
                </View>
              ) : null}
            </View>
          </View>
        ) : null;
      }}
    </View>
  );
}

mount(App);
