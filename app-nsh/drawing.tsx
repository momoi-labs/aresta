import type { CanvasRenderingContext2D } from "nsh";
import { Canvas, Image, Path2D, signal, Text, View, type JSX } from "nsh";
import { GLYPHS } from "./glyphs";
import { luminance, type OmarchyTheme, type Settings } from "./data";

export type Draw = CanvasRenderingContext2D;

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
export const alpha = (hex: string, a: number) => `rgba(${channels(hex).join(",")},${a})`;
export const white = (a: number) => `rgba(255,255,255,${a})`;
export const black = (a: number) => `rgba(0,0,0,${a})`;
export const mix = (from: string, to: string, a: number) => {
  const b = channels(to);
  return `#${channels(from).map((c, i) => Math.round(c * (1 - a) + b[i] * a).toString(16).padStart(2, "0")).join("")}`;
};
export const lightness = (hex: string) => {
  const c = channels(hex);
  return (Math.max(...c) + Math.min(...c)) / 510;
};
export const lighter = (hex: string, factor: number) => {
  const c = channels(hex);
  const top = Math.max(...c);
  const value = Math.min(255, top * factor);
  return `#${c.map((v) => Math.round(top ? (v * value) / top : value).toString(16).padStart(2, "0")).join("")}`;
};

export const palette = (t: OmarchyTheme) => ({
  text: t.foreground,
  background: t.background,
  accent: t.accent,
  accentText: luminance(t.accent) > 0.3 ? "#111113" : "#ffffff",
  control: mix(t.background, t.foreground, 0.14),
  controlSoft: mix(t.background, t.foreground, 0.09),
  controlBorder: alpha(t.foreground, 0.1),
  separator: alpha(t.foreground, 0.1),
  textSecondary: mix(t.background, t.foreground, 0.62),
});

export const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};

export const inkOn = (surface: string) => (contrast("#ffffff", surface) >= contrast("#000000", surface) ? "#ffffff" : "#000000");

export const elevatedSurface = (t: OmarchyTheme) => (t.light ? "#ffffff" : mix(t.background, t.foreground, 0.16));

function readableColor(from: string, t: OmarchyTheme, surfaces: string[], minimum: number) {
  const readable = (color: string) => surfaces.every((surface) => contrast(color, surface) >= minimum);
  for (const end of [t.foreground, inkOn(t.background)]) {
    for (let step = 0; step <= 10; step++) {
      const color = mix(from, end, step / 10);
      if (readable(color)) return color;
    }
  }
  return inkOn(t.background);
}

export const linkColor = (t: OmarchyTheme, surfaces: string[] = [t.background], minimum = 5) => readableColor(t.accent, t, surfaces, minimum);
export const mutedColor = (t: OmarchyTheme, surfaces: string[] = [t.background], minimum = 4.5) => readableColor(palette(t).textSecondary, t, surfaces, minimum);

export function badgeInk(t: OmarchyTheme) {
  const surface = palette(t).accentText;
  return contrast(t.accent, surface) >= 4.5 ? t.accent : inkOn(surface);
}

export function rounded(cx: Draw, x: number, y: number, w: number, h: number, r: number | number[], fill?: string, border?: string, line = 1) {
  if (w <= 0 || h <= 0) return;
  const limit = Math.min(w, h) / 2;
  const radii = Array.isArray(r) ? r.map((v) => Math.min(v, limit)) : Math.min(r, limit);
  if (fill) {
    const inset = border ? line : 0;
    cx.beginPath();
    cx.roundRect(x + inset, y + inset, w - 2 * inset, h - 2 * inset, Array.isArray(radii) ? radii.map((v) => Math.max(0, v - inset)) : Math.max(0, radii - inset));
    cx.fillStyle = fill;
    cx.fill();
  }
  if (!border) return;
  const inner = Array.isArray(radii) ? radii.map((v) => Math.max(0, v - line / 2)) : Math.max(0, radii - line / 2);
  cx.beginPath();
  cx.roundRect(x + line / 2, y + line / 2, w - line, h - line, inner);
  cx.strokeStyle = border;
  cx.lineWidth = line;
  cx.stroke();
}

export function svg(cx: Draw, path: string, x: number, y: number, paint: { stroke?: string; width?: number; fill?: string; join?: "round" | "miter" | "bevel"; cap?: "round" | "butt" }) {
  cx.save();
  cx.translate(x, y);
  const shape = new Path2D(path);
  if (paint.fill) {
    cx.fillStyle = paint.fill;
    cx.fill(shape);
  }
  if (paint.stroke) {
    cx.strokeStyle = paint.stroke;
    cx.lineWidth = paint.width ?? 1;
    cx.lineCap = paint.cap ?? "round";
    cx.lineJoin = paint.join ?? "round";
    cx.stroke(shape);
  }
  cx.restore();
}

const FACES = {
  ui: { family: "\"Noto Sans\", sans-serif", ascent: 1.069, descent: 0.293 },
  mono: { family: "monospace", ascent: 0.9231, descent: 0.3077 },
  sans: { family: "sans-serif", ascent: 0.905, descent: 0.212 },
};

export interface Lettering {
  size: number;
  color: string;
  weight?: number;
  face?: keyof typeof FACES;
  align?: "left" | "center" | "right";
  opacity?: number;
  width?: number;
}

export const lineHeight = (size: number, face: keyof typeof FACES = "ui") => Math.round(FACES[face].ascent * size) + Math.round(FACES[face].descent * size);

function setFont(cx: Draw, o: Pick<Lettering, "size" | "weight" | "face">) {
  cx.font = `${o.weight ?? 400} ${o.size}px ${FACES[o.face ?? "ui"].family}`;
}

export function textWidth(cx: Draw, value: string, o: Pick<Lettering, "size" | "weight" | "face">) {
  setFont(cx, o);
  return cx.measureText(value).width;
}

export function textTop(cx: Draw, value: string, x: number, top: number, o: Lettering) {
  setFont(cx, o);
  let shown = value;
  if (o.width !== undefined && cx.measureText(shown).width > o.width) {
    while (shown && cx.measureText(`${shown}…`).width > o.width) shown = shown.slice(0, -1);
    shown = shown ? `${shown}…` : "";
  }
  cx.save();
  cx.globalAlpha = o.opacity ?? 1;
  cx.fillStyle = o.color;
  cx.textAlign = o.align ?? "left";
  cx.textBaseline = "alphabetic";
  cx.fillText(shown, x, top + Math.round(FACES[o.face ?? "ui"].ascent * o.size));
  cx.restore();
}

export function textMiddle(cx: Draw, value: string, x: number, middle: number, o: Lettering) {
  textTop(cx, value, x, Math.round(middle - lineHeight(o.size, o.face) / 2), o);
}

export type Glyph = keyof typeof GLYPHS;

export function glyph(cx: Draw, name: Glyph, x: number, middle: number, o: { size: number; color: string; align?: "left" | "center"; opacity?: number }) {
  const { advance, path } = GLYPHS[name];
  const top = Math.round(middle - lineHeight(o.size, "mono") / 2);
  cx.save();
  cx.globalAlpha = o.opacity ?? 1;
  cx.translate(o.align === "center" ? x - (advance * o.size) / 2 : x, top + Math.round(FACES.mono.ascent * o.size));
  cx.scale(o.size / 1000, o.size / 1000);
  cx.fillStyle = o.color;
  cx.fill(new Path2D(path));
  cx.restore();
}

export function Wallpaper(p: { src: unknown; class: string; style?: Record<string, string | number> }) {
  return <View class={p.class} style={p.style}>{() => (p.src ? <Image src={p.src as string} class="w-full h-full" style={{ objectFit: "cover" }} /> : null)}</View>;
}

export function Stage(p: { label: string; t: OmarchyTheme; image: unknown; height: number | (() => number); caption?: () => string; top?: number; draw: (cx: Draw, w: number, h: number) => void; width: () => number; onWidth: (w: number) => void; disabled?: boolean; under?: () => JSX.Element; onMouseEnter?: () => void; onMouseLeave?: () => void; children?: JSX.Element }) {
  const look = palette(p.t);
  const lettered = signal(0);
  const height = () => (typeof p.height === "function" ? p.height() : p.height);
  return (
    <View class="px-3 pb-3" style={{ paddingTop: p.top ?? 12, opacity: p.disabled ? 0.4 : 1 }} accessibilityLabel={p.label}>
      <View class="relative overflow-hidden" style={{ height: height(), borderRadius: 10, backgroundColor: look.controlSoft }} onLayout={(e) => p.onWidth(e.bounds.size.width)} onMouseEnter={p.onMouseEnter} onMouseLeave={p.onMouseLeave}>
        {() => (p.image ? <Image src={p.image as string} class="absolute" style={{ left: 1, top: 1, right: 1, bottom: 1, borderRadius: 9, objectFit: "cover" }} /> : null)}
        {() => (p.under && p.width() > 0 ? p.under() : null)}
        <Text accessible={false} class="absolute text-[11px] opacity-0" onLayout={(e) => (e.bounds.size.width !== lettered() ? lettered.set(e.bounds.size.width) : undefined)}>Lettering</Text>
        <Canvas
          class="absolute inset-0"
          draw={(cx, size) => {
            lettered();
            p.draw(cx, size.width, size.height);
            rounded(cx, 0, 0, size.width, size.height, 10, undefined, look.separator);
          }}
        />
        {p.children}
      </View>
      {() => (p.caption?.() ? <Text class="mt-2 px-2.5 text-[12px] leading-[17px] text-muted-foreground">{p.caption()}</Text> : null)}
    </View>
  );
}

export function Frost(p: { x: number; y: number; w: number; h: number; r: number; image: unknown; stage: { width: number; height: number } }) {
  return (
    <View class="absolute overflow-hidden" style={{ left: p.x, top: p.y, width: Math.max(0, p.w), height: Math.max(0, p.h), borderRadius: p.r }}>
      {() =>
        p.image ? (
          <Image
            src={p.image as string}
            class="absolute"
            style={{ left: 1 - p.x, top: 1 - p.y, width: p.stage.width - 2, height: p.stage.height - 2, objectFit: "cover", filter: "blur(12px) saturate(1.25)" }}
          />
        ) : null
      }
    </View>
  );
}

const OFFSCREEN = 10000;

export function superellipse(left: number, top: number, right: number, bottom: number, radii: number[], power: number) {
  let path = "";
  for (let corner = 0; corner < 4; corner++) {
    const radius = Math.max(0, Math.min(radii[corner], (right - left) / 2, (bottom - top) / 2));
    for (let step = 0; step <= 32; step++) {
      const angle = ((180 + corner * 90 + step * 2.8125) * Math.PI) / 180;
      const across = Math.cos(angle);
      const down = Math.sin(angle);
      const x = (corner === 0 || corner === 3 ? left + radius : right - radius) + radius * Math.sign(across) * Math.abs(across) ** (2 / power);
      const y = (corner < 2 ? top + radius : bottom - radius) + radius * Math.sign(down) * Math.abs(down) ** (2 / power);
      path += `${path ? " L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`;
    }
  }
  return `${path} Z`;
}

export function softShadow(cx: Draw, path: string, reach: number, strength: number, dy: number, hollow?: string) {
  cx.save();
  if (hollow) cx.clip(new Path2D(`M-4000 -4000 H8000 V8000 H-4000 Z ${hollow}`), "evenodd");
  cx.translate(-OFFSCREEN, 0);
  cx.shadowBlur = reach;
  cx.shadowOffsetX = OFFSCREEN;
  cx.shadowOffsetY = dy;
  cx.fillStyle = "#000000";
  for (const pass of [Math.min(1, strength), Math.min(1, strength - 1)]) {
    if (pass <= 0) continue;
    cx.shadowColor = black(pass);
    cx.fill(new Path2D(path));
  }
  cx.restore();
}

const CONTROLS = [
  { icon: "×", color: "#ff5f57" },
  { icon: "−", color: "#febc2e" },
  { icon: "□", color: "#28c840" },
];

const TITLE_BAR = 30;

function windowFrame(s: Settings) {
  const flag = (key: string) => s[key] === true;
  const num = (key: string) => Number(s[key] ?? 0);
  const styled = flag("windows_enabled");
  const corners = styled && flag("corners_enabled");
  const power = corners ? Math.max(1, Math.min(10, num("window_rounding_power"))) : 2;
  const radius = corners ? (Math.min(20, Math.round((num("window_rounding") * 2) / power)) * power) / 2 : 0;
  const neutral = styled && flag("border_enabled");
  const border = neutral ? Math.floor(num("border_size")) : 2;
  const size = Math.floor(num("traffic_light_size"));
  const inset = Math.round((TITLE_BAR - size) / 2);
  const edge = radius + border;
  const row = border + inset + size / 2;
  const side = row >= edge ? inset : inset + Math.round(edge - edge * (1 - ((edge - row) / edge) ** power) ** (1 / power));
  const gap = inset + border;
  const lights = flag("title_bar_tile_button") ? [...CONTROLS, { icon: "◫", color: "#8e8e93" }] : CONTROLS;
  return { styled, power, radius, neutral, border, size, inset, side, gap, lights, lightsWidth: lights.length * size + (lights.length - 1) * gap };
}

export function lightsRow(s: Settings, w: number) {
  const { side, inset, size, lightsWidth } = windowFrame(s);
  return { x: s.traffic_lights_position === "right" ? w - lightsWidth - side : side, y: inset, w: lightsWidth, h: size };
}

const edgeColor = (s: Settings, t: OmarchyTheme, focused: boolean) => {
  if (windowFrame(s).neutral) return black(Number(s[t.light ? "border_light_opacity" : "border_dark_opacity"] ?? 0) / 100);
  return focused ? t.accent : "rgba(89,89,89,0.667)";
};

export function drawCorner(cx: Draw, o: { s: Settings; t: OmarchyTheme; x: number; y: number; size: number; zoom: number; ink: string }) {
  const { radius, border, power } = windowFrame(o.s);
  const r = radius * o.zoom;
  const edge = border * o.zoom;
  const inset = 12;
  const reach = inset + edge;
  const far = o.size * 3;
  const outer = r > 0 ? r + edge : 0;
  const inner = superellipse(reach, reach, far, far, [r, r, r, r], power);
  cx.save();
  cx.translate(o.x, o.y);
  cx.beginPath();
  cx.roundRect(0, 0, o.size, o.size, 8);
  cx.clip();
  cx.fillStyle = o.t.background;
  cx.fill(new Path2D(inner));
  if (edge > 0) {
    cx.fillStyle = edgeColor(o.s, o.t, true);
    cx.fill(new Path2D(`${superellipse(inset, inset, far + edge, far + edge, [outer, outer, outer, outer], power)} ${inner}`), "evenodd");
  }
  if (r > 0) {
    cx.beginPath();
    cx.arc(reach + r, reach + r, r, Math.PI, Math.PI * 1.5);
    cx.setLineDash([5, 4]);
    cx.strokeStyle = o.t.accent;
    cx.lineWidth = 1.5;
    cx.stroke();
  }
  cx.restore();
  rounded(cx, o.x, o.y, o.size, o.size, 8, undefined, o.ink);
}

export function drawWindow(cx: Draw, o: { s: Settings; t: OmarchyTheme; x: number; y: number; w: number; h: number; focused: boolean; title: string; hovered?: boolean; bare?: boolean }) {
  const { s, t, w, h, focused } = o;
  const flag = (key: string) => s[key] === true;
  const num = (key: string) => Number(s[key] ?? 0);
  const { styled, power, radius, border, size, inset, side, gap, lights, lightsWidth } = windowFrame(s);
  const aresta = flag("traffic_lights_enabled");
  const content = String(s.title_bar_content);
  const showTitle = !aresta || content !== "icon";
  const showIcon = !aresta || content !== "title";
  const right = s.traffic_lights_position === "right";
  const outer = styled ? radius + border : 0;
  const barRadius = Math.max(0, Math.floor(radius - 2));
  const bodyRadius = Math.max(0, Math.floor(radius) - 1);
  const barColor = t.lighter_background && t.lighter_background !== t.background ? t.lighter_background : t.selection || t.background;

  cx.save();
  cx.translate(o.x, o.y);
  if (!styled) {
    for (let i = 0; i < 16; i++) {
      const ring = new Path2D();
      ring.roundRect(-border - i - 1, -border - i - 1, w + 2 * (border + i + 1), h + 2 * (border + i + 1), i + 1);
      ring.roundRect(-border - i, -border - i, w + 2 * (border + i), h + 2 * (border + i), i);
      cx.fillStyle = black((0x35 / 255) * (1 - (i + 0.5) / 16) ** 3);
      cx.fill(ring, "evenodd");
    }
  } else if (flag("shadow_enabled")) {
    const reach = Math.floor((Math.min(Math.floor(num("shadow_range")), 60) * 4) / 3 + 0.5);
    const corner = radius > 0 ? Math.floor(radius + border - border * (Math.SQRT2 - 1) * Math.max(2 - power, 0)) : 0;
    const hollow = Math.ceil(radius);
    const strength = Math.floor((num(focused ? "shadow_active_opacity" : "shadow_inactive_opacity") * 255) / 100 + 0.5) / 255;
    softShadow(
      cx,
      superellipse(-border, -border, w + border, h + border, [corner, corner, corner, corner], power),
      (reach * 2) / 3,
      2 * strength,
      Math.floor(num("shadow_offset")),
      `M${hollow} ${hollow} H${Math.floor(w) - hollow} V${Math.floor(h) - hollow} H${hollow} Z`,
    );
  }
  cx.fillStyle = o.bare ? t.background : barColor;
  cx.fill(new Path2D(superellipse(0, 0, w, h, [barRadius, barRadius, bodyRadius, bodyRadius], power)));
  cx.fillStyle = t.background;
  if (!o.bare) cx.fill(new Path2D(superellipse(0, TITLE_BAR, w, h, [0, 0, bodyRadius, bodyRadius], power)));
  if (border > 0) {
    cx.fillStyle = edgeColor(s, t, focused);
    cx.fill(
      new Path2D(`${superellipse(-border, -border, w + border, h + border, [outer, outer, outer, outer], power)} ${superellipse(0, 0, w, h, [radius, radius, radius, radius], power)}`),
      "evenodd",
    );
  }

  if (o.bare) return cx.restore();

  const icon = 18;
  const iconGap = Math.round((aresta ? side : 10) * 0.6);
  const between = w - 2 * side - 4 * gap - 2 * lightsWidth;
  const middle = aresta && s.title_align === "center" && between >= icon + iconGap + 40;
  const areaWidth = !aresta ? w - 140 : middle ? between : w - 2 * side - 2 * gap - lightsWidth;
  const areaX = !aresta ? 10 : middle ? (w - areaWidth) / 2 : right ? side : side + 2 * gap + lightsWidth;
  const lettering = { size: 12, face: "mono" as const, color: t.foreground };
  const titleWidth = showTitle ? Math.max(0, Math.min(textWidth(cx, o.title, lettering), areaWidth - (showIcon ? icon + iconGap : 0))) : 0;
  const total = (showIcon ? icon : 0) + (showIcon && showTitle ? iconGap : 0) + titleWidth;
  const slack = !aresta || s.title_align === "left" ? 0 : areaWidth - total;
  let x = areaX + Math.round(s.title_align === "center" ? slack / 2 : slack);
  if (showIcon) {
    rounded(cx, x, 6, icon, icon, 5, t.accent);
    textMiddle(cx, o.title.charAt(0), x + icon / 2, 15, { size: 11, weight: 700, face: "sans", color: t.background, align: "center" });
    x += icon + iconGap;
  }
  if (showTitle) textMiddle(cx, o.title, x, 15, { ...lettering, width: titleWidth + 0.5 });

  if (aresta) {
    const start = lightsRow(s, w).x;
    (right ? [...lights].reverse() : lights).forEach((light, i) => {
      const at = start + i * (size + gap);
      rounded(cx, at, inset, size, size, Math.floor(size / 2), focused || !flag("traffic_lights_grey_inactive") ? light.color : "rgba(142,142,147,0.6)");
      if (o.hovered || !flag("traffic_light_icons_on_hover")) textMiddle(cx, light.icon, at + size / 2, inset + size / 2, { size: Math.round(size * 0.62), face: "sans", color: black(0.6), align: "center" });
    });
  } else {
    ["−", "□", "◫", "×"].forEach((glyph, i) => {
      const at = w - 114 + i * 28;
      rounded(cx, at, 5, 20, 20, 0, barColor);
      textMiddle(cx, glyph, at + 10, 15, { size: 12, face: "sans", color: t.foreground, align: "center" });
    });
  }
  cx.restore();
}
