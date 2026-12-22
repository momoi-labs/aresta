import { computed, effect, Image, mount, Scroll, signal, Text, untracked, View, windowSize, type JSX } from "nsh";
import { Button as BaseButton, Input as BaseInput } from "nsh/base";
import {
  Alert,
  AppShell,
  applyOmarchyTheme,
  Icon,
  isLinuxRuntime,
  isPhoneViewport,
  KbdGroup,
  KISO_APPEARANCE_PRESETS,
  loadBundledKisoFonts,
  Input,
  setKisoAppearance,
  Stepper,
  type NavItem,
} from "@momoi-labs/kiso-nsh";
import { autoHint, canonicalChord, clampQuakeCenter, DEFAULTS, FIXTURE_NOW, FIXTURE_THEMES, formatShortcutKeys, luminance, normalizeChord, QUAKE_SCREEN, quakeMinWidth, quakeWidth, restoreDefaults, shortcutConflict, uiSwatches, searchHits, SECTIONS, sectionMatches, themeName, validTime, type Group, type OmarchyTheme, type Requires, type Row as RowSpec, type Settings } from "./data";
import { bootState, FIXTURE_SNAPSHOT, loadHostSnapshot, refreshHostSnapshot, type HostSnapshot } from "./host";
import { PREVIEWS, wallpaperImage } from "./previews";
import { SectionIcon } from "./section-icons";
import { ActionButton, Card, CompactSelect, InlineSlider, Recorder, Row, Segmented, ThemePicker, Toggle } from "./ui";

const arestaPreset = KISO_APPEARANCE_PRESETS.find((p) => p.id === "aresta");
if (arestaPreset) setKisoAppearance(arestaPreset.appearance);
setKisoAppearance({ visualStyle: "aresta" });

const READ_ONLY = "Unavailable in read-only preview mode";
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
  const tick = signal(1);
  const animDark = signal(false);
  const stage = signal({ width: 0, height: 0 });
  const rootWidth = signal(1040);
  const shortcutError = signal("");
  const notice = signal<{ key: string; text: string }>({ key: "", text: "" });
  let anim: ReturnType<typeof setInterval> | undefined;
  function stopAnimation() {
    if (anim) clearInterval(anim);
    anim = undefined;
    if (tick() !== 1) tick.set(1);
  }
  function play() {
    if (!flag("transitions_enabled")) return;
    stopAnimation();
    const katana = str("transitions_style") === "katana";
    const duration = katana ? 600 : 840;
    const started = Date.now();
    animDark.set(!animDark());
    tick.set(0);
    anim = setInterval(() => {
      const t = Math.min(1, (Date.now() - started) / duration);
      tick.set(katana ? t : 1 - (1 - t) ** 3);
      if (t >= 1) stopAnimation();
    }, 16);
  }
  const now = signal(clock());
  const checkedAt = signal(clock());
  const showPassed = signal(false);
  const showAllWallpapers = signal(false);

  void loadBundledKisoFonts().catch(() => undefined);
  void loadHostSnapshot().then((snap) => {
    const boot = bootState(snap, DEFAULTS);
    snapshot.set({ ...snap, themes: boot.themes });
    settings.set(boot.settings);
    styleArmed = true;
  });

  const recheck = () =>
    loadHostSnapshot().then((next) => {
      const r = refreshHostSnapshot(snapshot(), settings(), next);
      snapshot.set(r.snapshot);
      settings.set(r.settings);
      now.set(clock());
      checkedAt.set(clock());
    });
  if (isLinuxRuntime() && typeof setInterval === "function") setInterval(() => (snapshot().source === "host" ? void recheck() : now.set(clock())), 15000);

  const get = (key: string) => settings()[key];
  const flag = (key: string) => get(key) === true;
  const num = (key: string) => Number(get(key) ?? 0);
  const str = (key: string) => String(get(key) ?? "");
  const screen = () => {
    const size = windowSize();
    const width = Math.max(1, Math.round(size?.width || QUAKE_SCREEN.width));
    const height = Math.max(1, Math.round(size?.height || QUAKE_SCREEN.height));
    return { width, height, consoleArea: Math.max(1, height - num("bar_height")) };
  };
  const set = (key: string, value: string | number | boolean) => {
    const next = { ...settings(), [key]: value };
    const sc = screen();
    settings.set(key === "quake_width" ? clampQuakeCenter(next, sc.width, sc.consoleArea) : next);
  };
  let styleArmed = false;
  let lastStyle = "";
  effect(() => {
    const enabled = flag("transitions_enabled");
    const style = str("transitions_style");
    untracked(() => {
      if (!enabled) stopAnimation();
      else if (styleArmed && style !== lastStyle) play();
      lastStyle = style;
    });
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
    forward.set([section(), ...forward()]);
    section.set(stack[stack.length - 1]);
    back.set(stack.slice(0, -1));
  };
  const goForward = () => {
    const stack = forward();
    if (!stack.length) return;
    back.set([...back(), section()]);
    section.set(stack[0]);
    forward.set(stack.slice(1));
  };

  const issues = () => snapshot().checks.filter((c) => c.level !== "ok");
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
      badgeTone: s.id === "doctor" ? (hasErrors() ? "danger" : "warning") : undefined,
    })),
  );

  const appearanceHint = () => {
    if (mode() === "auto") return autoHint(settings(), now());
    return mode() === "dark" ? "Always uses your dark theme" : "Always uses your light theme";
  };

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

  function restoreSection() {
    const r = restoreDefaults(settings(), section());
    settings.set(r.settings);
    notice.set(r.held.length ? { key: "restore", text: `${r.held.map((b) => formatShortcutKeys(b).join("+")).join(", ")} ${r.held.length > 1 ? "are" : "is"} already in use, so ${r.held.length > 1 ? "those shortcuts were" : "that shortcut was"} not restored` } : { key: "", text: "" });
  }

  function shortcutControl(row: RowSpec, key: string, disabled: boolean) {
    const keys = formatShortcutKeys(str(key));
    const modified = (canonicalChord(str(key)) ?? str(key)) !== (canonicalChord(String(DEFAULTS[key] ?? "")) ?? String(DEFAULTS[key] ?? ""));
    if (editing() === key && !disabled)
      return (
        <Recorder
          label={row.label}
          value=""
          error={shortcutError()}
          onCommit={(v) => {
            if (!v.trim()) {
              set(key, "");
              shortcutError.set("");
              editing.set("");
              return;
            }
            const n = normalizeChord(v);
            if ("error" in n) return shortcutError.set(n.error);
            const taken = shortcutConflict(settings(), key, n.chord);
            if (taken) return shortcutError.set(`${formatShortcutKeys(n.chord).join("+")} is already used by ${taken}`);
            set(key, n.chord);
            shortcutError.set("");
            editing.set("");
          }}
          onCancel={() => {
            shortcutError.set("");
            editing.set("");
          }}
        />
      );
    return (
      <View class="flex-row items-center gap-1.5">
        <BaseButton accessibilityLabel={`Edit ${row.label}`} disabled={disabled} onPress={() => {
          shortcutError.set("");
          notice.set({ key: "", text: "" });
          editing.set(key);
        }} class="rounded-[6px] focus-visible:ring-2 focus-visible:ring-ring">
          {keys.length ? <KbdGroup accessibilityLabel={`${row.label}: ${keys.join("+")}`} keys={keys} /> : <Text class="text-[13px] text-muted-foreground">None</Text>}
        </BaseButton>
        {modified ? (
          <BaseButton accessibilityLabel={`Reset ${row.label}`} disabled={disabled} onPress={() => resetShortcut(row, key)} class="h-5 w-5 rounded-full bg-secondary items-center justify-center">
            <Icon name="rotate-ccw" size={11} tone="muted" />
          </BaseButton>
        ) : null}
      </View>
    );
  }

  function control(row: RowSpec, disabled: boolean): JSX.Element {
    const key = row.key ?? "";
    switch (row.type) {
      case "toggle":
        return <Toggle accessibilityLabel={row.label} checked={flag(key)} disabled={disabled} onChange={(v) => set(key, v)} />;
      case "slider":
        if (key === "quake_width") return <InlineSlider accessibilityLabel={row.label} value={Math.round(quakeWidth(num(key), screen().width, screen().consoleArea))} text={num(key) <= 0 ? "Auto" : undefined} min={quakeMinWidth(screen().width)} max={row.max} step={row.step} unit={row.unit} disabled={disabled} onChange={(v) => set(key, v)} />;
        return <InlineSlider accessibilityLabel={row.label} value={num(key)} min={row.min} max={row.max} step={row.step} unit={row.unit} disabled={disabled} onChange={(v) => set(key, v)} />;
      case "stepper":
        return <Stepper accessibilityLabel={row.label} value={num(key)} min={row.min ?? 0} max={row.max ?? 100} unit={row.unit} disabled={disabled} onChange={(v) => set(key, v)} />;
      case "segment":
      case "schedule":
        return <Segmented accessibilityLabel={row.label} value={str(key)} options={row.options ?? []} disabled={disabled} onChange={(v) => set(key, v)} />;
      case "select":
        return <CompactSelect accessibilityLabel={row.label} value={str(key)} options={row.options ?? []} disabled={disabled} onChange={(v) => set(key, v)} />;
      case "text":
      case "time":
        return (
          <View class={row.type === "time" ? "w-[96px]" : isPhoneViewport() ? "w-[200px] max-w-full" : "w-[220px] max-w-full"}>
            <Input accessibilityLabel={row.label} value={str(key)} placeholder={row.type === "time" ? "HH:mm" : row.placeholder} invalid={row.type === "time" && !validTime(str(key))} disabled={disabled} onChange={(v) => set(key, v)} />
          </View>
        );
      case "shortcut":
        return shortcutControl(row, key, disabled);
      case "omarchy":
        return (
          <View class="flex-row items-center gap-1.5 opacity-60">
            <View class="h-[18px] px-1.5 rounded-[6px] bg-secondary items-center justify-center">
              <Text class="text-[11px] text-muted-foreground">Omarchy</Text>
            </View>
            <KbdGroup accessibilityLabel={`${row.label}: ${(row.keys ?? []).join("+")}`} keys={row.keys ?? []} />
          </View>
        );
      case "button":
        return <ActionButton label={row.button ?? row.label} disabled onPress={() => undefined} />;
      case "appearance":
        return (
          <Segmented
            accessibilityLabel="Appearance"
            value={mode()}
            options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }, { value: "auto", label: "Auto" }]}
            onChange={(v) => settings.set({ ...settings(), appearance_auto: v === "auto", appearance_mode: v === "auto" ? str("appearance_mode") : v })}
          />
        );
      case "theme": {
        const list = themeList(key);
        return (
          <ThemePicker
            label={row.label}
            value={str(key)}
            themes={list}
            current={list.find((t) => t.id === str(key)) ?? themeById(str(key))}
            footer={snapshot().source === "host" ? "~/.config/omarchy/themes" : "Built-in sample themes"}
            onChange={(id) => set(key, id)}
          />
        );
      }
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
    if (row.type === "button") return `${row.hint ? `${row.hint}. ` : ""}${READ_ONLY}`;
    if (row.type === "shortcut" && editing() === row.key) return shortcutError() || "Esc cancels. Backspace removes the shortcut.";
    if (row.type === "shortcut" && row.key && notice().key === row.key) return notice().text;
    return row.hint;
  }

  function renderRow(row: RowSpec, groupDisabled: boolean): JSX.Element {
    if (row.type === "appearance_preview") return <AppearancePreview />;
    const disabled = groupDisabled || !requiresMet(row.requires);
    const preview = PREVIEWS[row.type];
    if (preview) return preview({ s: settings(), t: activeTheme(), themes: themes(), disabled, set, tick: tick(), play, dark: animDark(), stage: stage(), screen: screen(), onStage: (v) => (v.width !== stage().width || v.height !== stage().height ? stage.set(v) : undefined), showAll: showAllWallpapers(), toggleAll: () => showAllWallpapers.set(!showAllWallpapers()) }) as JSX.Element;
    const item = <Row title={row.label} hint={description(row)} disabled={disabled} control={control(row, disabled)} />;
    return highlight() === `${section()}:${row.label}` ? <View class="rounded-[12px] bg-accent-surface" accessibilityLabel={`Found: ${row.label}`}>{item}</View> : item;
  }

  function renderGroup(group: Group) {
    const met = requiresMet(group.requires);
    return (
      <View class="gap-2">
        {group.warning && !met ? <Alert tone="warning" description={group.warning} /> : null}
        {group.rows[0]?.type === "wallpaper_gallery" ? renderRow(group.rows[0], !met) : <Card title={group.title} note={group.note} rows={group.rows.filter(rowShown).map((row) => renderRow(row, !met))} />}
      </View>
    );
  }

  function AppearancePreview() {
    return (
      <View class="p-3 gap-3">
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
          const terminal = (
            <View class={`rounded-[10px] overflow-hidden border border-black/10 ${phone ? "w-full" : "absolute"}`} style={phone ? { backgroundColor: t.background } : { left: 22, top: 18, width: "56%", backgroundColor: t.background }}>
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
          const themeWindow = (
            <View class={`rounded-[10px] overflow-hidden border border-black/10 ${phone ? "w-full" : "absolute"}`} style={phone ? { backgroundColor: t.background } : { right: 20, top: 34, width: "45%", backgroundColor: t.background }}>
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
            <View class="gap-3">
              <View class={`rounded-[10px] border border-border overflow-hidden ${phone ? "p-3 gap-3" : "h-[236px]"}`} accessibilityLabel="Theme preview">
                <Image src={wallpaperImage(t.light, str("wallpaper_current"))} class="absolute inset-0 w-full h-full" style={{ objectFit: "cover" }} />
                {terminal}
                {themeWindow}
                <View class={`${phone ? "self-start" : "absolute"} h-[22px] px-2 rounded-full flex-row items-center gap-1.5 ${t.light ? "bg-white/75" : "bg-black/55"}`} style={phone ? undefined : { left: 14, bottom: 12 }}>
                  <View class="w-2 h-2 rounded-full" style={{ backgroundColor: t.accent }} />
                  <Text class={`text-[11px] ${t.light ? "text-black" : "text-white"}`}>{`${t.name} · ${t.light ? "Light" : "Dark"}`}</Text>
                </View>
              </View>
              <View class="flex-row items-center gap-1.5 flex-wrap">
                <Text class="text-[11px] text-muted-foreground">UI</Text>
                {ui.map(([name, c]) => <View accessibilityLabel={name} class="h-[18px] w-[18px] rounded-[5px] border border-border" style={{ backgroundColor: c }} />)}
                <View class="w-px h-4 bg-border mx-1" />
                <Text class="text-[11px] text-muted-foreground">ANSI</Text>
                {[red, orange, yellow, green, cyan, blue, magenta].map((c, i) => <View accessibilityLabel={ansiNames[i]} class="h-[18px] w-[18px] rounded-[5px]" style={{ backgroundColor: c }} />)}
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
    const passed = () => snapshot().checks.filter((c) => c.level === "ok");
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
                  <Text class="text-[16px] font-semibold text-foreground">{issues().length === 0 ? "Your system is ready" : `${issues().length} issue(s) found`}</Text>
                  <Text class="text-[11px] text-muted-foreground">
                    {`${snapshot().source === "host" ? "" : "Sample checks (no host files read) · "}${issues().length === 0 ? `All ${passed().length}` : passed().length} checks passed${snapshot().source === "host" ? ` · Last checked today at ${hhmm(checkedAt())}` : ""}`}
                  </Text>
                </View>
              </View>
              <View class="flex-row flex-wrap gap-2 justify-end">
                <ActionButton label="Copy Report" disabled onPress={() => undefined} />
                <ActionButton label="Check Again" onPress={() => void recheck()} />
                {issues().length ? <ActionButton label="First Aid" primary disabled onPress={() => undefined} /> : null}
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
                <Text class="text-[11px] text-muted-foreground">{c.level}</Text>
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
              hint={`Export your Aresta settings and plugin choices to a file, or import them from one. Import keeps a copy of your current settings first. ${READ_ONLY}.`}
              control={
                <View class="flex-row gap-2">
                  <ActionButton label="Export…" disabled onPress={() => undefined} />
                  <ActionButton label="Import…" disabled onPress={() => undefined} />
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
    const badge = s.id === "doctor" && issues().length > 0;
    return (
      <BaseButton accessibilityLabel={s.name} selected={active()} onPress={() => go(s.id)} class={`h-[34px] rounded-[10px] px-2 flex-row items-center gap-[9px] ${active() ? "bg-primary" : "hover:bg-secondary"}`}>
        <SectionIcon id={s.id} />
        <Text class={`flex-1 text-[13px] truncate ${active() ? "text-primary-foreground" : "text-foreground"}`}>{s.name}</Text>
        {badge ? (
          <View class={`h-[18px] min-w-[18px] px-1.5 rounded-full items-center justify-center ${active() ? "bg-primary-foreground" : hasErrors() ? "bg-danger" : "bg-warning"}`}>
            <Text class={`text-[11px] font-bold tabular-nums ${active() ? "text-primary" : "text-white"}`}>{String(issues().length)}</Text>
          </View>
        ) : null}
      </BaseButton>
    );
  };

  const sidebar = () => (
    <View class="m-2 mr-0 rounded-[15px] bg-sidebar border border-border pt-3 overflow-hidden" style={{ width: Math.max(232, Math.round(rootWidth() * 0.276)) }} accessibilityLabel="Sections">
      <View class="px-3 pb-3">{searchBox}</View>
      <Scroll class="flex-1">
        <View class="px-2 pb-3">
          {searchResults()}
          {[1, 2, 3].map((block) => {
            const list = visibleSections().filter((s) => s.block === block);
            return list.length ? <View class={`gap-0.5 ${block > 1 ? "mt-4" : ""}`}>{list.map(navButton)}</View> : null;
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

  const content = () => (
    <View class={isPhoneViewport() ? "w-full p-4" : "w-full pl-2 pr-6 pt-0 pb-6"}>
    <View class="w-full max-w-[720px] gap-6">
      {section() === "doctor" ? (
        <DoctorPage />
      ) : (
        <View class="gap-6">
          {current().groups.map((g) => renderGroup(g))}
          {notice().key === "restore" ? <Alert tone="warning" description={notice().text} /> : null}
          <View class="flex-row justify-end">
            <ActionButton label="Restore Defaults" onPress={restoreSection} />
          </View>
        </View>
      )}
    </View>
    </View>
  );

  return (
    <View class="flex-1 bg-background" onLayout={(e) => {
      const w = Math.round(e.bounds.size.width);
      if (w > 0 && w !== rootWidth()) rootWidth.set(w);
    }}>
      {() =>
        isPhoneViewport() ? (
          <AppShell
            navItems={navItems()}
            activeNavId={section()}
            onSelectNav={go}
            sidebarHeader={<View class="gap-2 pb-2">{searchBox}{searchResults()}</View>}
            headerStart={header}
            accessibilityLabel="Aresta Settings"
          >
            <Scroll class="flex-1">{content()}</Scroll>
          </AppShell>
        ) : (
          <View class="flex-1 flex-row" accessibilityLabel="Aresta Settings">
            {sidebar()}
            <View class="flex-1 min-w-0">
              <View class="h-[54px] px-4 justify-center">{header}</View>
              <Scroll class="flex-1">{content()}</Scroll>
            </View>
          </View>
        )
      }
    </View>
  );
}

mount(App);
