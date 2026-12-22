import { computed, Image, signal, Text, untracked, View, type JSX, type KeyEvent, type ViewRef } from "nsh";
import { Button as BaseButton, Command, type CommandRef, Radio as BaseRadio, RadioGroup as BaseRadioGroup, Switch as BaseSwitch } from "nsh/base";
import { Icon, isPhoneViewport, Popover, Slider } from "@momoi-labs/kiso-nsh";
import chevrons from "./assets/chevrons.svg";
import { luminance, pickerItems, type AppSummary, type DesktopApp, type OmarchyTheme, type Option } from "./data";

export function Card(props: { title?: string; note?: string; rows: JSX.Element[]; undivided?: number; class?: string }) {
  return (
    <View class={`gap-2 ${props.class ?? ""}`}>
      {props.title ? <Text class="px-2.5 text-[13px] leading-[16px] font-bold text-foreground">{props.title}</Text> : null}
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
      {props.note ? <Text class="px-2.5 text-[12px] leading-[15px] text-muted-foreground">{props.note}</Text> : null}
    </View>
  );
}

export interface CardItem {
  shown: () => boolean;
  render: () => JSX.Element;
  undivided?: boolean;
}

export function LiveCard(props: { title?: string; note?: string; items: CardItem[] }) {
  const visible = props.items.map((item) => computed(item.shown));
  const first = computed(() => visible.findIndex((shown) => shown()));
  return (
    <View class="gap-2">
      {props.title ? <Text class="px-2.5 text-[13px] leading-[16px] font-bold text-foreground">{props.title}</Text> : null}
      <View class="rounded-[12px] bg-card">
        {props.items.map((item, i) => (
          <View>
            {() => (visible[i]() && first() < i && !item.undivided ? <View class="absolute left-3 right-3 top-0 h-px bg-border" /> : null)}
            {() => (visible[i]() ? untracked(item.render) : null)}
          </View>
        ))}
      </View>
      {props.note ? <Text class="px-2.5 text-[12px] leading-[15px] text-muted-foreground">{props.note}</Text> : null}
    </View>
  );
}

export function Row(props: { title: string; hint?: string; hintDanger?: boolean; control?: JSX.Element; disabled?: boolean; accessibilityLabel?: string }) {
  return (
    <View
      class={`min-h-[42px] py-[7px] px-3 flex-row flex-wrap items-center gap-x-3.5 gap-y-1.5 ${props.disabled ? "opacity-40" : ""}`}
      accessibilityLabel={props.accessibilityLabel}
      accessibilityState={{ disabled: Boolean(props.disabled) }}
    >
      <View class="flex-1 min-w-[150px]">
        <Text class="text-[13px] leading-[16px] text-foreground">{props.title}</Text>
        {props.hint ? <Text class={`text-[11px] leading-[15px] ${props.hintDanger ? "text-danger" : "text-muted-foreground"}`}>{props.hint}</Text> : null}
      </View>
      {props.control ? <View class="shrink-0 max-w-full min-h-7 ml-auto items-end justify-center">{props.control}</View> : null}
    </View>
  );
}

export function KeyCaps(props: { label: string; keys: string[]; locked?: boolean }) {
  return (
    <View class={`h-7 px-0.5 flex-row items-center gap-1 ${props.locked ? "opacity-60" : ""}`} accessibilityLabel={`${props.label}: ${props.keys.join("+")}`}>
      {props.keys.map((key) => (
        <View class="h-6 min-w-6 px-[7px] rounded-[6px] items-center justify-center bg-foreground/12 border border-foreground/15">
          <Text class="text-[12px] text-foreground">{key}</Text>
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
      trackClass="w-10 h-6 rounded-full p-0.5 justify-center bg-secondary checked:bg-primary transition-colors duration-150"
      thumbClass="w-6 h-5 rounded-full bg-white border border-black/15 checked:translate-x-3 transition-transform duration-150"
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
            class={`h-6 px-[11px] rounded-[6px] items-center justify-center focus-visible:ring-2 focus-visible:ring-ring ${checked() ? "bg-elevated-surface border border-border" : "bg-transparent border border-transparent"}`}
          >
            <Text class={`text-[13px] whitespace-nowrap ${checked() ? "text-foreground font-semibold" : "text-muted-foreground"}`}>{opt.label}</Text>
          </BaseRadio>
        );
      })}
    </BaseRadioGroup>
  );
}

export function rangeText(value: number, unit?: string): string {
  const v = Number.isInteger(value) ? String(value) : value.toFixed(1);
  if (!unit) return v;
  return unit === "%" ? `${v}%` : `${v} ${unit}`;
}

export function InlineSlider(props: { value: number; min?: number; max?: number; step?: number; unit?: string; text?: string; disabled?: boolean; accessibilityLabel: string; onChange: (v: number) => void }) {
  return (
    <View class="flex-row items-center gap-2.5">
      <View class={isPhoneViewport() ? "w-[120px]" : "w-[150px]"}>
        <Slider
          accessibilityLabel={props.accessibilityLabel}
          value={props.value}
          min={props.min}
          max={props.max}
          step={props.step}
          unit={props.unit}
          disabled={props.disabled}
          onChange={(v) => props.onChange(v)}
        />
      </View>
      <Text class="min-w-[52px] whitespace-nowrap text-right text-[13px] text-muted-foreground tabular-nums">{props.text ?? rangeText(props.value, props.unit)}</Text>
    </View>
  );
}

export function ActionButton(props: { label: string; accessibilityLabel?: string; disabled?: boolean; primary?: boolean; onPress: () => void }) {
  return (
    <BaseButton
      accessibilityLabel={props.accessibilityLabel ?? props.label}
      disabled={props.disabled}
      onPress={() => props.onPress()}
      class={`h-[26px] px-3 rounded-[7px] items-center justify-center border disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-ring ${props.primary ? "bg-primary border-primary" : "bg-muted border-border hover:bg-secondary"}`}
    >
      <Text class={`text-[13px] whitespace-nowrap ${props.primary ? "text-primary-foreground font-semibold" : "text-foreground"}`}>{props.label}</Text>
    </BaseButton>
  );
}

export function AppPicker(props: { value: string; apps: DesktopApp[]; saved: AppSummary; disabled?: boolean; label: string; onOpen: () => void; onChoose: () => void; onChange: (v: string) => void }) {
  const open = signal(false);
  const query = signal("");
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
    <View class="flex-row items-center gap-2 max-w-full">
      <Popover
        open={open()}
        onOpenChange={show}
        placement="bottom"
        align="end"
        offset={6}
        popupClass="w-[360px] rounded-[12px]"
        trigger={
          <BaseButton
            accessibilityLabel={`${props.label}: ${label()}`}
            hasPopup
            expanded={open()}
            disabled={props.disabled}
            class="h-[26px] max-w-[200px] px-2 rounded-[7px] bg-muted border border-border flex-row items-center gap-1.5 hover:bg-secondary disabled:opacity-40 focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Text class="shrink min-w-0 text-[13px] text-foreground truncate">{label()}</Text>
            <Image src={chevrons} class="w-2.5 h-3.5 tint-muted-foreground" />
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
          searchClass="h-7 px-[9px] rounded-[8px] bg-muted border border-border focus:border-primary text-[12px] text-foreground placeholder:text-muted-foreground"
          listClass="mt-2 max-h-[240px]"
          itemClass="group h-[38px] mb-0.5 px-2 rounded-[7px] flex-row items-center focus:bg-primary"
          renderItem={(entry) => {
            const item = () => items()[Number(entry.id)];
            return (
              <View class="flex-1 min-w-0 flex-row items-center">
                <Text class="w-4 text-[12px] text-foreground group-focus:text-primary-foreground">{item()?.selected ? "✓" : ""}</Text>
                <View class="flex-1 min-w-0 gap-px">
                  <Text class={`text-[12px] leading-[15px] truncate text-foreground group-focus:text-primary-foreground ${item()?.selected ? "font-semibold" : ""}`}>{item()?.name}</Text>
                  <Text class="text-[10px] leading-[13px] truncate text-muted-foreground group-focus:text-primary-foreground">{item()?.detail}</Text>
                </View>
              </View>
            );
          }}
          footer={
            <View class="mt-2 h-7 px-1 pt-1 border-t border-border flex-row items-center justify-end">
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
      trigger={
        <BaseButton
          accessibilityLabel={props.accessibilityLabel}
          hasPopup
          expanded={open()}
          disabled={props.disabled}
          class="h-6 px-2 rounded-[7px] flex-row items-center gap-1 hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Text class="text-[13px] text-muted-foreground whitespace-nowrap">{label()}</Text>
          <Image src={chevrons} class="w-3 h-3 tint-muted-foreground" />
        </BaseButton>
      }
    >
      <View class="min-w-[160px] gap-0.5">
        {props.options.map((o) => (
          <BaseButton
            accessibilityLabel={o.label}
            role="menuitemradio"
            accessibilityState={{ checked: o.value === props.value }}
            onPress={() => {
              props.onChange(o.value);
              open.set(false);
            }}
            class={`h-7 px-2 rounded-[6px] flex-row items-center gap-2 ${o.value === props.value ? "bg-primary" : "hover:bg-secondary"}`}
          >
            <Text class={`text-[13px] ${o.value === props.value ? "text-primary-foreground" : "text-foreground"}`}>{o.label}</Text>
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
  const s = props.w / 36;
  const accentText = luminance(props.t.accent) > 0.5 ? "#111113" : "#ffffff";
  return (
    <View
      class="overflow-hidden flex-row"
      style={{ width: props.w, height: props.h, borderRadius: Math.max(3, 4 * s), backgroundColor: props.t.background, borderWidth: 1, borderColor: mixAlpha(props.t.foreground, 0.18) }}
      accessibilityElementsHidden
    >
      <View style={{ width: "30%", height: "100%", backgroundColor: mixAlpha(props.t.foreground, 0.07), padding: 2 * s, gap: 2 * s }}>
        <View class="flex-row" style={{ gap: s }}>
          {["#ff5f57", "#febc2e", "#28c840"].map((c) => <View style={{ width: 2.2 * s, height: 2.2 * s, borderRadius: 2 * s, backgroundColor: c }} />)}
        </View>
        <View style={{ height: 2.6 * s, borderRadius: 1.3 * s, backgroundColor: props.t.accent }} />
        <View style={{ height: 1.6 * s, width: "70%", borderRadius: s, backgroundColor: mixAlpha(props.t.foreground, 0.3) }} />
      </View>
      <View class="flex-1" style={{ padding: 2.5 * s, gap: 2 * s }}>
        <View style={{ height: 1.8 * s, width: "60%", borderRadius: s, backgroundColor: mixAlpha(props.t.foreground, 0.7) }} />
        <View class="flex-1" style={{ borderRadius: 1.5 * s, backgroundColor: mixAlpha(props.t.foreground, 0.08) }} />
        <View class="self-end" style={{ height: 3 * s, width: 7 * s, borderRadius: 1.5 * s, backgroundColor: props.t.accent }}>
          <View style={{ height: 0.8 * s, width: 3 * s, margin: 1.1 * s, marginLeft: 2 * s, backgroundColor: accentText, opacity: 0.8 }} />
        </View>
      </View>
    </View>
  );
}

export function ThemePicker(props: { value: string; themes: OmarchyTheme[]; current: OmarchyTheme; label: string; footer: string; onChange: (id: string) => void }) {
  const open = signal(false);
  return (
    <Popover
      open={open()}
      onOpenChange={(v) => open.set(v)}
      placement="bottom"
      align="end"
      popupClass="w-[320px]"
      trigger={
        <BaseButton
          accessibilityLabel={props.label}
          hasPopup
          expanded={open()}
          class="h-8 rounded-[8px] px-1.5 bg-muted border border-border flex-row items-center gap-2 focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ThemeWindow t={props.current} w={36} h={24} />
          <Text class="text-[13px] text-foreground whitespace-nowrap">{props.current.name}</Text>
          <View class="w-4 h-5 rounded-[5px] bg-primary items-center justify-center">
            <Image src={chevrons} class="w-3 h-3" />
          </View>
        </BaseButton>
      }
    >
      <View class="gap-2 p-1" accessibilityLabel={`${props.label} grid`}>
        <View class="flex-row flex-wrap gap-2">
          {props.themes.map((t) => (
            <BaseButton
              accessibilityLabel={`Theme ${t.name}`}
              role="menuitemradio"
              accessibilityState={{ checked: t.id === props.value }}
              onPress={() => {
                props.onChange(t.id);
                open.set(false);
              }}
              class="w-[94px] items-center gap-1"
            >
              <View class={`rounded-[7px] p-[2px] border-2 ${t.id === props.value ? "border-primary" : "border-transparent"}`}>
                <ThemeWindow t={t} w={86} h={54} />
              </View>
              <Text class="text-[11px] text-foreground truncate max-w-[94px]">{t.name}</Text>
            </BaseButton>
          ))}
        </View>
        <View class="h-px bg-border" />
        <Text class="text-[11px] text-muted-foreground">{props.footer}</Text>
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
        <View class="w-2 h-2 rounded-full bg-danger" />
        <Text class={`text-[13px] font-medium ${props.error ? "text-danger" : "text-primary"}`}>Type the new shortcut</Text>
      </View>
      <BaseButton accessibilityLabel="Cancel" onPress={() => props.onCancel()} class="h-[26px] px-3 rounded-full bg-muted border border-border hover:bg-secondary items-center justify-center">
        <Text class="text-[13px] font-medium text-foreground">Cancel</Text>
      </BaseButton>
    </View>
  );
}
