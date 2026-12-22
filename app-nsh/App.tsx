import { computed, effect, mount, Scroll, signal, Text, View } from "nsh";
import {
  Alert,
  AppShell,
  applyOmarchyTheme,
  Badge,
  Button,
  IconButton,
  Input,
  isPhoneViewport,
  KbdGroup,
  KISO_APPEARANCE_PRESETS,
  loadBundledKisoFonts,
  RadioGroup,
  Select,
  SettingsRow,
  SettingsSection,
  setKisoAppearance,
  Slider,
  Stepper,
  Switch,
  type NavItem,
} from "@momoi-labs/kiso-nsh";
import { DEFAULTS, FIXTURE_THEMES, formatShortcutKeys, lightness, SECTIONS, sectionMatches, type Group, type OmarchyTheme, type Requires, type Row, type Settings } from "./data";
import { bootState, FIXTURE_SNAPSHOT, loadHostSnapshot, type HostSnapshot } from "./host";
import { SectionIcon } from "./section-icons";

const arestaPreset = KISO_APPEARANCE_PRESETS.find((p) => p.id === "aresta");
if (arestaPreset) setKisoAppearance(arestaPreset.appearance);
setKisoAppearance({ visualStyle: "aresta" });

const APPEARANCE_KEYS = ["appearance_auto", "appearance_mode", "light_theme", "dark_theme", "panels_translucent", "panels_blur", "panels_opacity", "panels_align_right"];

export function App() {
  const snapshot = signal<HostSnapshot>(FIXTURE_SNAPSHOT);
  const settings = signal<Settings>({ ...DEFAULTS });
  const section = signal("appearance");
  const back = signal<string[]>([]);
  const forward = signal<string[]>([]);
  const query = signal("");
  const fonts = signal("");

  void loadBundledKisoFonts().then((names) => fonts.set(names.join(", ")), () => fonts.set(""));
  void loadHostSnapshot().then((snap) => {
    const boot = bootState(snap, DEFAULTS);
    snapshot.set({ ...snap, themes: boot.themes });
    settings.set(boot.settings);
  });

  const get = (key: string) => settings()[key];
  const flag = (key: string) => get(key) === true;
  const num = (key: string) => Number(get(key) ?? 0);
  const str = (key: string) => String(get(key) ?? "");
  const set = (key: string, value: string | number | boolean) => settings.set({ ...settings(), [key]: value });

  const themes = () => snapshot().themes;
  const themeById = (id: string): OmarchyTheme => themes().find((t) => t.id === id) ?? FIXTURE_THEMES.find((t) => t.id === id) ?? FIXTURE_THEMES[0];
  const mode = () => (flag("appearance_auto") ? "auto" : str("appearance_mode") === "dark" ? "dark" : "light");
  const activeTheme = computed(() => themeById(str("appearance_mode") === "dark" ? str("dark_theme") : str("light_theme")));

  effect(() => {
    const t = activeTheme();
    applyOmarchyTheme({ background: t.background, foreground: t.foreground, accent: t.accent, mode: t.light ? "light" : "dark" });
  });

  const go = (id: string) => {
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

  const navItems = computed<NavItem[]>(() =>
    SECTIONS.filter((s) => sectionMatches(s, query())).map((s) => ({
      id: s.id,
      label: s.name,
      iconElement: <SectionIcon id={s.id} />,
      group: s.block === 1 ? undefined : s.block === 2 ? " " : "  ",
      badge: s.id === "doctor" && issues().length > 0 ? String(issues().length) : undefined,
      badgeTone: s.id === "doctor" ? (hasErrors() ? "danger" : "warning") : undefined,
    })),
  );

  const current = () => SECTIONS.find((s) => s.id === section()) ?? SECTIONS[0];

  const requiresMet = (req: Requires | undefined): boolean => {
    if (!req) return true;
    if (typeof req === "string") return flag(req);
    if (req.plugin && !flag(req.plugin)) return false;
    if (req.flag && !flag(req.flag)) return false;
    if (req.authorization && !flag("authorization_enabled")) return false;
    return true;
  };

  const rowShown = (row: Row) => {
    if (row.type === "schedule") return mode() === "auto";
    if (row.type === "time") return mode() === "auto" && str("appearance_auto_schedule") === "custom";
    return true;
  };

  const appearanceHint = () => {
    if (mode() === "auto") {
      return str("appearance_auto_schedule") === "custom"
        ? `Switches to Dark today at ${str("appearance_auto_dark")}`
        : "Switches to Dark today at sunset";
    }
    return mode() === "dark" ? "Always uses your dark theme" : "Always uses your light theme";
  };

  function control(row: Row, disabled: boolean) {
    const key = row.key ?? "";
    switch (row.type) {
      case "toggle":
        return <Switch accessibilityLabel={row.label} checked={flag(key)} disabled={disabled} onChange={(v) => set(key, v)} />;
      case "slider":
        return (
          <View class="w-[220px] max-w-full">
            <Slider accessibilityLabel={row.label} value={num(key)} min={row.min} max={row.max} step={row.step} unit={row.unit} showValue disabled={disabled} onChange={(v) => set(key, v)} />
          </View>
        );
      case "stepper":
        return <Stepper accessibilityLabel={row.label} value={num(key)} min={row.min ?? 0} max={row.max ?? 100} unit={row.unit} disabled={disabled} onChange={(v) => set(key, v)} />;
      case "segment":
      case "schedule":
        return (
          <View class={row.type === "schedule" ? (isPhoneViewport() ? "w-[240px] max-w-full" : "w-[260px] max-w-full") : "max-w-full"}>
            <RadioGroup accessibilityLabel={row.label} variant="segmented" orientation="horizontal" value={str(key)} options={(row.options ?? []).map((o) => ({ ...o, disabled }))} onChange={(v) => set(key, v)} />
          </View>
        );
      case "select":
        return (
          <View class="w-[180px]">
            <Select accessibilityLabel={row.label} value={str(key)} options={row.options ?? []} disabled={disabled} onChange={(v) => v && set(key, v)} />
          </View>
        );
      case "text":
      case "time":
        return (
          <View class={row.type === "time" ? "w-[96px]" : "w-[220px] max-w-full"}>
            <Input accessibilityLabel={row.label} value={str(key)} disabled={disabled} onChange={(v) => set(key, v)} />
          </View>
        );
      case "shortcut":
        return <KbdGroup accessibilityLabel={`${row.label}: ${formatShortcutKeys(str(key)).join("+")}`} keys={formatShortcutKeys(str(key))} />;
      case "omarchy":
        return <KbdGroup accessibilityLabel={`${row.label}: ${(row.keys ?? []).join("+")}`} keys={row.keys ?? []} />;
      case "button":
        return <Button size="sm" variant="secondary" label={row.button ?? row.label} disabled={disabled} onPress={() => undefined} />;
      case "info":
        return <Badge tone="neutral">{activeTheme().name}</Badge>;
      case "appearance":
        return (
          <RadioGroup
            accessibilityLabel="Appearance"
            variant="segmented"
            orientation="horizontal"
            value={mode()}
            options={[{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }, { value: "auto", label: "Auto" }]}
            onChange={(v) => settings.set({ ...settings(), appearance_auto: v === "auto", appearance_mode: v === "auto" ? str("appearance_mode") : v })}
          />
        );
      case "theme": {
        const dark = key === "dark_theme";
        const list = themes().filter((t) => t.light !== dark);
        return (
          <View class="w-[200px]">
            <Select accessibilityLabel={row.label} value={str(key)} options={list.map((t) => ({ value: t.id, label: t.name }))} onChange={(v) => v && set(key, v)} />
          </View>
        );
      }
      default:
        return <View />;
    }
  }

  function description(row: Row): string | undefined {
    if (row.type === "appearance") return appearanceHint();
    if (row.type === "theme") {
      const dark = row.key === "dark_theme";
      const n = themes().filter((t) => t.light !== dark).length;
      return `${n} ${dark ? "dark" : "light"} theme(s) installed`;
    }
    return row.hint;
  }

  function renderRow(row: Row, groupDisabled: boolean) {
    if (row.type === "appearance_preview") return <AppearancePreview />;
    const disabled = groupDisabled || !requiresMet(row.requires);
    return <SettingsRow title={row.label} description={description(row)} disabled={disabled} control={control(row, disabled)} />;
  }

  function renderGroup(group: Group, index: number) {
    const met = requiresMet(group.requires);
    return (
      <View class="gap-2">
        {group.warning && !met ? <Alert tone="warning" description={group.warning} /> : null}
        <SettingsSection title={group.title ?? (index === 0 ? current().name : "")} note={group.note}>
          {group.rows.filter(rowShown).map((row) => renderRow(row, !met))}
        </SettingsSection>
      </View>
    );
  }

  function AppearancePreview() {
    return (
      <View class="py-3 gap-3">
        {() => {
          const t = activeTheme();
          const ui = [t.accent, t.foreground, t.background];
          return (
            <View class="gap-3">
              <View class={`rounded-[10px] border border-border p-3 gap-3 bg-muted overflow-hidden ${isPhoneViewport() ? "flex-col" : "flex-row"}`} accessibilityLabel="Theme preview">
                <View class={`${isPhoneViewport() ? "w-full" : "flex-1"} min-w-0 rounded-[8px] border border-border bg-card p-3 gap-1`}>
                  <Text class="font-mono text-xs text-muted-foreground">~/aresta main {">"} cargo test --quiet</Text>
                  <Text class="font-mono text-xs text-foreground">test theme::load_toml ... ok</Text>
                  <Text class="font-mono text-xs text-foreground">test bar::live_preview ... ok</Text>
                  <Text class="font-mono text-xs text-danger">test contrast::aa_min ... FAILED</Text>
                </View>
                <View class={`${isPhoneViewport() ? "w-full" : "w-[44%]"} min-w-0 rounded-[8px] border border-border bg-background p-3 gap-2`}>
                  <View class="flex-row items-center justify-between gap-2">
                    <Text class="text-sm font-bold text-foreground">Theme Preview</Text>
                    <Badge tone="neutral">{t.light ? "light" : "dark"}</Badge>
                  </View>
                  <View class="rounded-[6px] bg-accent-surface px-2 py-1.5">
                    <Text class="text-xs text-foreground">Selected item uses selection tint</Text>
                  </View>
                  <View class="flex-row items-center justify-between gap-2">
                    <Text class="text-xs text-muted-foreground truncate">{t.name}</Text>
                    <Button size="xs" variant="primary" label="Apply" onPress={() => undefined} />
                  </View>
                </View>
              </View>
              <View class="flex-row items-center gap-1.5 flex-wrap">
                <Text class="text-xs text-muted-foreground">UI</Text>
                {ui.map((c) => <View class="h-4 w-4 rounded-[4px] border border-border" style={{ backgroundColor: c }} />)}
                <Text class="text-xs text-muted-foreground ml-2">ANSI</Text>
                {t.ansi.map((c) => <View class="h-4 w-4 rounded-[4px]" style={{ backgroundColor: c }} />)}
                <View class="flex-1" />
                <Text class="text-xs text-muted-foreground">{`${t.name} · L ${lightness(t.background).toFixed(2)}`}</Text>
              </View>
            </View>
          );
        }}
      </View>
    );
  }

  function DoctorPage() {
    return (
      <View class="gap-6">
        <SettingsSection title="Doctor">
          <View class="py-3 gap-3">
            <Alert
              tone={issues().length === 0 ? "success" : hasErrors() ? "danger" : "warning"}
              title={issues().length === 0 ? "Everything looks good" : `${issues().length} issue(s) found`}
              description={snapshot().source === "host" ? "Checked your live Omarchy and Aresta files" : "Sample checks (no host files read)"}
            />
            <View class="flex-row gap-2 justify-end">
              <Button size="sm" variant="secondary" label="Re-check" onPress={() => void loadHostSnapshot().then((s) => snapshot.set({ ...s, themes: bootState(s, DEFAULTS).themes }))} />
              <Button size="sm" variant="primary" label="First Aid" disabled={issues().length === 0} onPress={() => undefined} />
            </View>
          </View>
        </SettingsSection>
        {[...new Set(snapshot().checks.map((c) => c.category))].map((cat) => (
          <SettingsSection title={cat}>
            {snapshot().checks.filter((c) => c.category === cat).map((c) => (
              <SettingsRow
                title={c.label}
                description={c.detail}
                control={<Badge tone={c.level === "ok" ? "success" : c.level === "warn" ? "warning" : "danger"}>{c.level}</Badge>}
              />
            ))}
          </SettingsSection>
        ))}
        <SettingsSection title="Backup & Restore" note="Exports ~/.config/aresta/settings.toml. Importing replaces your current settings.">
          <SettingsRow title="Export settings" description="Save a copy of your Aresta settings" control={<Button size="sm" variant="secondary" label="Export…" onPress={() => undefined} />} />
          <SettingsRow title="Import settings" description="Restore settings from a file" control={<Button size="sm" variant="secondary" label="Import…" onPress={() => undefined} />} />
        </SettingsSection>
      </View>
    );
  }

  const sidebarHeader = (
    <View class="gap-2 pb-2">
      <Input accessibilityLabel="Search" placeholder="Search" value={query()} onChange={(v) => query.set(v)} />
      {() => (navItems().length === 0 ? <Text class="px-2 text-xs text-muted-foreground">{`No settings match "${query()}"`}</Text> : null)}
    </View>
  );

  const headerStart = (
    <View class="flex-row items-center gap-1 min-w-0">
      <IconButton accessibilityLabel="Back" icon="chevron-left" variant="ghost" size="sm" disabled={back().length === 0} onPress={goBack} />
      <IconButton accessibilityLabel="Forward" icon="chevron-right" variant="ghost" size="sm" disabled={forward().length === 0} onPress={goForward} />
      <Text class="ml-2 text-base font-bold text-foreground truncate">{current().name}</Text>
    </View>
  );

  return (
    <AppShell
      navItems={navItems()}
      activeNavId={section()}
      onSelectNav={go}
      sidebarHeader={sidebarHeader}
      headerStart={headerStart}
      accessibilityLabel="Aresta Settings"
    >
      <Scroll class="flex-1">
        <View class="w-full max-w-[760px] p-4 gap-6">
          {() =>
            section() === "doctor" ? (
              <DoctorPage />
            ) : (
              <View class="gap-6">
                {current().groups.map((g, i) => renderGroup(g, i))}
                {section() === "appearance" ? (
                  <View class="flex-row justify-end">
                    <Button variant="secondary" size="sm" label="Restore Defaults" onPress={() => settings.set({ ...settings(), ...Object.fromEntries(APPEARANCE_KEYS.map((k) => [k, DEFAULTS[k]])) })} />
                  </View>
                ) : null}
              </View>
            )
          }
        </View>
      </Scroll>
    </AppShell>
  );
}

mount(App);
