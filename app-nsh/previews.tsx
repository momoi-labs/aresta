import { Canvas, cleanup, computed, Image, Path2D, ShaderEffect, shadersAvailable, signal, Text, untracked, View, type JSX, type ViewRef } from "nsh";
import { Button as BaseButton } from "nsh/base";
import { isPhoneViewport } from "kiso-nsh";
import { imageTitle, type Gallery, type WallpaperSource } from "./backend";
import { fullAnsi, luminance, QUAKE_SCREEN, type OmarchyTheme, type Settings } from "./data";
import { alpha, black, drawCorner, drawWindow, Frost, glyph, inkOn, lighter, lightness, lightsRow, lineHeight, linkColor, mix, palette, rounded, softShadow, Stage, superellipse, svg, textMiddle, textTop, textWidth, Wallpaper, white, type Draw, type Glyph } from "./drawing";
import type { PreviewMotion } from "./preview-motion";
import { clamp, quakeMotion, quakeOutline, quakePanel, quakeRadius, quakeRamp } from "./quake";
import { KATANA, katanaPieces, katanaSlash, WIPE, wipePieces, type Point } from "./shaders";
import { ActionButton } from "./ui";
import lock from "./assets/lock.svg";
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
  motion: PreviewMotion;
  now: () => Date;
  user: string;
  battery: boolean;
  quakeActive: () => boolean;
  previewQuake: () => void;
  screen?: { width: number; height: number; consoleArea: number };
  gallery: Gallery;
  expanded: () => number[];
  expand: (source: number) => void;
  width: () => number;
  onWidth: (width: number) => void;
}

const on = (s: Settings, key: string) => s[key] === true;
const num = (s: Settings, key: string) => Number(s[key] ?? 0);

export const WALLPAPERS = ["1-aurora", "2-horizon", "3-ribbon", "4-tiles", "5-chamfer"];
const LIGHT_IMAGES = [light1, light2, light3, light4, light5];
const DARK_IMAGES = [dark1, dark2, dark3, dark4, dark5];

export function wallpaperImage(light: boolean, name: string) {
  if (name.startsWith("/")) return `file://${name.split("/").map(encodeURIComponent).join("/")}`;
  return (light ? LIGHT_IMAGES : DARK_IMAGES)[WALLPAPERS.indexOf(name)] ?? null;
}

export const FIXTURE_GALLERY: Gallery = { current: WALLPAPERS[0], sources: [{ title: "", detail: "from the theme", items: WALLPAPERS.map((id) => ({ id, title: imageTitle(id) })) }] };

export function WallpaperPreview(p: PreviewProps) {
  const id = () => String(p.s.wallpaper_current);
  const phone = isPhoneViewport();
  const broken = signal("");
  const available = () => id() !== "" && broken() !== id();
  const where = () => (id().startsWith("/") ? (p.gallery.current === id() && p.gallery.place ? p.gallery.place : id()) : `~/.config/omarchy/current/theme/backgrounds/${id()}.webp`);
  const lost = () => (id() || p.gallery.place ? `${id() ? where() : p.gallery.place} cannot be read.` : "Omarchy reports no current wallpaper.");
  return (
    <View class={`p-[14px] gap-4 ${phone ? "flex-col" : "flex-row items-center"}`} accessibilityLabel="Current wallpaper">
      <View class={`rounded-[8px] overflow-hidden bg-muted ${phone ? "w-full h-[170px]" : "w-[208px] h-[130px]"}`}>
        {() => (available() ? <Image src={wallpaperImage(p.t.light, id()) as string} class="w-full h-full" style={{ objectFit: "cover" }} accessibilityLabel={`Current wallpaper ${imageTitle(id())}`} onError={() => broken.set(id())} /> : null)}
      </View>
      <View class="flex-1 min-w-0 gap-1">
        <Text class="-mt-px text-[15px] font-medium text-foreground truncate">{available() ? imageTitle(id()) : "Wallpaper unavailable"}</Text>
        <Text class="text-[12px] text-muted-foreground truncate">{available() ? where() : lost()}</Text>
        <Text class="pt-[7px] text-[12px] text-muted-foreground">{on(p.s, "wallpaper_keep") ? "Stays when you change the theme." : "Light and dark show the matching wallpaper."}</Text>
      </View>
    </View>
  );
}

export function galleryColumns(width: number) {
  return Math.max(1, Math.floor((width - 20 + 10) / 138));
}

export function WallpaperGallery(p: PreviewProps) {
  const perRow = () => galleryColumns(p.width());
  const chosen = (id: string) => String(p.s.wallpaper_current) === id;
  const block = ({ title, detail, items }: WallpaperSource, i: number) => (
    <View class={`gap-2 ${i ? "mt-5" : ""}`}>
      <View class="flex-row items-center gap-2 px-2.5 h-[18px]">
        <Text class="text-[13px] font-bold text-foreground truncate">{title || p.t.name}</Text>
        <Text class="mb-0.5 text-[12px] text-muted-foreground truncate">{detail}</Text>
        <View class="flex-1" />
        {() =>
          items.length > perRow() ? (
            <BaseButton class="rounded-[4px] focus-visible:ring-2 focus-visible:ring-ring" onPress={() => p.expand(i)}>
              <Text class="mb-0.5 text-[12px] text-link">{p.expanded().includes(i) ? "Show Less" : `Show All (${items.length})`}</Text>
            </BaseButton>
          ) : null
        }
      </View>
      <View class={`rounded-[12px] bg-card flex-row flex-wrap gap-2.5 ${items.length ? "p-2.5" : "px-3.5 py-4"}`}>
        {() => {
          if (!items.length) return <Text class="flex-1 text-[12px] leading-[17px] text-muted-foreground">{`Nothing here yet. Add Photo copies a picture into ${detail}.`}</Text>;
          const shown = p.expanded().includes(i) ? items : items.slice(0, perRow());
          return untracked(() => shown.map((w) => (
            <BaseButton
              class="w-[128px] gap-1 rounded-[10px] focus-visible:ring-2 focus-visible:ring-ring"
              accessibilityLabel={`Wallpaper ${w.title}`}
              selected={chosen(w.id)}
              onPress={() => p.set("wallpaper_current", w.id)}
            >
              <View class="relative w-full rounded-[7px] border border-border" style={{ aspectRatio: 1.6 }}>
                <Image src={wallpaperImage(p.t.light, w.id) as string} class="w-full h-full rounded-[6px] bg-secondary" style={{ objectFit: "cover" }} />
                {() => (chosen(w.id) ? <View class="absolute rounded-[10px] border-[3px] border-primary" style={{ left: -4, top: -4, right: -4, bottom: -4 }} /> : null)}
              </View>
              <Text class={`text-[11px] h-4 truncate ${chosen(w.id) ? "text-center font-bold text-foreground" : "text-muted-foreground"}`}>{w.title}</Text>
            </BaseButton>
          )));
        }}
      </View>
    </View>
  );
  return (
    <View accessibilityLabel="Wallpaper gallery" onLayout={(e) => p.onWidth(e.bounds.size.width)}>
      {() => {
        const sources = p.gallery.sources;
        return untracked(() => sources.map(block));
      }}
    </View>
  );
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const two = (n: number) => String(n).padStart(2, "0");

export function formatClock(now: Date, format: string) {
  const quoted = /'((?:[^']|'')*)(?:'|$)/g;
  const hour = /[aA]/.test(format.replace(quoted, "")) ? now.getHours() % 12 || 12 : now.getHours();
  const half = now.getHours() < 12 ? "AM" : "PM";
  const millis = String(now.getMilliseconds()).padStart(3, "0");
  const fraction = millis.replace(/(\d)0+$/, "$1").replace(/^0+$/, "0");
  const parts: Record<string, string> = {
    dddd: now.toLocaleDateString("en-US", { weekday: "long" }),
    ddd: DAYS[now.getDay()],
    dd: two(now.getDate()),
    d: String(now.getDate()),
    MMMM: now.toLocaleDateString("en-US", { month: "long" }),
    MMM: MONTHS[now.getMonth()],
    MM: two(now.getMonth() + 1),
    M: String(now.getMonth() + 1),
    yyyy: String(now.getFullYear()),
    yy: two(now.getFullYear() % 100),
    HH: two(now.getHours()),
    H: String(now.getHours()),
    hh: two(hour),
    h: String(hour),
    mm: two(now.getMinutes()),
    m: String(now.getMinutes()),
    ss: two(now.getSeconds()),
    s: String(now.getSeconds()),
    zzz: millis,
    zz: fraction,
    z: fraction,
    AP: half,
    Ap: half,
    aP: half,
    A: half,
    ap: half.toLowerCase(),
    a: half.toLowerCase(),
  };
  return format.replace(/'((?:[^']|'')*)(?:'|$)|dddd|ddd|dd|d|MMMM|MMM|MM|M|yyyy|yy|HH|H|hh|h|mm|m|ss|s|zzz|zz|z|[aA][pP]|[aA]/g, (token, text) => (token === "''" ? "'" : text?.replace(/''/g, "'") ?? parts[token]));
}

const WIFI = "M1 4.5 Q8 -1.5 15 4.5 M3.5 7 Q8 3.5 12.5 7 M6 9.5 Q8 8 10 9.5";
const wallpaperOf = (p: PreviewProps) => wallpaperImage(p.t.light, String(p.s.wallpaper_current));
const stageProps = (p: PreviewProps) => ({ t: p.t, image: wallpaperOf(p), width: p.width, onWidth: p.onWidth, disabled: p.disabled });
const stockCaption = (p: PreviewProps, key: string, name: string) => () => (on(p.s, key) ? "" : name);
const glassPanels = (s: Settings) => on(s, "panels_translucent");
const frosted = (s: Settings) => glassPanels(s) && on(s, "panels_blur");
const panelAlpha = (s: Settings) => clamp(num(s, "panels_opacity") / 100, 0.3, 1);
const effectiveAlpha = (s: Settings) => {
  const t = (panelAlpha(s) - 0.3) / 0.7;
  return on(s, "panels_blur") ? 0.55 + t * 0.2 : 0.84 + t * 0.15;
};

function drawDesktops(cx: Draw, p: PreviewProps, right: number, from: "left" | "center" | "right") {
  const look = palette(p.t);
  const items = [1, 2, 3, 4, 5].map((n) => ({ n, occupied: n === 1 || n === 2 || n === 4, current: n === 2 })).filter((d) => !on(p.s, "bar_desktops_occupied_only") || d.occupied);
  const dots = p.s.bar_desktops_style === "dots";
  const spacing = dots ? 7 : 3;
  const sizeOf = (current: boolean) => (dots ? (current ? 18 : 7) : 20);
  const total = items.reduce((sum, d) => sum + sizeOf(d.current), 0) + (items.length - 1) * spacing;
  let x = from === "left" ? right : from === "right" ? right - total : Math.round(right - total / 2);
  for (const d of items) {
    const w = sizeOf(d.current);
    if (dots) {
      const top = 1 + 11;
      if (d.current) rounded(cx, x, top, w, 7, 3.5, look.accent);
      else if (d.occupied) rounded(cx, x, top, w, 7, 3.5, alpha(look.text, 0.7));
      else rounded(cx, x, top, w, 7, 3.5, undefined, alpha(look.text, 0.6), 1.2);
    } else {
      if (d.current) rounded(cx, x, 1 + 5.5, w, 18, 5, look.accent);
      textMiddle(cx, String(d.n), x + w / 2, 15.5, { size: 12, weight: d.current ? 700 : 500, color: d.current ? look.accentText : alpha(look.text, d.occupied ? 1 : 0.4), align: "center" });
    }
    x += w + spacing;
  }
  return total;
}

const STOCK_STATUS = ["cc_bar_bluetooth", "cc_bar_audio", "cc_bar_network", "cc_bar_monitor", "cc_bar_power"];

const STOCK_BAR_LAYOUTS = [
  { clock: "dddd HH:mm", desktop: 22, gap: 14 },
  { clock: "dddd HH:mm", desktop: 18, gap: 8 },
  { clock: "ddd HH:mm", desktop: 18, gap: 8 },
  { clock: "HH:mm", desktop: 18, gap: 8 },
];

export function drawStockBar(cx: Draw, p: PreviewProps, w: number) {
  const ink = p.t.foreground;
  const icons = STOCK_STATUS.filter((id) => p.battery || id !== "cc_bar_power").reverse();
  const fits = ({ clock, desktop, gap }: (typeof STOCK_BAR_LAYOUTS)[number]) => {
    const half = textWidth(cx, formatClock(p.now(), clock), { size: 12 }) / 2 + 8;
    return w / 2 - half >= 50 + 4 * desktop && w / 2 + half <= w - 13 - icons.length * (16 + gap) + gap;
  };
  const { clock, desktop, gap } = STOCK_BAR_LAYOUTS.find(fits) ?? STOCK_BAR_LAYOUTS[STOCK_BAR_LAYOUTS.length - 1];
  glyph(cx, "arch", 13, 15.5, { size: 13, color: ink });
  [1, 2, 3, 4, 5].forEach((n, i) => {
    const x = 46 + i * desktop;
    if (n === 2) rounded(cx, x - 4, 11.5, 8, 8, 2, ink);
    else textMiddle(cx, String(n), x, 15.5, { size: 12, color: ink, align: "center", opacity: n === 1 || n === 4 ? 1 : 0.5 });
  });
  textMiddle(cx, formatClock(p.now(), clock), w / 2, 15.5, { size: 12, color: ink, align: "center" });
  let right = w - 13;
  for (const key of icons) {
    right -= 16;
    svg(cx, STATUS.find((item) => item.key === key)?.path ?? "", right, 9.5, { stroke: ink, width: 1.4 });
    right -= gap;
  }
}

export function BarPreview(p: PreviewProps) {
  return (
    <Stage
      {...stageProps(p)}
      label="Menu bar preview"
      height={150}
      caption={stockCaption(p, "plugin_bar", "Omarchy's bar")}
      draw={(cx, w) => {
        if (!on(p.s, "plugin_bar")) return drawStockBar(cx, p, w);
        const look = palette(p.t);
        const strip = w - 2;
        rounded(cx, 1, 1, strip, 29, [9, 9, 0, 0], alpha(p.t.background, num(p.s, "bar_opacity") / 100));
        rounded(cx, 13, 9, 13, 13, 3, undefined, look.text, 1.3);
        let x = 13 + 13 + 14;
        textMiddle(cx, "Ghostty", x, 15.5, { size: 12, weight: 500, color: look.text });
        x += textWidth(cx, "Ghostty", { size: 12, weight: 500 }) + 7 * 0.15 + 14;
        if (strip >= 560) {
          for (const item of ["File", "Edit", "View"]) {
            textMiddle(cx, item, x, 15.5, { size: 12, color: look.text });
            x += textWidth(cx, item, { size: 12 }) + 14;
          }
        }
        const shown = on(p.s, "bar_desktops");
        if (shown && p.s.bar_desktops_position === "menus") drawDesktops(cx, p, x, "left");
        if (shown && p.s.bar_desktops_position === "center") drawDesktops(cx, p, w / 2, "center");
        const time = formatClock(p.now(), String(p.s.clock_format));
        let right = w - 13;
        textMiddle(cx, time, right, 15.5, { size: 12, color: look.text, align: "right" });
        right -= textWidth(cx, time, { size: 12 }) + 16 + 18;
        rounded(cx, right, 11, 18, 9, 2.5, undefined, look.text, 1.2);
        rounded(cx, right + 2, 13, 10, 5, 1, look.text);
        right -= 16 + 16;
        svg(cx, WIFI, right, 9.5, { stroke: look.text, width: 1.5 });
        if (shown && p.s.bar_desktops_position === "status") drawDesktops(cx, p, right - 16, "right");
      }}
    />
  );
}

function drawStockDock(cx: Draw, p: PreviewProps, w: number, h: number) {
  const ink = p.t.foreground;
  const colors = ["", "#0a7aff", "#30a8c8", "#34c759", "#ff9f0a", "#af52de", "#ff375f"];
  const slot = 26;
  const x = (w - slot * colors.length) / 2;
  const y = h - slot - 5;
  rounded(cx, x, y, slot * colors.length, slot, slot * 0.2, alpha(p.t.background, 0.35));
  colors.forEach((color, i) => {
    const left = x + i * slot + 4;
    if (color) return rounded(cx, left, y + 4, 18, 18, 4, color);
    for (let cell = 0; cell < 9; cell++) rounded(cx, left + 2.5 + (cell % 3) * 5, y + 6.5 + Math.floor(cell / 3) * 5, 3.3, 3.3, 1, ink);
  });
}

const DOCK_HANDLE = 128;

export function drawDock(cx: Draw, p: PreviewProps, w: number, h: number) {
  if (!on(p.s, "plugin_dock")) return drawStockDock(cx, p, w, h);
  const dark = lightness(p.t.background) < 0.5;
  const tile = num(p.s, "dock_size") * 0.5;
  const grow = on(p.s, "dock_magnification") ? [1, 1.15, 1.4, 1.15] : [];
  const tiles = ["#8e8e93", "#0a7aff", "#30a8c8", "#34c759", "#ff9f0a", ...(on(p.s, "dock_recents") ? ["", "#af52de", "#ff375f"] : []), "", "#d1d1d6", "#aeaeb2"];
  const gap = Math.round(tile * 0.14);
  const widths = tiles.map((color, i) => (color ? tile * (grow[i] ?? 1) : 1));
  const panelW = widths.reduce((sum, v) => sum + v, 0) + gap * (tiles.length - 1) + 10;
  const panelH = tile + 12;
  const x = (w - panelW) / 2;
  const y = h - panelH - 4 + (panelH + tile * 0.4 + 8) * p.motion.dockHidden();
  const r = Math.min(13, Math.round(panelH * 0.32));
  cx.save();
  cx.beginPath();
  cx.roundRect(1, 1, w - 2, h - 2, 9);
  cx.clip();
  rounded(cx, x, y, panelW, panelH, r, dark ? "rgba(52,52,56,0.5)" : "rgba(246,246,246,0.5)", white(dark ? 0.16 : 0.6));
  let at = x + 5;
  tiles.forEach((color, i) => {
    const size = widths[i];
    if (color) {
      rounded(cx, at, y + 3 + tile - size, size, size, size * 0.22, color);
      if (on(p.s, "dock_indicators") && (i === 1 || i === 3)) rounded(cx, at + (size - 3) / 2, y + 3 + tile + 2, 3, 3, 1.5, dark ? white(0.85) : black(0.74));
    } else rounded(cx, at, y + 3 + tile * 0.08, 1, tile * 0.84, 0, dark ? white(0.24) : black(0.2));
    at += size + gap;
  });
  const hidden = on(p.s, "dock_autohide") ? p.motion.dockHidden() : 0;
  if (hidden > 0) rounded(cx, (w - DOCK_HANDLE) / 2, h - 11, DOCK_HANDLE, 6, 3, dark ? white(0.45 * hidden) : white(0.7 * hidden), dark ? black(0.35 * hidden) : black(0.3 * hidden));
  cx.restore();
}

export function dockCaption(s: Settings) {
  if (!on(s, "plugin_dock")) return "Omarchy's dock";
  return on(s, "dock_autohide") ? "Hover the preview to show the hidden Dock" : "";
}

export function dockHover(p: PreviewProps) {
  const move = (hidden: boolean) => () => (on(p.s, "dock_autohide") ? p.motion.moveDock(hidden, true) : undefined);
  return { onMouseEnter: move(false), onMouseLeave: move(true) };
}

export function DockPreview(p: PreviewProps) {
  cleanup(() => p.motion.moveDock(on(p.s, "dock_autohide"), false));
  return <Stage {...stageProps(p)} {...dockHover(p)} label="Dock preview" height={150} caption={() => dockCaption(p.s)} draw={(cx, w, h) => drawDock(cx, p, w, h)} />;
}

const MENU: { icon: Glyph; label: string; menu: boolean }[] = [
  { icon: "apps", label: "Apps", menu: false },
  { icon: "learn", label: "Learn", menu: true },
  { icon: "appearance", label: "Appearance", menu: true },
  { icon: "trigger", label: "Trigger", menu: true },
  { icon: "setup", label: "Setup", menu: true },
  { icon: "install", label: "Install", menu: true },
  { icon: "remove", label: "Remove", menu: true },
  { icon: "update", label: "Update", menu: true },
  { icon: "about", label: "About", menu: false },
  { icon: "system", label: "System", menu: true },
];

function fold(count: number, row: number, gap: number, peek: number, available: number) {
  const total = (n: number) => n * row + (n - 1) * gap;
  if (total(count) <= available) return total(count);
  let full = 0;
  while (full < count && total(full + 1) <= available) full++;
  while (full > 1 && total(full) + gap + peek > available) full--;
  return full < 1 ? Math.max(available, row) : total(full) + gap + peek;
}

function searchCard(s: Settings, deskWidth: number) {
  const size = clamp(num(s, "search_size"), 80, 150) / 100;
  const u = size * 0.5;
  const filters = on(s, "search_filters");
  const footer = on(s, "search_shortcuts");
  const list = on(s, "search_menu_on_open");
  const row = 56 * size;
  const peek = Math.round(row * 0.55);
  const chrome = (56 + (filters ? 46 : 0) + (footer ? 32 : 0) + (list ? 16 : 0)) * size + (footer ? 1 : 0) + (filters || list ? 1 : 0);
  const rows = fold(MENU.length, row, 0, peek, Math.min(560 - 5 - 112 - chrome, row * 7 + peek, 392));
  const w = Math.min(640 * u, deskWidth - 5);
  return { size, u, filters, footer, list, row, rows, x: (deskWidth - w) / 2, y: 56, w, h: Math.min(chrome + (list ? rows : 0), 550) * 0.5, r: 25 * u };
}

export function SearchPreview(p: PreviewProps) {
  const aresta = () => on(p.s, "plugin_search");
  const light = () => lightness(p.t.background) > 0.5;
  return (
    <Stage
      {...stageProps(p)}
      label="Search preview"
      height={280}
      caption={stockCaption(p, "plugin_search", "Omarchy's menu")}
      under={() => {
        const c = searchCard(p.s, p.width());
        return aresta() && frosted(p.s) ? <Frost x={c.x} y={c.y} w={c.w} h={c.h} r={c.r} image={wallpaperOf(p)} stage={{ width: p.width(), height: 280 }} /> : null;
      }}
      draw={(cx, w, h) => {
        const ink = p.t.foreground;
        if (!aresta()) return drawStockSearch(cx, p, w, h);
        const c = searchCard(p.s, w);
        const px = (n: number) => n * c.u;
        const font = (n: number) => Math.round(n * c.u);
        const line = alpha(ink, light() ? 0.1 : 0.12);
        const accented = p.s.search_selection === "accent";
        const rowInk = accented ? (lightness(p.t.accent) > 0.6 ? "#000000" : "#ffffff") : ink;
        const glass = glassPanels(p.s);
        cx.save();
        cx.translate(c.x, c.y);
        rounded(cx, 0, 0, c.w, c.h, c.r, glass ? alpha(p.t.background, effectiveAlpha(p.s)) : p.t.background, glass ? (light() ? black(0.14) : white(0.22)) : line);
        cx.beginPath();
        cx.roundRect(0, 0, c.w, c.h, c.r);
        cx.clip();
        const header = 28 * c.size;
        glyph(cx, "search", px(16), header / 2, { size: font(22), color: ink, opacity: 0.55 });
        textMiddle(cx, "Search...", px(16) + 0.963 * font(22) + 5, header / 2, { size: font(26), color: ink, opacity: 0.4 });
        let y = header;
        if (c.filters || c.list) {
          rounded(cx, px(16), y, c.w - px(32), 1, 0, line);
          y += 1;
        }
        if (c.filters) {
          const middle = y + 11.5 * c.size;
          MENU.filter((item) => item.menu || item.icon === "apps").forEach((item, i) => {
            const at = px(14) + i * px(40);
            rounded(cx, at, middle - px(16), px(32), px(32), px(16), alpha(ink, 0.08));
            glyph(cx, item.icon, at + px(16), middle, { size: font(16), color: ink, align: "center" });
          });
          y += 23 * c.size;
        }
        if (c.list) {
          const margin = 4 * c.size;
          const rowH = c.row * 0.5;
          const rowsH = c.rows * 0.5;
          const rowW = c.w - margin * 2;
          cx.save();
          cx.beginPath();
          cx.rect(margin, y + margin, rowW, rowsH);
          cx.clip();
          MENU.forEach((item, i) => {
            const top = y + margin + i * rowH;
            const middle = top + rowH / 2;
            const color = i ? ink : rowInk;
            if (!i) rounded(cx, margin, top, rowW, rowH, px(14), accented ? p.t.accent : light() ? black(0.12) : white(0.15));
            glyph(cx, item.icon, margin + px(26), middle, { size: font(20), color, align: "center" });
            textMiddle(cx, item.label, margin + px(52), middle - 0.5, { size: font(18), color });
            if (i) {
              if (item.menu) textMiddle(cx, "›", margin + rowW - px(10), middle, { size: font(18), color, opacity: 0.45, align: "right" });
              return;
            }
            const key = margin + rowW - px(32);
            rounded(cx, key, middle - px(10), px(20), px(20), px(5), accented ? alpha(color, 0.14) : light() ? "#ffffff" : white(0.12));
            textMiddle(cx, "↵", key + px(10), middle, { size: font(13), color, opacity: !accented && light() ? 0.6 : 1, align: "center" });
            textMiddle(cx, "Open", key - px(6), middle, { size: font(13), color, opacity: 0.7, align: "right" });
          });
          cx.restore();
          if (MENU.length * c.row > c.rows + 1) rounded(cx, margin + rowW + (margin - px(3)) / 2, y + margin, px(3), (rowsH * c.rows) / (MENU.length * c.row), px(1.5), alpha(ink, 0.3));
          y += margin * 2 + rowsH;
        }
        if (c.footer) {
          rounded(cx, 0, y, c.w, 1, 0, line);
          let right = c.w - px(16);
          for (const hint of [...(c.list ? ["↵ open"] : []), "esc close", "⌃1–9 filter"]) {
            textMiddle(cx, hint, right, y + 1 + 8 * c.size, { size: font(13), color: ink, opacity: 0.5, align: "right" });
            right -= textWidth(cx, hint, { size: font(13) }) + px(16);
          }
        }
        cx.restore();
      }}
    />
  );
}

function drawStockSearch(cx: Draw, p: PreviewProps, w: number, h: number) {
  rounded(cx, 1, 1, w - 2, h - 2, 9, alpha(p.t.background, 0.5));
  const rows = fold(MENU.length, 50, 3, 28, Math.min(560 - 10 - 36 - 34 - 6, 392)) * 0.5;
  const cardH = Math.min(38 + rows, 275);
  const r = on(p.s, "corners_enabled") ? num(p.s, "window_rounding") * 0.5 : 0;
  cx.save();
  cx.translate((w - 150) / 2, (h - cardH) / 2);
  rounded(cx, 0, 0, 150, cardH, r, p.t.background, p.t.accent);
  textMiddle(cx, "Go…", 9, 9 + 8.5, { size: 8, face: "mono", color: p.t.foreground, opacity: 0.58 });
  cx.beginPath();
  cx.rect(9, 29, 132, rows);
  cx.clip();
  MENU.forEach((item, i) => {
    const top = 29 + i * 26.5;
    const color = i ? p.t.foreground : p.t.accent;
    if (!i) rounded(cx, 9, top, 132, 25, r, alpha(p.t.foreground, 0.08));
    glyph(cx, item.icon, 22, top + 12.5, { size: 9, color, align: "center" });
    textMiddle(cx, item.label, 34, top + 12.5, { size: 8, weight: 500, face: "mono", color });
    if (item.menu) textMiddle(cx, "›", 137, top + 12.5, { size: 8, face: "mono", color, opacity: 0.36, align: "right" });
  });
  cx.restore();
}

interface PreviewWindow {
  x: number;
  y: number;
  w: number;
  h: number;
  focused: boolean;
  title: string;
  id?: string;
  label?: string;
}

const windowId = (o: PreviewWindow) => o.id ?? (o.focused ? "front" : "back");

type Hovered = ReturnType<typeof signal<string[]>>;

const lightsHover = (s: Settings, hovered: Hovered, windows: PreviewWindow[]) =>
  on(s, "traffic_lights_enabled") && on(s, "traffic_light_icons_on_hover")
    ? windows.map((o) => {
        const row = lightsRow(s, o.w);
        const id = windowId(o);
        const others = () => hovered().filter((other) => other !== id);
        return (
          <View
            class="absolute"
            testID={`lights-${id}`}
            style={{ left: o.x + row.x, top: o.y + row.y, width: row.w, height: row.h }}
            onMouseEnter={() => hovered.set([...others(), id])}
            onMouseLeave={() => hovered.set(others())}
          />
        );
      })
    : null;

const TITLE_BAR_STATES = [
  { id: "bar-focused", focused: true, title: "Terminal", label: "Focused" },
  { id: "bar-hover", focused: true, title: "Settings", label: "Pointer over the buttons" },
  { id: "bar-unfocused", focused: false, title: "Files", label: "Unfocused" },
];

const titleBarWindows = (w: number): PreviewWindow[] => {
  const x = w < 520 ? 16 : 40;
  return TITLE_BAR_STATES.map((state, i) => ({ ...state, x, y: 20 + i * 76, w: Math.max(0, w - 2 * x), h: 56 }));
};

export function TitleBarPreview(p: PreviewProps) {
  const hovered = signal<string[]>([]);
  return (
    <Stage
      {...stageProps(p)}
      label="Title bar preview"
      height={248}
      caption={stockCaption(p, "traffic_lights_enabled", "Omarchy's title bars")}
      draw={(cx, w, h) => {
        cx.save();
        cx.beginPath();
        cx.rect(0, 0, w, h);
        cx.clip();
        for (const o of titleBarWindows(w)) {
          drawWindow(cx, { s: p.s, t: p.t, ...o, hovered: o.id === "bar-hover" || hovered().includes(windowId(o)) });
          textMiddle(cx, o.label ?? "", o.x + o.w / 2, o.y + 42, { size: 11, color: palette(p.t).textSecondary, align: "center" });
        }
        cx.restore();
      }}
    >
      {() => lightsHover(p.s, hovered, titleBarWindows(p.width()))}
    </Stage>
  );
}

export function windowLayout(w: number) {
  const narrow = w < 520;
  const area = narrow ? w : w - 196;
  const loupe = { x: narrow ? Math.round((w - 148) / 2) : w - 172, y: narrow ? 224 : 24, size: 148 };
  const windows: PreviewWindow[] = [
    { x: 24, y: 28, w: Math.round(area * 0.52), h: 116, focused: false, title: "", label: "Unfocused" },
    { x: Math.round(area * 0.38), y: 72, w: area - Math.round(area * 0.38) - 24, h: 116, focused: true, title: "", label: "Focused" },
  ];
  return { height: narrow ? 412 : 224, loupe, windows };
}

export function WindowPreview(p: PreviewProps) {
  const middle = () => mix(p.t.background, p.t.foreground, p.t.light ? 0.22 : 0.42);
  return (
    <Stage
      {...stageProps(p)}
      image={null}
      label="Window preview"
      height={() => windowLayout(p.width()).height}
      caption={stockCaption(p, "windows_enabled", "Omarchy's window style")}
      draw={(cx, w, h) => {
        const { loupe, windows } = windowLayout(w);
        const surface = middle();
        const ink = inkOn(surface);
        rounded(cx, 0, 0, w, h, 10, surface);
        cx.save();
        cx.beginPath();
        cx.roundRect(0, 0, w, h, 10);
        cx.clip();
        for (const o of windows) {
          drawWindow(cx, { s: p.s, t: p.t, ...o, bare: true });
          textMiddle(cx, o.label ?? "", o.focused ? o.x + o.w / 2 : o.x + 14, o.focused ? o.y + o.h / 2 : o.y + 20, { size: 12, weight: 500, color: p.t.foreground, align: o.focused ? "center" : "left" });
        }
        drawCorner(cx, { s: p.s, t: p.t, ...loupe, zoom: 4, ink: alpha(ink, 0.35) });
        const rounding = on(p.s, "windows_enabled") && on(p.s, "corners_enabled") && num(p.s, "window_rounding") > 0;
        textMiddle(cx, rounding ? "Corner at 4×, dashed circle" : "Corner at 4×", loupe.x + loupe.size / 2, loupe.y + loupe.size + 16, { size: 10, color: ink, align: "center" });
        cx.restore();
      }}
    />
  );
}

interface Pill {
  id: "wifi" | "bluetooth" | "media" | "focus" | "theme" | "power" | "display" | "sound";
  x: number;
  y: number;
  w: number;
  h: number;
  r: number;
}

function controlCenter(s: Settings, w: number, h: number) {
  const halo = on(s, "control_center_halo");
  const pad = halo ? 6 : 0;
  const x = w - 10 - 166 - pad;
  const pills: Pill[] = [];
  let y = 35 + pad;
  const media = on(s, "cc_media");
  const links = (["wifi", "bluetooth"] as const).filter((id) => on(s, `cc_${id}`));
  if (links.length || media) {
    const pillH = media ? (links.length === 1 ? 80 : 37) : 28;
    links.forEach((id, i) => pills.push({ id, x, y: y + i * (pillH + 6), w: media ? 80 : 166, h: pillH, r: Math.min(pillH / 2, 18) }));
    if (media) pills.push({ id: "media", x: links.length ? x + 86 : x, y, w: 80, h: 80, r: 13 });
    y += (media ? 80 : links.length * pillH + (links.length - 1) * 6) + 5;
  }
  if (on(s, "cc_focus")) pills.push({ id: "focus", x, y, w: 100, h: 28, r: 14 });
  pills.push({ id: "theme", x: x + 105, y, w: 28, h: 28, r: 14 }, { id: "power", x: x + 138, y, w: 28, h: 28, r: 14 });
  y += 28;
  for (const id of ["display", "sound"] as const) {
    if (!on(s, `cc_${id}`)) continue;
    pills.push({ id, x, y: y + 5, w: 166, h: 31, r: 14 });
    y += 36;
  }
  return { pills, frame: { x: x - pad, y: 35, w: 166 + pad * 2, h: Math.min(h - 43, y - 35 + pad) }, halo };
}

const STATUS = [
  { key: "cc_bar_network", path: WIFI },
  { key: "cc_bar_bluetooth", path: "M5 3 L11 9 L8 11.5 V0.5 L11 3 L5 9" },
  { key: "cc_bar_audio", path: "M2 4.5 H4.5 L8 1.5 V10.5 L4.5 7.5 H2 Z M10.5 4 Q12 6 10.5 8 M12.5 2.5 Q15 6 12.5 9.5" },
  { key: "cc_bar_monitor", path: "M1 6.5 H4.5 L6.5 2 L9.5 10.5 L11.5 6.5 H15" },
  { key: "cc_bar_power", path: "M2.5 2.5 H11.5 Q13 2.5 13 4 V8 Q13 9.5 11.5 9.5 H2.5 Q1 9.5 1 8 V4 Q1 2.5 2.5 2.5 Z M15 5 V7 M3.5 5 H9 V7 H3.5 Z" },
];

export function ControlCenterPreview(p: PreviewProps) {
  const enabled = () => on(p.s, "control_center_enabled");
  const stock = () => !enabled() && !on(p.s, "plugin_bar");
  return (
    <Stage
      {...stageProps(p)}
      label="Control Center preview"
      height={254}
      caption={() => (enabled() ? "" : stock() ? "Omarchy's bar" : "Omarchy's individual bar icons")}
      under={() => {
        if (!enabled() || !frosted(p.s)) return null;
        const { pills, frame, halo } = controlCenter(p.s, p.width(), 254);
        const behind = { image: wallpaperOf(p), stage: { width: p.width(), height: 254 } };
        return (
          <View class="absolute inset-0">
            {halo ? <Frost {...frame} {...behind} r={18} /> : null}
            {pills.map(({ x, y, w, h, r }) => <Frost x={x} y={y} w={w} h={h} r={r} {...behind} />)}
          </View>
        );
      }}
      draw={(cx, w, h) => {
        if (stock()) return drawStockBar(cx, p, w);
        const look = palette(p.t);
        const ink = look.text;
        const dark = lightness(p.t.background) < 0.5;
        cx.save();
        cx.beginPath();
        cx.roundRect(1, 1, w - 2, h - 2, 9);
        cx.clip();
        rounded(cx, 1, 1, w - 2, 29, 0, alpha(p.t.background, num(p.s, "bar_opacity") / 100));
        cx.restore();
        textMiddle(cx, "Ghostty", 13, 15.5, { size: 12, weight: 500, color: ink });
        const time = formatClock(p.now(), String(p.s.clock_format));
        let right = w - 13;
        textMiddle(cx, time, right, 15.5, { size: 12, color: ink, align: "right" });
        right -= textWidth(cx, time, { size: 12 }) + 14;
        if (enabled()) {
          right -= 16;
          for (const [top, dot] of [[9, 10.5], [16, 2.5]]) {
            rounded(cx, right, top, 16, 6, 3, undefined, ink, 1.2);
            rounded(cx, right + dot, top + 1.5, 3, 3, 1.5, ink);
          }
          right -= 14;
        }
        for (const icon of STATUS.filter((i) => (p.battery || i.key !== "cc_bar_power") && (!enabled() || on(p.s, i.key))).reverse()) {
          right -= 16;
          svg(cx, icon.path, right, 9.5, { stroke: ink, width: 1.4 });
          right -= 14;
        }
        if (!enabled()) return;
        const glass = glassPanels(p.s);
        const { pills, frame, halo } = controlCenter(p.s, w, h);
        const raised = dark ? lighter(p.t.background, 1.35) : p.t.background;
        const fill = glass ? alpha(raised, effectiveAlpha(p.s)) : halo ? (dark ? raised : lighter(p.t.background, 1 / 1.04)) : p.t.background;
        const edge = dark ? white(0.22) : black(0.12);
        if (halo) rounded(cx, frame.x, frame.y, frame.w, frame.h, 18, glass ? alpha(p.t.background, clamp(panelAlpha(p.s) * 0.48, 0.24, 0.55)) : p.t.background, glass ? (dark ? white(0.16) : black(0.12)) : look.separator);
        const label = { size: 9, weight: 500, color: ink };
        for (const pill of pills) {
          const { id, x, y, w: width, h: height, r } = pill;
          rounded(cx, x, y, width, height, r, id === "theme" && dark ? "#ffffff" : fill, id === "theme" && dark ? white(0.95) : edge);
          const middle = y + height / 2;
          if (id === "wifi" || id === "bluetooth" || id === "focus") {
            rounded(cx, x + 5, middle - 9, 18, 18, 9, id === "focus" ? look.control : dark ? "#ffffff" : p.t.accent);
            textMiddle(cx, id === "wifi" ? "Wi-Fi" : id === "bluetooth" ? "Bluetooth" : "Focus", x + 28, middle, { ...label, width: width - 34 });
          } else if (id === "media") {
            const art = cx.createLinearGradient(x + 7, 0, x + 27, 0);
            art.addColorStop(0, p.t.accent);
            art.addColorStop(0.6, "#db34f2");
            art.addColorStop(1, "#ff9230");
            cx.beginPath();
            cx.roundRect(x + 7, y + 7, 20, 20, 5);
            cx.fillStyle = art;
            cx.fill();
            textTop(cx, "Now Playing", x + 7, y + 31, { ...label, width: 66 });
            [0, 13, 26].forEach((dx) => rounded(cx, x + 24.5 + dx, y + 68, 5, 5, 2.5, alpha(ink, 0.72)));
          } else if (id === "theme") {
            const tone = dark ? "#16181c" : ink;
            rounded(cx, x + 9, y + 9, 10, 10, 5, undefined, tone, 1.2);
            cx.beginPath();
            cx.arc(x + 14, y + 14, 5, -Math.PI / 2, Math.PI / 2);
            cx.fillStyle = tone;
            cx.fill();
          } else if (id === "power") rounded(cx, x + 10, y + 10, 8, 8, 4, alpha(ink, 0.78));
          else {
            textTop(cx, id === "display" ? "Display" : "Sound", x + 9, y + 5, label);
            rounded(cx, x + 9, y + 20, 148, 4, 2, alpha(ink, 0.18));
            rounded(cx, x + 9, y + 20, 148 * (id === "display" ? 0.72 : 0.56), 4, 2, dark ? "#ffffff" : "#1f2328");
          }
        }
      }}
    />
  );
}

const APPS: { icon: Glyph; name: string; top: string; bottom: string }[] = [
  { icon: "folder", name: "Files", top: "#4aa8ff", bottom: "#0a6cf0" },
  { icon: "terminal", name: "Terminal", top: "#48484a", bottom: "#1c1c1e" },
  { icon: "music", name: "Music", top: "#ff6b78", bottom: "#fa233b" },
  { icon: "calculator", name: "Calculator", top: "#ffb340", bottom: "#ff9500" },
  { icon: "gear", name: "Settings", top: "#aeaeb2", bottom: "#7c7c80" },
];

function switcherStrip(w: number) {
  const zoom = Math.min(0.7, (w - 40) / 618);
  return { zoom, x: (w - 618 * zoom) / 2, y: (190 - 156 * zoom) / 2, w: 618 * zoom, h: 156 * zoom, r: 47 * zoom };
}

function drawStockSwitcher(cx: Draw, p: PreviewProps, w: number, h: number) {
  const ink = p.t.foreground;
  const sw = Math.min(190, Math.floor((w - 72) / 2));
  const sh = Math.round(sw * 0.6);
  const top = Math.round((h - sh - 38) / 2);
  const left = Math.round(w / 2 - 20 - sw);
  [1, 2].forEach((current, side) => {
    const x = left + side * (sw + 40);
    rounded(cx, x, top, sw, sh, 6, mix(p.t.background, ink, 0.18), current === 2 ? p.t.accent : mix(p.t.background, ink, 0.35), current === 2 ? 2 : 1);
    [1, 2, 3, 4, 5].forEach((n, i) => {
      const at = x + 12 + i * 12;
      if (n === current) rounded(cx, at - 3, top + 7, 6, 6, 1.5, ink);
      else textMiddle(cx, String(n), at, top + 10, { size: 9, color: ink, align: "center" });
    });
    const tiles = current === 1 ? 1 : 2;
    const tw = (sw - 12 - (tiles - 1) * 5) / tiles;
    for (let i = 0; i < tiles; i++) rounded(cx, x + 6 + i * (tw + 5), top + 20, tw, sh - 26, 0, p.t.background, i === 0 ? p.t.accent : "#595959", 1.5);
  });
  svg(cx, "M1 6 H17 M12 1 L17 6 L12 11", w / 2 - 9, top + sh / 2 - 6, { stroke: ink, width: 1.8 });
  const keys = [{ label: "Super", width: 52 }, { label: "Tab", width: 40 }];
  let x = w / 2 - 55;
  keys.forEach(({ label, width }, i) => {
    if (i) textMiddle(cx, "+", x + 9, top + sh + 26, { size: 12, color: ink, align: "center" });
    x += i * 18;
    rounded(cx, x, top + sh + 14, width, 24, 6, p.t.background, mix(p.t.background, ink, 0.3));
    textMiddle(cx, label, x + width / 2, top + sh + 26, { size: 12, weight: 500, color: ink, align: "center" });
    x += width;
  });
}

export function drawSwitcher(cx: Draw, p: PreviewProps, w: number, h: number) {
  if (!on(p.s, "switcher_enabled")) return drawStockSwitcher(cx, p, w, h);
  const dark = lightness(p.t.background) < 0.5;
  const ink = p.t.foreground;
  const surface = mix(p.t.background, ink, 0.1);
  const glass = glassPanels(p.s);
  const strip = switcherStrip(w);
  const z = strip.zoom;
  const a = on(p.s, "panels_blur") ? Math.max(0.5, panelAlpha(p.s)) : panelAlpha(p.s);
  cx.save();
  cx.translate(strip.x, strip.y);
  rounded(cx, 0, 0, strip.w, strip.h, strip.r, glass ? alpha(surface, a) : surface, glass ? (dark ? white(0.22) : black(0.14)) : alpha(ink, 0.12));
  const sheen = cx.createLinearGradient(0, 1, 0, strip.h - 1);
  sheen.addColorStop(0, white(dark ? 0.07 : 0.22));
  sheen.addColorStop(0.45, white(0));
  cx.beginPath();
  cx.roundRect(1, 1, strip.w - 2, strip.h - 2, strip.r - 1);
  cx.fillStyle = sheen;
  cx.fill();
  APPS.forEach((app, i) => {
    const x = (26 + i * 116) * z;
    const y = 27 * z;
    if (i === 1) rounded(cx, x, y, 102 * z, 102 * z, 27 * z, alpha(ink, 0.28));
    const tile = 78 * z;
    const tx = x + 12 * z;
    const ty = y + 12 * z;
    const paint = cx.createLinearGradient(0, ty, 0, ty + tile);
    paint.addColorStop(0, app.top);
    paint.addColorStop(1, app.bottom);
    cx.beginPath();
    cx.roundRect(tx + 1, ty + 1, tile - 2, tile - 2, 18 * z - 1);
    cx.fillStyle = paint;
    cx.fill();
    rounded(cx, tx, ty, tile, tile, 18 * z, undefined, black(0.12));
    glyph(cx, app.icon, tx + tile / 2, ty + tile / 2, { size: Math.round(40 * z), color: "#ffffff", align: "center" });
    if (i !== 1) return;
    const size = Math.round(13 * z);
    textTop(cx, app.name, x + 51 * z, 146 * z - Math.round(1.069 * size), { size, weight: 500, color: ink, align: "center" });
  });
  cx.restore();
}

export function SwitcherPreview(p: PreviewProps) {
  return (
    <Stage
      {...stageProps(p)}
      label="App switcher preview"
      height={190}
      caption={stockCaption(p, "switcher_enabled", "Omarchy's workspace shortcuts")}
      under={() => {
        if (!on(p.s, "switcher_enabled") || !frosted(p.s)) return null;
        return (
          <View testID="switcher-frost" class="absolute inset-0">
            <Frost {...switcherStrip(p.width())} image={wallpaperOf(p)} stage={{ width: p.width(), height: 190 }} />
          </View>
        );
      }}
      draw={(cx, w, h) => drawSwitcher(cx, p, w, h)}
    />
  );
}

export function QuakePreview(p: PreviewProps) {
  const screen = () => p.screen ?? { ...QUAKE_SCREEN, consoleArea: QUAKE_SCREEN.height - 29 };
  const free = () => p.s.quake_position === "free";
  const { motion } = p;
  const active = p.quakeActive;
  const look = () => palette(p.t);
  const base = () => quakePanel(screen().width, screen().consoleArea, String(p.s.quake_position), num(p.s, "quake_width"), num(p.s, "quake_height"), num(p.s, "quake_center"));
  const pressed = signal(false);
  const focused = signal(false);
  const layout = () => {
    const scale = Math.min(Math.max(0, p.width()) / screen().width, 256 / screen().height);
    const w = Math.round(screen().width * scale);
    const h = Math.round(screen().height * scale);
    const center = motion.drag() ?? base().x;
    const target = ((h - 17) * (active() ? base().h : 50)) / 100;
    const frame = quakeMotion(active() ? motion.displayStyle() : "dynamic", motion.progress(), (w * center) / 100, (w * base().w) / 100, target, 70 * scale, 11 * scale);
    return { scale, w, h, center, target, frame };
  };
  const limit = () => 2 + base().w / 2;
  const tenths = (value: number) => Math.round(value * 10) / 10;
  const commit = (value: number) => {
    motion.drag.set(null);
    p.set("quake_center", clamp(tenths(value), limit(), 100 - limit()));
  };
  const nudge = (step: number) => {
    motion.keepGripFocus.current = true;
    commit(base().x + step);
  };
  const cancel = () => {
    pressed.set(false);
    motion.drag.set(null);
  };
  let origin = 0;
  const draw = (cx: Draw) => {
    const { scale, w, h, target, frame } = layout();
    if (w <= 0) return;
    cx.save();
    cx.beginPath();
    cx.roundRect(0, 0, w, h, 9);
    cx.clip();
    cx.fillStyle = black(0.6 * quakeRamp(motion.progress(), 0, 1));
    cx.fillRect(0, 0, w, h);
    const opacity = num(p.s, "bar_opacity") / 100;
    cx.fillStyle = alpha(p.t.background, opacity + (1 - opacity) * (active() ? frame.barFill : 0));
    cx.fillRect(0, 0, w, 17);
    glyph(cx, "arch", 10, 8.5, { size: 9, color: look().text });
    textMiddle(cx, `${formatClock(p.now(), "HH:mm")}`, w - 10, 8.5, { size: 9, weight: 500, color: look().text, align: "right" });
    const native = w * Math.min(1, (2 * Math.floor(screen().consoleArea / 2)) / screen().width);
    const width = active() ? frame.width : native;
    cx.translate(active() ? frame.x : (w - native) / 2, 16 + frame.y);
    cx.globalAlpha = frame.opacity;
    if (active()) {
      const outline = new Path2D(quakeOutline(width, frame.height, quakeRadius(num(p.s, "quake_radius") * scale, frame.growth, 10 * scale), false));
      cx.fillStyle = p.t.background;
      cx.fill(outline);
    } else rounded(cx, 0, 0, width, frame.height, on(p.s, "corners_enabled") ? num(p.s, "window_rounding") * scale : 0, p.t.background);
    cx.beginPath();
    cx.rect(0, 0, width, frame.height);
    cx.clip();
    textTop(cx, ">_", width / 2, frame.shift + (target - lineHeight(13, "mono")) / 2, { size: 13, face: "mono", color: look().text, align: "center", opacity: frame.content * frame.opacity });
    cx.restore();
    rounded(cx, 0, 0, w, h, 9, undefined, look().controlBorder);
  };
  const grip = () => {
    const { w, h, center, frame, target } = layout();
    const bottom = 16 + frame.y + target;
    return { left: clamp((w * center) / 100 - 32, 5, Math.max(5, w - 69)), top: (h - bottom < 48 ? bottom : h) - 40 };
  };
  return (
    <View class="px-3 pb-3 pt-1.5 items-center" style={{ opacity: p.disabled ? 0.4 : 1 }} accessibilityLabel="Quake preview">
      <View class="w-full" onLayout={(e) => p.onWidth(e.bounds.size.width)}>
        <View class="relative overflow-hidden" style={{ width: layout().w || 1, height: layout().h || 1, borderRadius: 9, marginLeft: Math.max(0, Math.floor((p.width() - layout().w - 1) / 2)) }}>
          <Wallpaper src={wallpaperOf(p)} class="absolute inset-0 w-full h-full" />
          <Canvas class="absolute inset-0" draw={draw} />
          {active() && free() && base().w < 96 ? (
            <View
              class="absolute"
              focusable
              role="adjustable"
              accessibilityLabel="Move Quake horizontally"
              accessibilityValue={{ min: limit(), max: 100 - limit(), now: tenths(layout().center), text: `${tenths(layout().center)}%` }}
              ref={(view: ViewRef) => {
                if (!motion.keepGripFocus.current) return;
                motion.keepGripFocus.current = false;
                setTimeout(() => view.focus(), 0);
              }}
              style={{ ...grip(), width: 64, height: 32 }}
              onFocus={() => focused.set(true)}
              onBlur={() => focused.set(false)}
              onKeyDown={(e) => {
                if (e.key === "ArrowLeft") nudge(-1);
                else if (e.key === "ArrowRight") nudge(1);
                else if (e.key === "Escape") cancel();
              }}
              onStartShouldSetResponder={() => true}
              onResponderTerminationRequest={() => false}
              onResponderGrant={(e) => {
                origin = e.pageX;
                pressed.set(true);
                motion.drag.set(base().x);
              }}
              onResponderMove={(e) => {
                if (pressed()) motion.drag.set(clamp(base().x + ((e.pageX - origin) * 100) / Math.max(1, layout().w), limit(), 100 - limit()));
              }}
              onResponderRelease={() => {
                const value = motion.drag();
                const held = pressed();
                pressed.set(false);
                if (held && value !== null) commit(value);
              }}
              onResponderTerminate={cancel}
            >
              <Canvas
                class="w-full h-full"
                draw={(cx) => {
                  const ink = pressed() ? look().accentText : look().text;
                  rounded(cx, 0, 0, 64, 32, 16, pressed() ? p.t.accent : p.t.background, focused() ? p.t.accent : look().controlBorder);
                  svg(cx, "M6 4L2 8L6 12M32 4L36 8L32 12", 13, 8, { stroke: ink, width: 1.6 });
                  svg(cx, "M14 5.5h.2M19 5.5h.2M24 5.5h.2M14 10.5h.2M19 10.5h.2M24 10.5h.2", 13, 8, { stroke: ink, width: 2.8 });
                }}
              />
            </View>
          ) : null}
        </View>
      </View>
      <View class="w-full flex-row items-center justify-between gap-3 h-[26px] px-2.5 mt-2.5">
        <Text class="flex-1 mb-0.5 text-[12px] text-muted-foreground truncate">{on(p.s, "quake_expand") ? "Preview opens the console on your desktop" : "Omarchy's layout and slide"}</Text>
        <ActionButton label="Preview" disabled={!active()} onPress={p.previewQuake} />
      </View>
    </View>
  );
}

export function stageRatio(screen?: { width: number; height: number }): number {
  const sc = screen ?? QUAKE_SCREEN;
  return clamp(sc.height / Math.max(1, sc.width), 0.42, 0.625);
}

const sceneWindows = (night: boolean, w: number, h: number): PreviewWindow[] => [
  { x: Math.round(w * 0.07), y: Math.round(h * 0.17), w: Math.floor(w * 0.5), h: Math.round(h * 0.62), focused: false, title: "seba@omarchy — ~" },
  { x: Math.round(w * 0.43), y: Math.round(h * 0.3), w: Math.round(w * 0.48), h: Math.round(h * 0.56), focused: true, title: night ? "Dark theme" : "Light theme" },
];

function drawScene(cx: Draw, p: PreviewProps, night: boolean, w: number, h: number, hovered: string[]) {
  const id = String(p.s[night ? "dark_theme" : "light_theme"]);
  const t = p.themes.find((theme) => theme.id === id) ?? p.t;
  const ink = night ? "#f2f2f2" : "#1c1c1e";
  const line = night ? white(0.22) : black(0.16);
  cx.save();
  cx.beginPath();
  cx.roundRect(0, 0, w, h, 9);
  cx.clip();
  const sky = cx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, night ? "#26324f" : "#cfe6ff");
  sky.addColorStop(1, night ? "#07090f" : "#fff1d6");
  cx.fillStyle = sky;
  cx.fillRect(0, 0, w, h);
  cx.fillStyle = night ? black(0.45) : white(0.65);
  cx.fillRect(0, 0, w, 16);
  glyph(cx, "arch", 12, 8, { size: 9, color: ink });
  textMiddle(cx, night ? "Dark" : "Light", w - 12, 7, { size: 9, weight: 500, color: ink, align: "right" });
  const [back, front] = sceneWindows(night, w, h);
  drawWindow(cx, { s: p.s, t, ...back, hovered: hovered.includes("back") });
  [0.8, 0.55, 0.7, 0.4].forEach((part, i) => rounded(cx, back.x + 10, back.y + 38 + i * 12, Math.round((w * 0.5 - 20) * part), 6, 3, line));
  drawWindow(cx, { s: p.s, t, ...front, hovered: hovered.includes("front") });
  rounded(cx, front.x + 10, front.y + 40, front.w - 20, 22, 6, night ? white(0.1) : black(0.06));
  rounded(cx, front.x + 10, front.y + 70, Math.round((front.w - 20) * 0.45), 8, 4, line);
  cx.restore();
}

function drawStockWipe(cx: Draw, p: PreviewProps, w: number, h: number) {
  drawScene(cx, p, true, w, h, []);
  for (const clip of wipePieces(w, h, 0.5)) {
    cx.save();
    cx.beginPath();
    clip.forEach(([x, y], i) => (i ? cx.lineTo(x, y) : cx.moveTo(x, y)));
    cx.closePath();
    cx.clip();
    drawScene(cx, p, false, w, h, []);
    cx.restore();
  }
}

export function drawFallback(cx: Draw, p: PreviewProps, w: number, h: number, hovered: string[]) {
  const { motion } = p;
  const progress = 1 - motion.cover();
  const katana = (motion.playing() ? motion.playingStyle() : p.s.transitions_style) === "katana";
  const trace = (points: Point[]) => {
    cx.beginPath();
    points.forEach(([x, y], i) => (i ? cx.lineTo(x, y) : cx.moveTo(x, y)));
    cx.closePath();
  };
  const paint = ({ color, points }: { color: string; points: Point[] }) => {
    trace(points);
    cx.fillStyle = color;
    cx.fill();
  };
  const pieces = katana ? katanaPieces(w, h, progress) : wipePieces(w, h, progress).map((clip) => ({ clip, dx: 0, dy: 0, shadow: null, seam: null }));
  for (const { clip, dx, dy, shadow, seam } of pieces) {
    cx.save();
    cx.translate(dx, dy);
    cx.beginPath();
    cx.rect(0, 0, w, h);
    cx.clip();
    if (shadow) paint(shadow);
    trace(clip);
    cx.clip();
    drawScene(cx, p, motion.fromDark(), w, h, hovered);
    if (seam) paint(seam);
    cx.restore();
  }
  if (katana) katanaSlash(w, h, progress).forEach(paint);
}

export function AnimationPreview(p: PreviewProps) {
  const { motion } = p;
  const look = () => palette(p.t);
  const active = () => on(p.s, "transitions_enabled") && !p.disabled;
  const hovered = signal<string[]>([]);
  const stage = signal({ width: 0, height: 0 });
  const caption = () => (active() ? (motion.dark() ? "Next: Dark to Light" : "Next: Light to Dark") : "Omarchy's default transitions");
  const height = () => Math.round(p.width() * stageRatio(p.screen)) || 1;
  const outgoingStyle = computed(() => (motion.playing() ? motion.playingStyle() : String(p.s.transitions_style)));
  const outgoing = () => {
    if (!active()) return null;
    const style = outgoingStyle();
    const scene = <Canvas class="absolute inset-0" draw={(cx, size) => drawScene(cx, p, motion.fromDark(), size.width, size.height, hovered())} />;
    if (style !== "wipe" && style !== "katana") return <View class="absolute inset-0" style={{ opacity: motion.cover() }}>{scene}</View>;
    if (!shadersAvailable()) return <Canvas class="absolute inset-0" draw={(cx, size) => drawFallback(cx, p, size.width, size.height, hovered())} />;
    return (
      <ShaderEffect class="absolute inset-0" source={style === "wipe" ? WIPE : KATANA} progress={1 - motion.cover()}>
        {scene}
      </ShaderEffect>
    );
  };
  return (
    <View class="p-3" accessibilityLabel="Transition preview">
      <View class="w-full" onLayout={(e) => p.onWidth(e.bounds.size.width)}>
        <View
          class="relative overflow-hidden w-full"
          style={{ height: height(), borderRadius: 10, backgroundColor: look().controlSoft, borderWidth: 1, borderColor: look().separator }}
        >
          <View class="absolute" style={{ left: 0, top: 0, right: 0, bottom: 0 }} accessibilityLabel={active() && motion.playing() ? "Transition playing" : "Transition at rest"} onLayout={(e) => (e.bounds.size.width !== stage().width || e.bounds.size.height !== stage().height ? stage.set(e.bounds.size) : undefined)}>
            <Canvas class="absolute inset-0" draw={(cx, size) => (active() ? drawScene(cx, p, motion.dark(), size.width, size.height, hovered()) : drawStockWipe(cx, p, size.width, size.height))} />
            {outgoing}
            {() => active() && lightsHover(p.s, hovered, sceneWindows(false, stage().width, stage().height))}
          </View>
        </View>
      </View>
      <View class="flex-row items-center justify-between gap-3 h-[26px] px-2.5 mt-2.5">
        <Text class="flex-1 mb-0.5 text-[12px] text-muted-foreground truncate">{caption()}</Text>
        <ActionButton label="Preview" disabled={!active()} onPress={motion.playTransition} />
      </View>
    </View>
  );
}

const AUTH_HEIGHT = 484;
const authorizationCard = (s: Settings, w: number) => {
  const summary = on(s, "authorization_summary") && on(s, "authorization_ai");
  const width = Math.min(w - 48, 336);
  const height = summary ? 396 : on(s, "authorization_ai") ? 310 : 287;
  return { summary, x: Math.floor((w - width) / 2), y: Math.floor((AUTH_HEIGHT - height) / 2), w: width, h: height };
};

export function drawAuthorization(cx: Draw, p: PreviewProps, w: number) {
  const ink = p.t.foreground;
  const styled = on(p.s, "windows_enabled");
  const power = styled && on(p.s, "corners_enabled") ? clamp(num(p.s, "window_rounding_power"), 1, 10) : 2;
  const radius = styled && on(p.s, "corners_enabled") ? ((Math.min(20, Math.round((num(p.s, "window_rounding") * 2) / power)) * power) / 2) * 0.9 : 0;
  const neutral = styled && on(p.s, "border_enabled");
  const edge = (neutral ? num(p.s, "border_size") : 2) * 0.9;
  const card = authorizationCard(p.s, w);
  const link = linkColor(p.t);
  rounded(cx, 1, 1, w - 2, AUTH_HEIGHT - 2, 9, alpha(p.t.background, 0.32));
  cx.save();
  cx.translate(card.x, card.y);
  const corner = radius + edge;
  const outline = superellipse(edge / 2, edge / 2, card.w - edge / 2, card.h - edge / 2, [corner, corner, corner, corner], power);
  if (!styled || on(p.s, "shadow_enabled"))
    softShadow(cx, outline, (styled ? num(p.s, "shadow_range") : 16) * 0.9, styled ? num(p.s, "shadow_active_opacity") / 100 : 0.21, (styled ? num(p.s, "shadow_offset") : 0) * 0.9);
  const shape = new Path2D(outline);
  cx.fillStyle = p.t.background;
  cx.fill(shape);
  if (edge > 0) {
    cx.strokeStyle = neutral ? black(num(p.s, p.t.light ? "border_light_opacity" : "border_dark_opacity") / 100) : p.t.accent;
    cx.lineWidth = edge;
    cx.stroke(shape);
  }
  const x = 20;
  const inner = card.w - 40;
  const middle = card.w / 2;
  const original = on(p.s, "authorization_original");
  textTop(cx, original ? "Authorize running command" : "Run a command as root?", middle, 69, { size: 15, weight: 500, color: ink, align: "center" });
  let y = 97;
  rounded(cx, x, y, inner, card.summary ? 143 : 34, 8, alpha(ink, 0.065), alpha(ink, 0.1));
  const mono = { size: 13, weight: 500, face: "mono" as const };
  textTop(cx, "/usr/bin/echo", x + 11, y + 9, { ...mono, color: link });
  textTop(cx, " oi", x + 11 + textWidth(cx, "/usr/bin/echo", mono), y + 9, { ...mono, color: ink });
  if (original) rounded(cx, x + inner - 29, y + 8, 18, 18, 9, alpha(link, 0.16));
  textMiddle(cx, "ⓘ", x + inner - 20, y + 16, { size: 14, color: link, align: "center" });
  y += 34;
  if (card.summary) {
    rounded(cx, x + 11, y - 2, inner - 22, 1, 0, alpha(ink, 0.14));
    for (const [title, text] of [["What it does", "Prints \"oi\" in the terminal."], ["System impact", "No files change. Root access is optional."]]) {
      textTop(cx, title, x + 11, y + 5, { size: 11, weight: 500, color: ink });
      textTop(cx, text, x + 11, y + 22, { size: 12, color: ink, opacity: 0.86, width: inner - 22 });
      y += 40;
    }
    textMiddle(cx, "Hide", middle, y + 13, { size: 12, weight: 500, color: link, align: "center" });
    y += 29;
  }
  y += 7;
  if (on(p.s, "authorization_ai") && !card.summary) {
    textTop(cx, "Explain command   Ctrl+E", middle, y - 1, { size: 12, weight: 500, color: link, align: "center" });
    y += 23;
  }
  textTop(cx, "Enter your password to allow this.", middle, y + 3, { size: 12, color: ink, align: "center" });
  y += 27;
  rounded(cx, x, y, inner, 28, 6, alpha(ink, 0.065), alpha(ink, 0.12));
  rounded(cx, x + 8, y + 6, 16, 16, 8, p.t.accent);
  textMiddle(cx, p.user.charAt(0).toUpperCase(), x + 16, y + 14, { size: 10, weight: 500, color: palette(p.t).accentText, align: "center" });
  textMiddle(cx, p.user, x + 32, y + 13, { size: 12, color: ink });
  svg(cx, "M0 0 H4.4 L2.2 3.2 Z", x + inner - 14.5, y + 12.5, { fill: palette(p.t).textSecondary });
  y += 35;
  rounded(cx, x, y, inner, 28, 6, alpha(ink, 0.065), alpha(ink, 0.16));
  rounded(cx, x - 1.25, y - 1.25, inner + 2.5, 30.5, 7.25, undefined, alpha(p.t.accent, 0.55), 1.25);
  rounded(cx, x + 9, y + 7, 1.5, 14, 0, alpha(ink, 0.72));
  textMiddle(cx, "Password", x + 13, y + 13, { size: 12, color: ink, opacity: 0.55 });
  y += 41;
  const half = (inner - 8) / 2;
  rounded(cx, x, y, half, 30, 6, alpha(ink, 0.105));
  rounded(cx, x + half + 8, y, half, 30, 6, p.t.accent);
  textMiddle(cx, "Cancel", x + half / 2, y + 15, { size: 13, weight: 500, color: ink, align: "center" });
  textMiddle(cx, "Run", x + half * 1.5 + 8, y + 15, { size: 13, weight: 500, color: palette(p.t).accentText, align: "center" });
  cx.restore();
}

function drawStockAuthorization(cx: Draw, p: PreviewProps, w: number) {
  const ink = p.t.foreground;
  const face = "ui" as const;
  rounded(cx, 1, 1, w - 2, AUTH_HEIGHT - 2, 9, alpha(p.t.background, 0.5));
  const title = "Authorize running command";
  const command = "/usr/bin/echo oi";
  const titleH = lineHeight(13, face);
  const commandH = lineHeight(12, face);
  const headerH = titleH + 3 + commandH + 16;
  const headerW = Math.min(w - 48, Math.max(textWidth(cx, title, { size: 13, face }), textWidth(cx, command, { size: 12, face })) + 28);
  const r = on(p.s, "corners_enabled") ? Math.min(12, Math.round(num(p.s, "window_rounding") * 0.5)) : 0;
  let y = (AUTH_HEIGHT - (headerH + 11 + 62 + 11 + 28)) / 2;
  rounded(cx, (w - headerW) / 2, y, headerW, headerH, r, p.t.background);
  textTop(cx, title, w / 2, Math.round(y + 8), { size: 13, face, color: ink, align: "center" });
  textTop(cx, command, w / 2, Math.round(y + 8 + titleH + 3), { size: 12, face, color: ink, opacity: 0.6, align: "center" });
  y += headerH + 11;
  const inputW = Math.min(w - 48, 320);
  const x = (w - inputW) / 2;
  rounded(cx, x, y, inputW, 62, r, p.t.background, p.t.accent, 2);
  svg(cx, "M5 9 V6 A4 4 0 0 1 13 6 V9", x + 16, y + 20, { stroke: p.t.accent, width: 2.2 });
  svg(cx, "M2.5 9 H15.5 A1.5 1.5 0 0 1 17 10.5 V19.5 A1.5 1.5 0 0 1 15.5 21 H2.5 A1.5 1.5 0 0 1 1 19.5 V10.5 A1.5 1.5 0 0 1 2.5 9 Z", x + 16, y + 20, { fill: p.t.accent });
  rounded(cx, x + 48, y + 20, 2, 22, 0, ink);
  textMiddle(cx, "Enter password...", x + 52, y + 31, { size: 18, face, color: ink, opacity: 0.36 });
  y += 73;
  const cancelW = textWidth(cx, "Cancel", { size: 12, face }) + 24;
  rounded(cx, (w - cancelW) / 2, y, cancelW, 28, r, p.t.background);
  textMiddle(cx, "Cancel", w / 2, y + 14, { size: 12, face, color: ink, opacity: 0.72, align: "center" });
}

export function AuthorizationPreview(p: PreviewProps) {
  const aresta = () => on(p.s, "authorization_enabled");
  const badge = (): JSX.Element => {
    if (!aresta() || p.width() <= 0) return null;
    const card = authorizationCard(p.s, p.width());
    const left = card.x + card.w / 2 - 23;
    const top = card.y + 16;
    return (
      <View class="absolute" style={{ left, top, width: 46, height: 46 }}>
        <Image src={lock} class="w-full h-full" />
        <Canvas
          class="absolute inset-0"
          draw={(cx) => {
            rounded(cx, 27, 27, 19, 19, 4.5, "#24252b", "#888888");
            textMiddle(cx, ">_", 36.5, 35.5, { size: 10, face: "mono", color: "#ffffff", align: "center" });
          }}
        />
      </View>
    );
  };
  return (
    <Stage {...stageProps(p)} label="Authorization preview" top={6} height={AUTH_HEIGHT} caption={() => (aresta() ? "" : "Omarchy's dialog")} draw={(cx, w) => (aresta() ? drawAuthorization(cx, p, w) : drawStockAuthorization(cx, p, w))}>
      {badge}
    </Stage>
  );
}

type Run = [text: string, color: string, weight?: number];

const themeWindows = (t: OmarchyTheme, w: number): PreviewWindow[] => {
  const width = Math.round(Math.min(312, Math.max(252, w * 0.45)));
  return [
    { x: 22, y: 18, w: Math.round(Math.min(392, Math.max(240, w * 0.565))), h: 174, focused: false, title: "seba@omarchy — ~/aresta" },
    { x: w - width - 20, y: 34, w: width, h: 162, focused: true, title: t.name },
  ];
};

export function drawTheme(cx: Draw, p: PreviewProps, w: number, h: number, hovered: string[]) {
  const { t } = p;
  const look = palette(t);
  const [red, orange, yellow, green, cyan, blue, magenta] = fullAnsi(t);
  const ink = t.foreground;
  const muted = t.dark_foreground ?? t.muted ?? look.textSecondary;
  const selection = t.selection ?? alpha(t.accent, 0.25);
  const selectionInk = t.selection && luminance(t.selection) > 0.35 ? "#111113" : t.selection || !t.light ? "#ffffff" : "#111113";
  const small = { size: 9, color: ink };
  cx.save();
  cx.beginPath();
  cx.roundRect(1, 1, w - 2, h - 2, 9);
  cx.clip();

  const [terminal, app] = themeWindows(t, w);
  drawWindow(cx, { s: p.s, t, ...terminal, hovered: hovered.includes("back") });
  cx.save();
  cx.beginPath();
  cx.rect(terminal.x, terminal.y + 30, terminal.w, terminal.h - 30);
  cx.clip();
  const lines: Run[][] = [
    [["~/aresta", blue, 700], [" ", ink], ["main", magenta], [" ", ink], ["❯", green], [" cargo test --quiet", ink]],
    [["   Compiling", cyan], [" aresta-settings ", ink], ["v0.4.2", muted]],
    [["warning", yellow, 700], [":", muted], [" ", ink], ["unused", orange], [" token ", ink], ["brown", t.brown ?? orange]],
    [["test", muted], [" theme::load_toml  ... ", ink], ["ok", green, 700]],
    [["test", muted], [" bar::live_preview ... ", ink], ["ok", green, 700]],
    [["test", muted], [" contrast::aa_min  ... ", ink], ["FAILED", red, 700]],
    [["diff", blue], [" ", ink], ["+14", green], [" ", ink], ["-3", red], ["  ", ink], ["2 files changed", muted]],
  ];
  lines.forEach((runs, row) => {
    let x = terminal.x + 10;
    for (const [value, color, weight] of runs) {
      const lettering = { size: 10, face: "mono" as const, color, weight };
      textTop(cx, value, x, terminal.y + Math.round(38.3 + row * 19.76), lettering);
      x += textWidth(cx, value, lettering);
    }
  });
  cx.restore();

  const left = app.x;
  const top = app.y + 30;
  const bottom = app.y + app.h;
  drawWindow(cx, { s: p.s, t, ...app, hovered: hovered.includes("front") });
  cx.save();
  cx.beginPath();
  cx.roundRect(left, top, app.w, bottom - top, [0, 0, 10, 10]);
  cx.clip();
  cx.fillStyle = t.lighter_background ?? mix(t.background, ink, 0.04);
  cx.fillRect(left, top, 92, bottom - top);
  cx.fillStyle = alpha(ink, 0.08);
  cx.fillRect(left + 91, top, 1, bottom - top);
  [["Inbox", look.accentText, look.accentText], ["Projects", cyan, ink], ["Notes", magenta, muted], ["Archive", orange, muted]].forEach(([name, dot, color], i) => {
    const y = top + 8 + i * 22;
    if (i === 0) rounded(cx, left + 7, y, 78, 18, 5, t.accent);
    rounded(cx, left + 13, y + 6.5, 5, 5, 2.5, dot);
    textMiddle(cx, name, left + 23, y + 8, { size: 9, weight: 500, color });
  });
  cx.restore();

  const x = left + 104;
  const width = app.w - 116;
  const badge = t.light ? "light" : "dark";
  const label = { size: 9, weight: 500 };
  const badgeWidth = textWidth(cx, badge, label) + 12;
  textMiddle(cx, "Theme Preview", x, top + 17, { size: 11, weight: 700, color: t.bright_foreground ?? ink, width: width - badgeWidth - 6 });
  rounded(cx, x + width - badgeWidth, top + 10.5, badgeWidth, 15, 7.5, t.darker_background ?? mix(t.background, ink, 0.08));
  textMiddle(cx, badge, x + width - badgeWidth / 2, top + 17, { ...label, color: muted, align: "center" });
  rounded(cx, x, top + 33, width, 23, 5, selection);
  let at = x + 7;
  for (const [value, weight] of [["Selected item uses ", 400], ["selection", 700], [" tint", 400]] as const) {
    textTop(cx, value, at, top + 38, { size: 9, weight, color: selectionInk });
    at += textWidth(cx, value, { size: 9, weight });
  }
  rounded(cx, x, top + 63, width, 24, 6, t.dark_background ?? mix(t.background, ink, 0.04), alpha(ink, 0.08));
  textMiddle(cx, "Adaptive tint", x + 8, top + 74, small);
  rounded(cx, x + width - 30, top + 69, 22, 12, 6, t.accent);
  rounded(cx, x + width - 18.5, top + 70.5, 9, 9, 4.5, "#ffffff");
  const apply = textWidth(cx, "Apply", label) + 18;
  textMiddle(cx, t.name, x, bottom - 21, { ...small, color: muted, width: width - apply - 8 });
  rounded(cx, x + width - apply, bottom - 29.5, apply, 19, 5, t.accent);
  textMiddle(cx, "Apply", x + width - apply / 2, bottom - 21, { ...label, color: look.accentText, align: "center" });

  const chip = `${t.name} · ${t.light ? "Light" : "Dark"}`;
  const chipText = { size: 11, weight: 500, color: t.light ? "#1c1e22" : "#eceef2" };
  const chipWidth = textWidth(cx, chip, chipText) + 29;
  rounded(cx, 10, h - 30, chipWidth, 21, 10.5, t.light ? white(0.82) : "rgba(18,20,24,0.78)", t.light ? black(0.12) : white(0.16));
  rounded(cx, 18, h - 23, 7, 7, 3.5, t.accent);
  textMiddle(cx, chip, 31, h - 19.5, chipText);
  cx.restore();
}

export function ThemeStage(p: PreviewProps) {
  const hovered = signal<string[]>([]);
  return (
    <Stage
      {...stageProps(p)}
      label="Theme preview"
      height={236}
      draw={(cx, w, h) => drawTheme(cx, p, w, h, hovered())}
    >
      {() => lightsHover(p.s, hovered, themeWindows(p.t, p.width()))}
    </Stage>
  );
}

export const PREVIEWS: Record<string, (p: PreviewProps) => unknown> = {
  wallpaper: WallpaperPreview,
  wallpaper_gallery: WallpaperGallery,
  bar: BarPreview,
  dock: DockPreview,
  search: SearchPreview,
  titlebars: TitleBarPreview,
  windows: WindowPreview,
  cc: ControlCenterPreview,
  switcher: SwitcherPreview,
  quake_preview: QuakePreview,
  animation_preview: AnimationPreview,
  authorization_preview: AuthorizationPreview,
};
