import { Image, Text, View } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { Badge, Icon, isPhoneViewport } from "@momoi-labs/kiso-nsh";
import { QUAKE_SCREEN, quakeCenterBounds, quakeWidth, type OmarchyTheme, type Settings } from "./data";
import { ActionButton, InlineSlider, Row } from "./ui";
import light1 from "./assets/wallpapers/light-1-aurora.webp";
import light2 from "./assets/wallpapers/light-2-horizon.webp";
import light3 from "./assets/wallpapers/light-3-ribbon.webp";
import light4 from "./assets/wallpapers/light-4-tiles.webp";
import light5 from "./assets/wallpapers/light-5-chamfer.webp";
import dark1 from "./assets/wallpapers/dark-1-aurora.webp";
import dark2 from "./assets/wallpapers/dark-2-horizon.webp";
import dark3 from "./assets/wallpapers/dark-3-ribbon.webp";
import dark4 from "./assets/wallpapers/dark-4-tiles.webp";
import dark5 from "./assets/wallpapers/dark-5-chamfer.webp";

export interface PreviewProps {
  s: Settings;
  t: OmarchyTheme;
  themes: OmarchyTheme[];
  disabled: boolean;
  set: (key: string, value: string | number | boolean) => void;
  tick?: number;
  play?: () => void;
  showAll?: boolean;
  toggleAll?: () => void;
  dark?: boolean;
  stage?: { width: number; height: number };
  screen?: { width: number; height: number; consoleArea: number };
  onStage?: (size: { width: number; height: number }) => void;
}

const on = (s: Settings, key: string) => s[key] === true;
const num = (s: Settings, key: string) => Number(s[key] ?? 0);

function Frame(props: { label: string; disabled?: boolean; children: unknown }) {
  return (
    <View class={`p-3 ${props.disabled ? "opacity-40" : ""}`} accessibilityLabel={props.label}>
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

export const WALLPAPERS = ["1-aurora", "2-horizon", "3-ribbon", "4-tiles", "5-chamfer"];
const LIGHT_IMAGES = [light1, light2, light3, light4, light5];
const DARK_IMAGES = [dark1, dark2, dark3, dark4, dark5];

export function wallpaperImage(light: boolean, name: string) {
  const i = Math.max(0, WALLPAPERS.indexOf(name));
  return (light ? LIGHT_IMAGES : DARK_IMAGES)[i];
}

export function wallpaperTitle(name: string) {
  return name.replace("-", " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function WallpaperPreview(p: PreviewProps) {
  const id = WALLPAPERS.includes(String(p.s.wallpaper_current)) ? String(p.s.wallpaper_current) : WALLPAPERS[0];
  const phone = isPhoneViewport();
  return (
    <View class={`p-[14px] gap-4 ${phone ? "flex-col" : "flex-row items-center"}`} accessibilityLabel="Current wallpaper">
      <View class={`rounded-[8px] overflow-hidden bg-muted ${phone ? "w-full h-[170px]" : "w-[208px] h-[130px]"}`}>
        <Image src={wallpaperImage(p.t.light, id)} class="w-full h-full" style={{ objectFit: "cover" }} accessibilityLabel={`Current wallpaper ${wallpaperTitle(id)}`} />
      </View>
      <View class="flex-1 min-w-0 gap-1">
        <Text class="text-[15px] font-semibold text-foreground truncate">{wallpaperTitle(id)}</Text>
        <Text class="text-[12px] text-muted-foreground truncate">{`~/.config/omarchy/current/theme/backgrounds/${id}.webp`}</Text>
        <Text class="pt-1.5 text-[12px] text-muted-foreground">{on(p.s, "wallpaper_keep") ? "Stays when you change the theme." : "Light and dark show the matching wallpaper."}</Text>
      </View>
    </View>
  );
}

export function WallpaperGallery(p: PreviewProps) {
  const id = String(p.s.wallpaper_current);
  const all = p.showAll === true;
  const shown = all ? WALLPAPERS : WALLPAPERS.slice(0, 3);
  const phone = isPhoneViewport();
  return (
    <View class="gap-2" accessibilityLabel="Wallpaper gallery">
      <View class="flex-row items-center justify-between gap-2 px-2.5 h-[18px]">
        <View class="flex-row items-center gap-2 min-w-0 shrink">
          <Text class="text-[13px] font-bold text-foreground truncate">{p.t.name}</Text>
          <Text class="text-[12px] text-muted-foreground truncate">from the theme</Text>
        </View>
        <BaseButton accessibilityLabel={all ? "Show Less" : `Show All (${WALLPAPERS.length})`} onPress={() => p.toggleAll?.()} class="shrink-0 rounded-[4px] focus-visible:ring-2 focus-visible:ring-ring">
          <Text class="text-[12px] text-primary">{all ? "Show Less" : `Show All (${WALLPAPERS.length})`}</Text>
        </BaseButton>
      </View>
      <View class="rounded-[12px] bg-card p-2.5 flex-row flex-wrap gap-2.5">
        {shown.map((w) => (
          <BaseButton
            class="gap-1 items-center rounded-[10px] focus-visible:ring-2 focus-visible:ring-ring"
            style={{ width: phone ? "30%" : 128 }}
            accessibilityLabel={`Wallpaper ${wallpaperTitle(w)}`}
            selected={w === id}
            onPress={() => p.set("wallpaper_current", w)}
          >
            <View class={`w-full rounded-[9px] border-[3px] overflow-hidden ${w === id ? "border-primary" : "border-transparent"}`} style={{ aspectRatio: 1.6 }}>
              <Image src={wallpaperImage(p.t.light, w)} class="w-full h-full rounded-[6px]" style={{ objectFit: "cover" }} />
            </View>
            <Text class={`text-[11px] truncate ${w === id ? "font-bold text-foreground" : "text-muted-foreground"}`}>{wallpaperTitle(w)}</Text>
          </BaseButton>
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
  const sc = p.screen ?? { width: QUAKE_SCREEN.width, height: QUAKE_SCREEN.height, consoleArea: QUAKE_SCREEN.height - num(p.s, "bar_height") };
  const w = quakeWidth(num(p.s, "quake_width"), sc.width, sc.consoleArea);
  const h = num(p.s, "quake_height");
  const bounds = quakeCenterBounds(num(p.s, "quake_width"), sc.width, sc.consoleArea);
  const center = Math.max(bounds.min, Math.min(bounds.max, num(p.s, "quake_center")));
  const limit = 2 + w / 2;
  const x = pos === "free" ? center : pos === "left" ? limit : pos === "right" ? 100 - limit : 50;
  const left = x - w / 2;
  return (
    <View class={`p-3 gap-2 ${p.disabled ? "opacity-40" : ""}`} accessibilityLabel="Quake preview">
      <Desk t={p.t} class="h-[120px]">
        <View class="h-3" style={{ backgroundColor: p.t.foreground, opacity: on(p.s, "quake_match_window") ? 0.25 : 0.1 }} />
        <View class="flex-1 relative">
          <View class="absolute top-0 bg-card border border-border p-1.5" style={{ left: `${left}%`, width: `${w}%`, height: `${h}%`, borderBottomLeftRadius: num(p.s, "quake_radius") / 3, borderBottomRightRadius: num(p.s, "quake_radius") / 3 }}>
            <Text class="font-mono text-[10px] text-muted-foreground truncate">{String(p.s.quake_app) || "Terminal"}</Text>
          </View>
        </View>
      </Desk>
      {pos === "free" ? (
        <Row title="Free position" hint={`Center of the console, ${bounds.min}% to ${bounds.max}% at this width`} disabled={p.disabled} control={<InlineSlider accessibilityLabel="Console center" value={center} min={bounds.min} max={bounds.max} step={1} unit="%" disabled={p.disabled} onChange={(v) => p.set("quake_center", v)} />} />
      ) : null}
    </View>
  );
}

function mixHex(a: string, b: string, t: number) {
  const pa = a.replace("#", "");
  const pb = b.replace("#", "");
  if (pa.length < 6 || pb.length < 6) return t < 0.5 ? a : b;
  const ch = (i: number) => Math.round(parseInt(pa.slice(i, i + 2), 16) * (1 - t) + parseInt(pb.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0");
  return `#${ch(0)}${ch(2)}${ch(4)}`;
}

const WIPE_SLANT = -0.18;
const KATANA_ANGLE = -30;

export function stageRatio(screen?: { width: number; height: number }): number {
  const sc = screen ?? QUAKE_SCREEN;
  return Math.min(0.625, Math.max(0.42, sc.height / Math.max(1, sc.width)));
}

export function AnimationPreview(p: PreviewProps) {
  const style = p.s.transitions_style === "wipe" || p.s.transitions_style === "katana" ? String(p.s.transitions_style) : "crossfade";
  const active = on(p.s, "transitions_enabled") && !p.disabled;
  const progress = Math.max(0, Math.min(1, p.tick ?? 1));
  const light = p.themes.find((t) => t.id === p.s.light_theme) ?? p.t;
  const dark = p.themes.find((t) => t.id === p.s.dark_theme) ?? p.t;
  const to = p.dark ? dark : light;
  const from = p.dark ? light : dark;
  const next = p.dark ? `${dark.name} to ${light.name}` : `${light.name} to ${dark.name}`;
  const wallpaper = String(p.s.wallpaper_current || "1-aurora");
  const ratio = stageRatio(p.screen);
  const sw = p.stage?.width ?? 0;
  const sh = sw > 0 ? Math.round(sw * ratio) : 0;
  const running = active && progress < 1;
  const playing = running && sw > 0;
  const scene = (t: OmarchyTheme) => (
    <View class="absolute top-0 left-0" style={{ width: sw || "100%", height: sh || "100%" }}>
      <Image src={wallpaperImage(t.light, wallpaper)} class="w-full h-full" style={{ objectFit: "cover" }} />
      <View class="absolute left-[12%] top-[18%] w-[46%] h-[58%] rounded-[6px] p-1.5" style={{ backgroundColor: t.background }}>
        {[80, 55, 70, 40].map((w) => <View class="mb-1 h-1.5 rounded-full" style={{ width: `${w}%`, backgroundColor: t.foreground, opacity: 0.35 }} />)}
        <View class="h-1.5 w-[60%] rounded-full" style={{ backgroundColor: t.accent }} />
      </View>
    </View>
  );
  const size = Math.ceil(Math.hypot(sw, sh) * 2) + 8;
  const half = (t: OmarchyTheme, angle: number, edge: number, shift: { x: number; y: number } = { x: 0, y: 0 }) => (
    <View accessibilityLabel="Transition mask" class="absolute overflow-hidden" style={{ left: sw / 2 - size / 2, top: sh / 2 - size / 2, width: size, height: size, transform: `translate(${shift.x}px, ${shift.y}px) rotate(${angle}deg)` }}>
      <View accessibilityLabel="Transition mask" class="absolute overflow-hidden" style={{ left: size / 2 + edge, top: 0, width: Math.max(0, size / 2 - edge), height: size }}>
        <View class="absolute" style={{ left: -sw / 2 - edge, top: size / 2 - sh / 2, width: sw, height: sh, transform: `rotate(${-angle}deg)` }}>{scene(t)}</View>
      </View>
    </View>
  );
  const wipeAngle = (Math.atan2(-WIPE_SLANT, 1) * 180) / Math.PI;
  const wipeEdge = ((sw / 2 + Math.abs(WIPE_SLANT) * sh / 2 + 4) * progress) / Math.sqrt(1 + WIPE_SLANT * WIPE_SLANT);
  const rad = (KATANA_ANGLE * Math.PI) / 180;
  const d = { x: Math.cos(rad), y: Math.sin(rad) };
  const n = { x: -d.y, y: d.x };
  const hA = 0.5 * (Math.abs(d.x) * sw + Math.abs(d.y) * sh);
  const hN = 0.5 * (Math.abs(n.x) * sw + Math.abs(n.y) * sh);
  const x = Math.max(0, Math.min(1, (progress - 0.26) / 0.74));
  const e = (x * x * (3 - 2 * x) + x * x) / 2;
  const shift = { x: n.x * hN * 1.03 * e + d.x * hA * 0.9 * e, y: n.y * hN * 1.03 * e + d.y * hA * 0.9 * e };
  const katanaAngle = (Math.atan2(n.y, n.x) * 180) / Math.PI;
  const head = Math.min(1.04, (1 - (1 - Math.min(1, progress / 0.2)) ** 3) * 1.04);
  return (
    <View class={`p-3 gap-2 ${p.disabled ? "opacity-40" : ""}`} accessibilityLabel="Transition preview">
      <View accessibilityLabel={running ? "Transition playing" : "Transition at rest"} class="rounded-[10px] overflow-hidden relative border border-border" onLayout={(ev) => {
        const w = Math.round(ev.bounds.size.width);
        if (w > 0) p.onStage?.({ width: w, height: Math.round(w * ratio) });
      }} style={{ height: sh || Math.round(560 * ratio), backgroundColor: mixHex(from.background, to.background, progress), opacity: active ? 1 : 0.55 }}>
        <View accessibilityLabel="Transition mask" class="absolute inset-0 overflow-hidden">
          {playing && style === "crossfade" ? scene(from) : scene(to)}
          {playing && style === "crossfade" ? <View class="absolute inset-0" style={{ opacity: progress }}>{scene(to)}</View> : null}
          {playing && style === "wipe" ? half(from, wipeAngle, wipeEdge) : null}
          {playing && style === "wipe" ? half(from, wipeAngle + 180, wipeEdge) : null}
          {playing && style === "katana" ? half(from, katanaAngle, 0, shift) : null}
          {playing && style === "katana" ? half(from, katanaAngle + 180, 0, { x: -shift.x, y: -shift.y }) : null}
          {playing && style === "katana" && x <= 0 ? <View accessibilityLabel="Katana blade" class="absolute h-[2px]" style={{ left: sw / 2 - d.x * hA, top: sh / 2 - d.y * hA - 1, width: Math.max(0, 2 * hA * Math.min(1, head)), backgroundColor: from.foreground, transformOrigin: "0% 50%", transform: `rotate(${KATANA_ANGLE}deg)` }} /> : null}
        </View>
      </View>
      <View class="flex-row items-center justify-between gap-2">
        <Text class="flex-1 min-w-0 text-[11px] text-muted-foreground truncate">{active ? `Next: ${next}` : "Turn on Aresta transitions to preview them"}</Text>
        <ActionButton label="Preview" disabled={!active} onPress={() => (active ? p.play?.() : undefined)} />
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
  wallpaper_gallery: WallpaperGallery,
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
