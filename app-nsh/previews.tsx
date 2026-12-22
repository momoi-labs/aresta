import { Text, View } from "nsh";
import { Badge, Button, Icon, isPhoneViewport, Slider } from "@momoi-labs/kiso-nsh";
import type { OmarchyTheme, Settings } from "./data";

export interface PreviewProps {
  s: Settings;
  t: OmarchyTheme;
  themes: OmarchyTheme[];
  disabled: boolean;
  set: (key: string, value: string | number | boolean) => void;
  tick?: number;
  play?: () => void;
}

const on = (s: Settings, key: string) => s[key] === true;
const num = (s: Settings, key: string) => Number(s[key] ?? 0);

function Frame(props: { label: string; disabled?: boolean; children: unknown }) {
  return (
    <View class={`py-3 ${props.disabled ? "opacity-50" : ""}`} accessibilityLabel={props.label}>
      <View class="rounded-[10px] border border-border bg-muted p-3 gap-2 overflow-hidden">{props.children}</View>
    </View>
  );
}

function Desk(props: { t: OmarchyTheme; class?: string; children?: unknown }) {
  return (
    <View class={`rounded-[8px] overflow-hidden ${props.class ?? ""}`} style={{ backgroundColor: props.t.background }}>
      {props.children}
    </View>
  );
}

function wallpaperFor(id: string, themes: OmarchyTheme[], fallback: OmarchyTheme) {
  return themes.find((t) => t.id === id) ?? fallback;
}

function WallpaperArt(props: { t: OmarchyTheme; class: string }) {
  return (
    <View class={`${props.class} rounded-[8px] overflow-hidden border border-border`} style={{ backgroundColor: props.t.background }}>
      <View class="flex-1" />
      <View class="h-[30%] flex-row">
        {props.t.ansi.slice(0, 5).map((c) => <View class="flex-1" style={{ backgroundColor: c, opacity: 0.55 }} />)}
      </View>
      <View class="h-[18%]" style={{ backgroundColor: props.t.accent, opacity: 0.8 }} />
    </View>
  );
}

export function WallpaperPreview(p: PreviewProps) {
  const current = wallpaperFor(String(p.s.wallpaper_current), p.themes, p.t);
  return (
    <View class="py-3 gap-3" accessibilityLabel="Current wallpaper">
      <View class={`gap-3 ${isPhoneViewport() ? "flex-col" : "flex-row items-center"}`}>
        <WallpaperArt t={current} class={isPhoneViewport() ? "w-full h-[140px]" : "w-[220px] h-[124px]"} />
        <View class="flex-1 min-w-0 gap-1">
          <Text class="text-sm font-bold text-foreground">{current.name}</Text>
          <Text class="text-xs text-muted-foreground">{on(p.s, "wallpaper_keep") ? "Kept when the theme changes" : "Follows your light and dark themes"}</Text>
        </View>
      </View>
      <View class="flex-row flex-wrap gap-2" accessibilityLabel="Wallpaper gallery">
        {p.themes.map((w) => (
          <Button
            variant={w.id === current.id ? "primary" : "ghost"}
            size="sm"
            accessibilityLabel={`Wallpaper ${w.name}`}
            label={w.name}
            onPress={() => p.set("wallpaper_current", w.id)}
          />
        ))}
      </View>
      <View class="flex-row flex-wrap gap-2">
        {p.themes.map((w) => (
          <View class={`rounded-[9px] p-[2px] ${w.id === current.id ? "bg-primary" : "bg-transparent"}`}>
            <WallpaperArt t={w} class="w-[72px] h-[44px]" />
          </View>
        ))}
      </View>
    </View>
  );
}

export function BarPreview(p: PreviewProps) {
  const desktops = [1, 2, 3, 4, 5].filter((d) => !on(p.s, "bar_desktops_occupied_only") || d === 1 || d === 2 || d === 4);
  const dots = p.s.bar_desktops_style === "dots";
  const strip = on(p.s, "bar_desktops") ? (
    <View class="flex-row items-center gap-1 shrink-0">
      {desktops.map((d) => (
        <View class={`items-center justify-center rounded-[4px] ${dots ? "h-2 w-2" : "h-4 min-w-4 px-1"}`} style={{ backgroundColor: d === 2 ? p.t.accent : d === 1 || d === 4 ? p.t.foreground : "transparent", opacity: d === 2 ? 1 : 0.45 }}>
          {dots ? null : <Text class="text-[10px]" style={{ color: p.t.background }}>{String(d)}</Text>}
        </View>
      ))}
    </View>
  ) : null;
  const pos = String(p.s.bar_desktops_position);
  return (
    <Frame label="Menu bar preview" disabled={p.disabled}>
      <View class="h-[72px] rounded-[8px] overflow-hidden" style={{ backgroundColor: p.t.accent }}>
        <View class="relative flex-row items-center gap-2 px-2" style={{ height: Math.max(20, Math.min(36, num(p.s, "bar_height"))) }}>
          <View class="absolute inset-0" style={{ backgroundColor: p.t.background, opacity: num(p.s, "bar_opacity") / 100 }} />
          <Icon name="command" size={12} tone="inherit" />
          <Text class="text-xs font-bold" style={{ color: p.t.foreground }}>Files</Text>
          {pos === "menus" ? strip : null}
          <View class="flex-1 flex-row justify-center">{pos === "center" ? strip : null}</View>
          {pos === "status" ? strip : null}
          <Text class="text-xs" style={{ color: p.t.foreground }}>Tue 22 Dec  13:20</Text>
        </View>
      </View>
    </Frame>
  );
}

export function DockPreview(p: PreviewProps) {
  const size = Math.round(num(p.s, "dock_size") / 2.4);
  const tiles = [...p.t.ansi.slice(0, 5), ...(on(p.s, "dock_recents") ? p.t.ansi.slice(5, 7) : [])];
  return (
    <Frame label="Dock preview" disabled={p.disabled}>
      <Desk t={p.t} class="h-[86px] items-center justify-end pb-2">
        <View class={`flex-row items-end gap-1.5 rounded-[12px] border border-border bg-card px-2 py-1.5 ${on(p.s, "dock_autohide") ? "opacity-40" : ""}`}>
          {tiles.map((c, i) => (
            <View class="items-center gap-0.5">
              <View class="rounded-[6px]" style={{ backgroundColor: c, width: on(p.s, "dock_magnification") && i === 2 ? size * 1.4 : size, height: on(p.s, "dock_magnification") && i === 2 ? size * 1.4 : size }} />
              <View class={`h-1 w-1 rounded-full ${on(p.s, "dock_indicators") && i % 2 === 0 ? "bg-foreground" : "bg-transparent"}`} />
            </View>
          ))}
        </View>
      </Desk>
    </Frame>
  );
}

export function SearchPreview(p: PreviewProps) {
  const scale = num(p.s, "search_size") / 100;
  const accent = p.s.search_selection === "accent";
  return (
    <Frame label="Search preview" disabled={p.disabled}>
      <Desk t={p.t} class="items-center py-3">
        <View class="rounded-[12px] border border-border bg-card p-2 gap-1.5" style={{ width: `${Math.min(92, 56 * scale)}%` }}>
          <View class="flex-row items-center gap-2 rounded-[8px] bg-muted px-2 py-1">
            <Icon name="search" size={12} tone="muted" />
            <Text class="text-xs text-muted-foreground">Search apps and files</Text>
          </View>
          {on(p.s, "search_filters") ? (
            <View class="flex-row gap-1">
              {["All", "Apps", "Files"].map((f) => <Badge tone="neutral">{f}</Badge>)}
            </View>
          ) : null}
          {on(p.s, "search_menu_on_open")
            ? ["Terminal", "Files", "Browser"].map((r, i) => (
                <View class={`rounded-[6px] px-2 py-1 ${i === 0 ? (accent ? "bg-primary" : "bg-muted") : ""}`}>
                  <Text class={`text-xs ${i === 0 && accent ? "text-primary-foreground" : "text-foreground"}`}>{r}</Text>
                </View>
              ))
            : null}
          {on(p.s, "search_shortcuts") ? <Text class="text-[10px] text-muted-foreground">Enter open · Ctrl+1 filter</Text> : null}
        </View>
      </Desk>
    </Frame>
  );
}

const LIGHTS = [2, 4, 5];

export function TitleBarPreview(p: PreviewProps) {
  const r = on(p.s, "corners_enabled") && on(p.s, "windows_enabled") ? Math.min(18, num(p.s, "window_rounding")) : 0;
  const size = Math.max(6, Math.min(16, num(p.s, "traffic_light_size") * 0.8));
  const right = p.s.traffic_lights_position === "right";
  const content = String(p.s.title_bar_content);
  const align = String(p.s.title_align);
  const shadow = on(p.s, "shadow_enabled") && on(p.s, "windows_enabled") ? num(p.s, "shadow_active_opacity") / 100 : 0;
  const lights = (
    <View class="flex-row gap-1 shrink-0">
      {LIGHTS.map((i) => <View class="rounded-full" style={{ width: size, height: size, backgroundColor: p.t.ansi[i - 1] ?? p.t.accent }} />)}
      {on(p.s, "title_bar_tile_button") ? <View class="rounded-full bg-muted-foreground" style={{ width: size, height: size }} /> : null}
    </View>
  );
  return (
    <Frame label="Title bar preview" disabled={p.disabled}>
      <Desk t={p.t} class="p-3 h-[112px]">
        <View class={`flex-1 bg-card overflow-hidden ${on(p.s, "border_enabled") ? "border border-border" : "border-2 border-primary"}`} style={{ borderRadius: r, boxShadow: shadow ? `0 ${Math.round(num(p.s, "shadow_offset") / 3)}px ${Math.round(num(p.s, "shadow_range") / 3)}px ${p.t.foreground}${Math.round(shadow * 255).toString(16).padStart(2, "0")}` : "none" }}>
          {on(p.s, "traffic_lights_enabled") ? (
            <View class="flex-row items-center gap-2 px-2 h-7 bg-muted">
              {right ? null : lights}
              <View class={`flex-1 flex-row gap-1 items-center ${align === "left" ? "justify-start" : align === "right" ? "justify-end" : "justify-center"}`}>
                {content !== "title" ? <Icon name="terminal" size={12} tone="inherit" /> : null}
                {content !== "icon" ? <Text class="text-xs text-foreground truncate">Terminal</Text> : null}
              </View>
              {right ? lights : null}
            </View>
          ) : null}
          <View class="flex-1 p-2">
            <Text class="font-mono text-[10px] text-muted-foreground">~ $</Text>
          </View>
        </View>
      </Desk>
    </Frame>
  );
}

export function ControlCenterPreview(p: PreviewProps) {
  const tiles = [["cc_wifi", "wifi", "Wi-Fi"], ["cc_bluetooth", "bluetooth", "Bluetooth"], ["cc_focus", "moon", "Focus"], ["cc_display", "sun", "Display"], ["cc_sound", "volume-2", "Sound"], ["cc_media", "music", "Now Playing"]] as const;
  return (
    <Frame label="Control Center preview" disabled={p.disabled}>
      <Desk t={p.t} class={`p-2 flex-row ${on(p.s, "panels_align_right") ? "justify-end" : "justify-center"}`}>
        <View class={`w-[220px] max-w-full rounded-[12px] bg-card p-2 gap-1.5 ${on(p.s, "control_center_halo") ? "border-2 border-border" : ""}`}>
          <View class="flex-row flex-wrap gap-1.5">
            {tiles.filter(([k]) => on(p.s, k)).map(([, icon, label]) => (
              <View class="flex-row items-center gap-1 rounded-[8px] bg-muted px-2 py-1 w-[96px]">
                <Icon name={icon} size={12} tone="inherit" />
                <Text class="text-[10px] text-foreground truncate">{label}</Text>
              </View>
            ))}
          </View>
        </View>
      </Desk>
    </Frame>
  );
}

export function SwitcherPreview(p: PreviewProps) {
  return (
    <Frame label="App switcher preview" disabled={p.disabled}>
      <Desk t={p.t} class="items-center py-4">
        <View class="flex-row gap-2 rounded-[14px] bg-card p-2">
          {p.t.ansi.slice(0, 4).map((c, i) => (
            <View class={`rounded-[8px] p-1 ${i === 1 ? "bg-muted" : ""}`}>
              <View class="h-8 w-8 rounded-[8px]" style={{ backgroundColor: c }} />
            </View>
          ))}
        </View>
      </Desk>
    </Frame>
  );
}

export function QuakePreview(p: PreviewProps) {
  const pos = String(p.s.quake_position);
  const w = num(p.s, "quake_width");
  const h = num(p.s, "quake_height");
  const center = num(p.s, "quake_center");
  const left = pos === "left" ? 0 : pos === "right" ? 100 - w : pos === "free" ? Math.max(0, Math.min(100 - w, center - w / 2)) : (100 - w) / 2;
  return (
    <View class={`py-3 gap-2 ${p.disabled ? "opacity-50" : ""}`} accessibilityLabel="Quake preview">
      <Desk t={p.t} class="h-[120px] border border-border">
        <View class="h-3 bg-card" style={{ backgroundColor: on(p.s, "quake_match_window") ? p.t.foreground : undefined, opacity: on(p.s, "quake_match_window") ? 0.25 : 1 }} />
        <View class="flex-1 relative">
          <View class="absolute top-0 bg-card border border-border p-1.5" style={{ left: `${left}%`, width: `${w}%`, height: `${h}%`, borderBottomLeftRadius: num(p.s, "quake_radius") / 3, borderBottomRightRadius: num(p.s, "quake_radius") / 3 }}>
            <Text class="font-mono text-[10px] text-muted-foreground truncate">{String(p.s.quake_app) || "Terminal"}</Text>
          </View>
        </View>
      </Desk>
      {pos === "free" ? (
        <View class="flex-row items-center gap-3">
          <Text class="text-xs text-muted-foreground shrink-0">Free position</Text>
          <View class="flex-1 min-w-0">
            <Slider accessibilityLabel="Console center" value={center} min={0} max={100} step={1} unit="%" showValue disabled={p.disabled} onChange={(v) => p.set("quake_center", v)} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

export function AnimationPreview(p: PreviewProps) {
  const style = String(p.s.transitions_style);
  const tick = p.tick ?? 0;
  const from = p.themes[tick % Math.max(1, p.themes.length)] ?? p.t;
  const to = p.themes[(tick + 1) % Math.max(1, p.themes.length)] ?? p.t;
  return (
    <View class={`py-3 gap-2 ${p.disabled ? "opacity-50" : ""}`} accessibilityLabel="Transition preview">
      <View class="h-[96px] rounded-[10px] overflow-hidden border border-border flex-row" style={{ backgroundColor: from.background }}>
        {style === "crossfade" ? <View class="flex-1" style={{ backgroundColor: to.background, opacity: tick % 2 ? 1 : 0.5 }} /> : null}
        {style === "wipe" ? <View class="h-full" style={{ width: tick % 2 ? "100%" : "50%", backgroundColor: to.background }} /> : null}
        {style === "katana" ? (
          <View class="flex-1 flex-row">
            <View class="flex-1" style={{ backgroundColor: to.background }} />
            <View class="w-1" style={{ backgroundColor: to.accent }} />
            <View class="flex-1" style={{ backgroundColor: tick % 2 ? to.background : from.background }} />
          </View>
        ) : null}
      </View>
      <View class="flex-row items-center justify-between gap-2">
        <Text class="text-xs text-muted-foreground truncate">{`${from.name} to ${to.name}`}</Text>
        <Button size="sm" variant="secondary" label="Preview" disabled={p.disabled} onPress={() => p.play?.()} />
      </View>
    </View>
  );
}

export function AuthorizationPreview(p: PreviewProps) {
  return (
    <Frame label="Authorization preview" disabled={p.disabled}>
      <View class="rounded-[10px] bg-card border border-border p-3 gap-2 self-center w-[280px] max-w-full">
        <View class="flex-row items-center gap-2">
          <Icon name="lock" size={14} tone="inherit" />
          <Text class="text-sm font-bold text-foreground truncate">{on(p.s, "authorization_original") ? "Authentication is required" : "Allow this app to run as root"}</Text>
        </View>
        <Text class="font-mono text-[10px] text-muted-foreground truncate">pacman -Syu</Text>
        {on(p.s, "authorization_ai") ? <Text class="text-[10px] text-muted-foreground">{on(p.s, "authorization_summary") ? "Updates every installed package." : "Ctrl+E to explain"}</Text> : null}
        <View class="flex-row justify-end gap-2">
          <View class="rounded-[6px] bg-muted px-2 py-1"><Text class="text-[10px] text-foreground">Cancel</Text></View>
          <View class="rounded-[6px] bg-primary px-2 py-1"><Text class="text-[10px] text-primary-foreground">Allow</Text></View>
        </View>
      </View>
    </Frame>
  );
}

export const PREVIEWS: Record<string, (p: PreviewProps) => unknown> = {
  wallpaper: WallpaperPreview,
  bar: BarPreview,
  dock: DockPreview,
  search: SearchPreview,
  titlebars: TitleBarPreview,
  cc: ControlCenterPreview,
  switcher: SwitcherPreview,
  quake_preview: QuakePreview,
  animation_preview: AnimationPreview,
  authorization_preview: AuthorizationPreview,
};
