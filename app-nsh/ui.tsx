import { computed, Image, Scroll, signal, Text, untracked, View, type JSX, type KeyEvent, type ViewRef } from "nsh";
import { Button as BaseButton, Command, type CommandRef, Radio as BaseRadio, RadioGroup as BaseRadioGroup, Slider as BaseSlider, type SliderRef, Switch as BaseSwitch } from "nsh/base";
import { clampRangeValue, isPhoneViewport, Popover, rangeKeyValue, stepRangeValue } from "kiso-nsh";
import select from "./assets/select.svg";
import stepDown from "./assets/step-down.svg";
import stepUp from "./assets/step-up.svg";
import { pickerItems, type AppSummary, type DesktopApp, type OmarchyTheme, type Option } from "./data";

export function Card(props: { title?: string; note?: string; rows: JSX.Element[]; undivided?: number; class?: string }) {
  return (
    <View class={`gap-2 ${props.class ?? ""}`}>
      {props.title ? <Text class="px-2.5 text-[13px] leading-[18px] font-bold text-foreground">{props.title}</Text> : null}
      {() => {
        const rows = props.rows.filter(Boolean);
        return rows.length ? (
          <View class="rounded-[12px] bg-card">
            {rows.map((row, i) => (
              <View>
                {i > 0 && i !== props.undivided ? <View class="absolute left-3 right-3 top-0 h-px bg-border" /> : null}
                {row}
              </View>
            ))}
          </View>
        ) : null;
      }}
      {props.note ? <Text class="px-2.5 text-[12px] leading-[17px] text-muted-foreground">{props.note}</Text> : null}
    </View>
  );
}

export interface CardItem {
  shown: () => boolean;
  render: () => JSX.Element;
  undivided?: boolean;
  faded?: () => boolean;
}

export function LiveCard(props: { title?: string; note?: string; items: CardItem[] }) {
  const visible = props.items.map((item) => computed(item.shown));
  const first = computed(() => visible.findIndex((shown) => shown()));
  return (
    <View class="gap-2">
      {props.title ? <Text class="px-2.5 text-[13px] leading-[18px] font-bold text-foreground">{props.title}</Text> : null}
      <View class="rounded-[12px] bg-card">
        {props.items.map((item, i) => (
          <View>
            {() => (visible[i]() && first() < i && !item.undivided ? <View class={`absolute left-3 right-3 top-0 h-px bg-border ${item.faded?.() ? "opacity-40" : ""}`} /> : null)}
            {() => (visible[i]() ? untracked(item.render) : null)}
          </View>
        ))}
      </View>
      {props.note ? <Text class="px-2.5 text-[12px] leading-[17px] text-muted-foreground">{props.note}</Text> : null}
    </View>
  );
}

export function Row(props: { title: string; hint?: string; hintDanger?: boolean; control?: JSX.Element; disabled?: boolean; fadesItself?: boolean; accessibilityLabel?: string }) {
  const fade = () => (props.disabled ? "opacity-40" : "");
  return (
    <View
      class="min-h-[42px] py-[7px] px-3 flex-row flex-wrap items-center gap-x-3.5 gap-y-1.5"
      accessibilityLabel={props.accessibilityLabel}
      accessibilityState={{ disabled: Boolean(props.disabled) }}
    >
      <View class={`${props.hint ? "flex-1 min-w-[150px]" : "grow shrink basis-auto"} ${fade()}`}>
        <Text class="text-[13px] leading-[18px] text-foreground">{props.title}</Text>
        {props.hint ? <Text class={`mt-px text-[11px] leading-[15px] ${props.hintDanger ? "text-danger" : "text-muted-foreground"}`}>{props.hint}</Text> : null}
      </View>
      {props.control ? <View class={`shrink-0 max-w-full min-h-7 ml-auto items-end justify-center ${props.fadesItself ? "" : fade()}`}>{props.control}</View> : null}
    </View>
  );
}

export function KeyCaps(props: { label: string; keys: string[]; locked?: boolean }) {
  return (
    <View class={`h-7 px-0.5 flex-row items-center gap-1 ${props.locked ? "opacity-60" : ""}`} accessibilityLabel={`${props.label}: ${props.keys.join("+")}`}>
      {props.keys.map((key) => (
        <View class="h-6 min-w-6 px-[6px] rounded-[6px] items-center justify-center bg-foreground/[0.1158] border border-foreground/5">
          <Text class="mb-px text-[12px] text-foreground">{key}</Text>
        </View>
      ))}
    </View>
  );
}

export function Toggle(props: { checked: boolean; disabled?: boolean; accessibilityLabel: string; onChange: (v: boolean) => void }) {
  return (
    <BaseSwitch
      checked={props.checked}
      disabled={props.disabled}
      accessibilityLabel={props.accessibilityLabel}
      onChange={(e) => props.onChange(e.checked)}
      class="rounded-full focus-visible:ring-2 focus-visible:ring-ring"
      trackClass={`w-10 h-6 rounded-full p-[3px] justify-center ${props.disabled ? "bg-secondary/40 checked:bg-primary/40" : "bg-secondary checked:bg-primary"} transition-colors duration-150`}
      thumbClass={`rounded-full ${props.disabled ? "bg-white/40" : "bg-white"} w-[22px] h-[18px] ring-1 ${props.disabled ? "ring-black/6" : "ring-black/15"} checked:translate-x-3 transition-transform duration-150`}
    />
  );
}

export function Segmented(props: { value: string; options: readonly Option[]; disabled?: boolean; accessibilityLabel: string; onChange: (v: string) => void }) {
  return (
    <BaseRadioGroup axis="horizontal" accessibilityLabel={props.accessibilityLabel} class="min-h-7 rounded-[8px] p-[2px] bg-muted flex-row flex-wrap items-center self-end">
      {props.options.map((opt) => {
        const checked = () => props.value === opt.value;
        return (
          <BaseRadio
            checked={checked()}
            disabled={props.disabled}
            accessibilityLabel={opt.label}
            onChange={(e) => {
              if (e.checked) props.onChange(opt.value);
            }}
            class={`h-6 px-[11px] rounded-[6px] items-center justify-center focus-visible:ring-2 focus-visible:ring-ring ${checked() ? "bg-elevated-surface border border-foreground/[0.18] dark:border-foreground/[0.019]" : "bg-transparent border border-transparent"}`}
          >
            <Text class={`text-[13px] whitespace-nowrap ${checked() ? "text-foreground font-medium" : "text-muted-foreground"}`}>{opt.label}</Text>
          </BaseRadio>
        );
      })}
    </BaseRadioGroup>
  );
}

export function rangeText(value: number, unit?: string, step = 1): string {
  const v = value.toFixed(step < 1 ? 1 : 0);
  if (!unit) return v;
  return unit === "%" ? `${v}%` : `${v} ${unit}`;
}

export function InlineSlider(props: { value: number; min?: number; max?: number; step?: number; unit?: string; text?: string; disabled?: boolean; accessibilityLabel: string; onChange: (v: number) => void }) {
  const bounds = () => ({ min: props.min ?? 0, max: props.max ?? 100, step: props.step ?? 1 });
  const current = () => clampRangeValue(props.value, bounds());
  let slider: SliderRef | undefined;
  const focus = () => {
    if (!props.disabled) slider?.focus();
  };
  return (
    <View class="flex-row items-center gap-2.5">
      <BaseSlider
        ref={(ref) => (slider = ref ?? undefined)}
        accessibilityLabel={props.accessibilityLabel}
        value={Math.max(bounds().min, Math.min(bounds().max, props.value))}
        min={bounds().min}
        max={bounds().max}
        step={bounds().step}
        disabled={props.disabled}
        class={isPhoneViewport() ? "w-[120px]" : "w-[150px]"}
        trackClass="h-5 justify-center cursor-pointer"
        indicatorClass={`w-full h-1 rounded-full ${props.disabled ? "bg-secondary/40" : "bg-secondary"}`}
        rangeClass={`rounded-full ${props.disabled ? "bg-subtle-foreground/40" : "bg-primary"}`}
        thumbClass={`w-5 h-3.5 rounded-full ring-1 ${props.disabled ? "bg-white/40 ring-black/8" : "bg-white ring-black/20"} focus-visible:ring-2 focus-visible:ring-ring`}
        onChange={({ value }) => {
          if (typeof value === "number") {
            const next = clampRangeValue(value, bounds());
            if (next !== current()) props.onChange(next);
          }
          focus();
        }}
        onChangeEnd={focus}
      />
      <Text class={`min-w-[44px] whitespace-nowrap text-right text-[13px] text-muted-foreground tabular-nums ${props.disabled ? "opacity-40" : ""}`}>{props.text ?? rangeText(props.value, props.unit, bounds().step)}</Text>
    </View>
  );
}

export function InlineStepper(props: { value: number; min: number; max: number; unit?: string; disabled?: boolean; accessibilityLabel: string; onChange: (v: number) => void }) {
  const bounds = () => ({ min: props.min, max: props.max, step: 1 });
  const current = () => clampRangeValue(props.value, bounds());
  const text = () => (props.unit ? `${current()} ${props.unit}` : String(current()));
  const commit = (next: number | null) => {
    if (!props.disabled && next !== null && next !== current()) props.onChange(next);
  };
  const arrow = (up: boolean) => (
    <BaseButton
      accessibilityLabel={up ? "Increase" : "Decrease"}
      disabled={props.disabled || current() === (up ? props.max : props.min)}
      focusable={false}
      onPress={() => commit(stepRangeValue(current(), up ? 1 : -1, bounds()))}
      class="flex-1 items-center justify-center hover:bg-foreground/6"
    >
      <Image src={up ? stepUp : stepDown} class="w-2 h-[5px] tint-muted-foreground" />
    </BaseButton>
  );
  return (
    <View class="h-[26px] rounded-[7px] bg-muted border border-foreground/[0.064] flex-row items-stretch overflow-hidden">
      <View
        role="spinbutton"
        focusable={!props.disabled}
        accessibilityLabel={props.accessibilityLabel}
        accessibilityValue={{ min: props.min, max: props.max, now: current(), text: text() }}
        accessibilityState={{ disabled: Boolean(props.disabled) }}
        onKeyDown={(e) => commit(rangeKeyValue(e.key, current(), bounds(), "spinbutton") ?? null)}
        class="pl-2 pr-[9px] justify-center focus-visible:ring-2 focus-visible:ring-ring"
      >
        <Text class="min-w-[34px] text-right text-[13px] text-foreground tabular-nums whitespace-nowrap">{text()}</Text>
      </View>
      <View class="w-px bg-border" />
      <View class="w-[17px]">
        {arrow(true)}
        {arrow(false)}
      </View>
    </View>
  );
}

export function ActionButton(props: { label: string; accessibilityLabel?: string; disabled?: boolean; primary?: boolean; onPress: () => void }) {
  return (
    <BaseButton
      accessibilityLabel={props.accessibilityLabel ?? props.label}
      disabled={props.disabled}
      onPress={() => props.onPress()}
      class={`h-[26px] px-3 rounded-[7px] items-center justify-center border disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-ring ${props.primary ? "bg-primary border-primary" : "bg-muted border-foreground/[0.064] hover:bg-secondary"}`}
    >
      <Text class={`text-[13px] whitespace-nowrap ${props.primary ? "text-primary-foreground font-medium" : "text-foreground"}`}>{props.label}</Text>
    </BaseButton>
  );
}

export function AppPicker(props: { value: string; apps: DesktopApp[]; saved: AppSummary; disabled?: boolean; label: string; onOpen: () => void; onChoose: () => void; onChange: (v: string) => void }) {
  const open = signal(false);
  const query = signal("");
  const anchor = signal<ViewRef | undefined>(undefined);
  const items = computed(() => pickerItems(props.apps, props.value, query(), props.saved));
  const label = () => props.saved.label;
  let list: CommandRef | undefined;
  const show = (visible: boolean) => {
    if (visible) {
      query.set("");
      props.onOpen();
    }
    open.set(visible);
  };
  return (
    <View ref={(ref) => anchor.set(ref)} class="flex-row items-center gap-2 max-w-full">
      <Popover
        anchor={anchor()}
        open={open()}
        onOpenChange={show}
        placement="bottom"
        align="end"
        offset={6}
        popupClass="w-[360px] p-[7px] shadow-none rounded-[12px] bg-sidebar border-foreground/16"
        trigger={
          <BaseButton
            accessibilityLabel={`${props.label}: ${label()}`}
            hasPopup
            expanded={open()}
            disabled={props.disabled}
            class="h-[26px] max-w-[200px] px-2 rounded-[7px] bg-muted border border-foreground/[0.064] flex-row items-center gap-1.5 hover:bg-secondary disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Text class="shrink min-w-0 text-[13px] text-foreground truncate">{label()}</Text>
            <Image src={select} class="w-2.5 h-3.5 tint-muted-foreground" />
          </BaseButton>
        }
      >
        <Command
          ref={(ref) => {
            list = ref;
            const at = untracked(items).findIndex((item) => item.selected);
            if (at > 0) queueMicrotask(() => list?.highlight(String(at)));
          }}
          items={items().map((item, i) => ({ id: String(i), label: item.name, checked: item.selected }))}
          query={query()}
          filterable={false}
          autoFocus
          placeholder="Search desktop apps or enter a path…"
          accessibilityLabel="Desktop apps"
          searchAccessibilityLabel="Search desktop apps or enter a path"
          onQueryChange={(e) => query.set(e.query)}
          onCancel={() => show(false)}
          onSelect={(e) => {
            const item = items()[Number(e.id)];
            show(false);
            if (item) props.onChange(item.value);
          }}
          searchClass="h-7 px-[9px] rounded-[8px] bg-muted border border-foreground/[0.064] focus:border-primary text-[12px] text-foreground placeholder:text-muted-foreground"
          listClass="mt-2 max-h-[240px]"
          itemClass="group h-[38px] mb-0.5 px-2 rounded-[7px] flex-row items-center focus:bg-primary"
          renderItem={(entry) => {
            const item = () => items()[Number(entry.id)];
            return (
              <View class="flex-1 min-w-0 flex-row items-center">
                <Text class="w-4 text-[12px] text-foreground group-focus:text-primary-foreground">{item()?.selected ? "✓" : ""}</Text>
                <View class="flex-1 min-w-0 gap-[3px]">
                  <Text class={`text-[12px] leading-[15px] truncate text-foreground group-focus:text-primary-foreground ${item()?.selected ? "font-medium" : ""}`}>{item()?.name}</Text>
                  <Text class="text-[10px] leading-[13px] truncate text-muted-foreground group-focus:text-primary-foreground">{item()?.detail}</Text>
                </View>
              </View>
            );
          }}
          footer={
            <View class="mt-2 h-7 px-1 pt-0.5 border-t border-border flex-row items-center justify-between">
              <BaseButton
                accessibilityLabel="Choose File…"
                class="group rounded-[4px] focus-visible:ring-2 focus-visible:ring-ring"
                onPress={() => {
                  show(false);
                  props.onChoose();
                }}
              >
                <Text class="text-[12px] text-link group-hover:underline">Choose File…</Text>
              </BaseButton>
              <Text class="text-[11px] text-muted-foreground">↑↓ move · ↵ pick · Esc closes</Text>
            </View>
          }
        />
      </Popover>
      <ActionButton label="Choose…" accessibilityLabel="Choose app file or desktop shortcut" disabled={props.disabled} onPress={() => props.onChoose()} />
    </View>
  );
}

export function CompactSelect(props: { value: string; options: readonly Option[]; disabled?: boolean; accessibilityLabel: string; onChange: (v: string) => void }) {
  const open = signal(false);
  const label = () => props.options.find((o) => o.value === props.value)?.label ?? props.value;
  return (
    <Popover
      open={open()}
      onOpenChange={(v) => open.set(v)}
      placement="bottom"
      align="end"
      popupClass="p-[5px] shadow-none rounded-[10px] bg-sidebar border-foreground/16"
      trigger={
        <BaseButton
          accessibilityLabel={props.accessibilityLabel}
          hasPopup
          expanded={open()}
          disabled={props.disabled}
          class="h-6 pl-2 pr-0.5 rounded-[7px] flex-row items-center gap-1.5 hover:bg-foreground/6 focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Text class="text-[13px] text-muted-foreground whitespace-nowrap">{label()}</Text>
          <Image src={select} class="w-2.5 h-3.5 tint-muted-foreground" />
        </BaseButton>
      }
    >
      <View>
        {props.options.map((o) => (
          <BaseButton
            accessibilityLabel={o.label}
            role="menuitemradio"
            accessibilityState={{ checked: o.value === props.value }}
            onPress={() => {
              props.onChange(o.value);
              open.set(false);
            }}
            class="group h-[26px] min-w-[140px] pr-3 rounded-[6px] flex-row items-center hover:bg-primary focus-visible:bg-primary"
          >
            <Text class="w-6 pl-2 text-[12px] text-foreground group-hover:text-primary-foreground">{o.value === props.value ? "✓" : ""}</Text>
            <Text class="text-[13px] text-foreground whitespace-nowrap group-hover:text-primary-foreground">{o.label}</Text>
          </BaseButton>
        ))}
      </View>
    </Popover>
  );
}

function mixAlpha(hex: string, alpha: number): string {
  const n = hex.replace("#", "");
  const a = Math.round(alpha * 255).toString(16).padStart(2, "0");
  return `#${n.slice(0, 6)}${a}`;
}

export function ThemeWindow(props: { t: OmarchyTheme; w: number; h: number }) {
  const u = props.h / 58;
  const side = Math.round(props.w * 0.3);
  const area = props.w - side;
  const box = (left: number, top: number, width: number, height: number, color: string, radius = height / 2) => <View class="absolute" style={{ left, top, width, height, borderRadius: radius, backgroundColor: color }} />;
  const ink = (a: number) => mixAlpha(props.t.foreground, a);
  return (
    <View class="overflow-hidden" style={{ width: props.w, height: props.h, borderRadius: 4 * u, backgroundColor: props.t.background }} accessibilityElementsHidden>
      <View class="absolute left-0 top-0 bottom-0" style={{ width: side, backgroundColor: ink(0.08) }}>
        {["#ff5f57", "#febc2e", "#28c840"].map((c, i) => box((5 + 7 * i) * u, 5 * u, 4.5 * u, 4.5 * u, c))}
        {box(4 * u, 15 * u, side - 8 * u, 6 * u, props.t.accent, 2 * u)}
        {box(4 * u, 26 * u, side * 0.5, 2.5 * u, ink(0.6))}
        {box(4 * u, 33 * u, side * 0.5, 2.5 * u, ink(0.6))}
      </View>
      {box(side + 6 * u, 6 * u, area * 0.35, 3 * u, props.t.foreground)}
      {box(side + 6 * u, 14 * u, area - 12 * u, 10 * u, ink(0.08), 2 * u)}
      {box(side + 6 * u, 31 * u, area * 0.45, 2.5 * u, ink(0.45))}
      {box(side + area * 0.72 - 6 * u, props.h - 13 * u, area * 0.28, 7 * u, props.t.accent, 2 * u)}
      <View class="absolute inset-0" style={{ borderRadius: 4 * u, borderWidth: 1, borderColor: ink(0.25) }} />
    </View>
  );
}

const PICKER_COLUMNS = 6;

export function gridKeyIndex(key: string, at: number, names: string[]): number {
  const last = names.length - 1;
  const moved = { ArrowLeft: at - 1, ArrowRight: at + 1, ArrowUp: at - PICKER_COLUMNS, ArrowDown: at + PICKER_COLUMNS, Home: 0, End: last }[key];
  if (moved !== undefined) return moved < 0 || moved > last ? at : moved;
  if (!/^[a-z]$/i.test(key)) return at;
  const letter = key.toLowerCase();
  const step = names.findIndex((_, i) => names[(at + i + 1) % names.length].toLowerCase().startsWith(letter));
  return step < 0 ? at : (at + step + 1) % names.length;
}

export function ThemePicker(props: { value: string; themes: OmarchyTheme[]; current: OmarchyTheme; label: string; footer: (theme: OmarchyTheme) => string; onChange: (id: string) => void }) {
  const open = signal(false);
  const marked = signal("");
  const cells = new Map<string, ViewRef>();
  const pointed = () => props.themes.find((t) => t.id === marked()) ?? props.current;
  const show = (v: boolean) => {
    if (v) marked.set(props.current.id);
    open.set(v);
  };
  const pick = (id: string) => {
    props.onChange(id);
    open.set(false);
  };
  const onKey = (e: KeyEvent) => {
    if (e.key === "Escape" || e.key === "Tab") return open.set(false);
    if (e.key === "Enter" || e.key === " ") return pick(pointed().id);
    const names = props.themes.map((t) => t.name);
    const next = props.themes[gridKeyIndex(e.key, props.themes.findIndex((t) => t.id === pointed().id), names)];
    if (!next) return;
    marked.set(next.id);
    cells.get(next.id)?.reveal({ vertical: "nearest", animated: false });
  };
  return (
    <Popover
      open={open()}
      onOpenChange={show}
      placement="bottom"
      align="end"
      offset={6}
      popupClass={`${isPhoneViewport() ? "w-[240px]" : "w-[688px]"} p-[7px] rounded-[12px] bg-sidebar border-foreground/16`}
      trigger={
        <BaseButton
          accessibilityLabel={props.label}
          hasPopup
          expanded={open()}
          class="h-8 rounded-[8px] pl-[3px] pr-[7px] bg-muted border border-foreground/[0.064] flex-row items-center gap-2 focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ThemeWindow t={props.current} w={36} h={24} />
          <Text class="text-[13px] text-foreground whitespace-nowrap">{props.current.name}</Text>
          <View class="w-4 h-5 rounded-[5px] bg-primary items-center justify-center">
            <Image src={select} class="w-2.5 h-3.5 tint-primary-foreground" />
          </View>
        </BaseButton>
      }
    >
      <View
        accessibilityLabel={`${props.label} grid`}
        focusable
        captureKeys="all"
        ref={(view: ViewRef) => {
          setTimeout(() => view.focus(), 0);
        }}
        onKeyDown={onKey}
      >
        <Scroll class="max-h-[400px]">
          <View class="flex-row flex-wrap">
            {props.themes.map((t) => (
              <BaseButton
                accessibilityLabel={`Theme ${t.name}`}
                role="menuitemradio"
                accessibilityState={{ checked: t.id === props.value }}
                onPress={() => pick(t.id)}
                onMouseEnter={() => marked.set(t.id)}
                class="group w-[112px] h-[100px] pt-2 items-center"
              >
                <View ref={(view: ViewRef) => void cells.set(t.id, view)} class={`absolute inset-0.5 rounded-[10px] ${t.id === pointed().id ? "bg-foreground/6" : ""}`} />
                <View class={`w-[98px] h-16 rounded-[8px] items-center justify-center border-2 ${t.id === props.value ? "border-primary" : "border-transparent"}`}>
                  <ThemeWindow t={t} w={90} h={56} />
                </View>
                <Text class={`mt-1.5 max-w-[104px] text-[12px] leading-[17px] truncate ${t.id === props.value ? "text-foreground font-medium" : t.id === pointed().id ? "text-foreground" : "text-muted-foreground"}`}>{t.name}</Text>
              </BaseButton>
            ))}
          </View>
        </Scroll>
        <View class="h-[30px] px-1.5 border-t border-border flex-row items-center justify-between">
          <View class="flex-row items-center gap-[3px] max-w-1/2">
            <Text class="text-[12px] font-bold text-muted-foreground whitespace-nowrap">{pointed().name}</Text>
            <Text class="min-w-0 text-[12px] text-muted-foreground truncate">{props.footer(pointed())}</Text>
          </View>
          {isPhoneViewport() ? null : <Text class="text-[11px] text-muted-foreground whitespace-nowrap">Arrows move, Return picks, Esc closes</Text>}
        </View>
      </View>
    </Popover>
  );
}

const MODIFIER_KEYS = ["Meta", "Super", "Hyper", "OS", "Control", "Shift", "Alt", "AltGraph", "CapsLock", "NumLock", "Dead", "Unidentified"];
const CODE_KEYS: Record<string, string> = { Minus: "-", Equal: "=", BracketLeft: "[", BracketRight: "]", Backslash: "\\", Semicolon: ";", Quote: "'", Backquote: "`", Comma: ",", Period: ".", Slash: "/" };
const NAMED_KEYS: Record<string, string> = { " ": "Space", Enter: "Return", Escape: "Esc", ArrowUp: "Up", ArrowDown: "Down", ArrowLeft: "Left", ArrowRight: "Right" };

export function chordFromKey(e: Pick<KeyEvent, "key" | "code" | "modifiers">): string | null {
  const { platform, control, alt, shift } = e.modifiers;
  if (MODIFIER_KEYS.includes(e.key) || !(platform || control || alt)) return null;
  const physical = /^(?:Key|Digit)(.)$/.exec(e.code)?.[1] ?? CODE_KEYS[e.code];
  const key = physical ?? NAMED_KEYS[e.key] ?? e.key;
  return [platform && "SUPER", control && "CTRL", alt && "ALT", shift && "SHIFT", key].filter(Boolean).join(" + ");
}

export function Recorder(props: { label: string; error?: string; onCommit: (v: string) => void; onCancel: () => void }) {
  return (
    <View class="flex-row items-center gap-2">
      <View
        focusable
        captureKeys="all"
        accessibilityLabel={`${props.label} shortcut`}
        ref={(view: ViewRef) => {
          setTimeout(() => view.focus(), 0);
        }}
        onBlur={() => props.onCancel()}
        onKeyDown={(e) => {
          const { platform, control, alt, shift } = e.modifiers;
          const plain = !(platform || control || alt || shift);
          if (plain && e.key === "Escape") return props.onCancel();
          if (plain && e.key === "Backspace") return props.onCommit("");
          const chord = chordFromKey(e);
          if (chord) props.onCommit(chord);
        }}
        class={`h-7 rounded-[8px] border-2 px-2 flex-row items-center gap-[7px] ${props.error ? "border-danger" : "border-primary"}`}
      >
        <View class="w-2 h-2 rounded-full bg-[#ff5f57]" />
        <Text class={`text-[13px] font-medium ${props.error ? "text-danger" : "text-link"}`}>Type the new shortcut</Text>
      </View>
      <BaseButton accessibilityLabel="Cancel" onPress={() => props.onCancel()} class="h-[26px] px-3 rounded-full bg-muted border border-foreground/[0.064] hover:bg-secondary items-center justify-center focus-visible:ring-2 focus-visible:ring-ring">
        <Text class="text-[13px] font-medium text-foreground">Cancel</Text>
      </BaseButton>
    </View>
  );
}
