export type Point = [x: number, y: number];

const SLANT = -0.18;
const KATANA_ANGLE = -Math.PI / 6;
const FAR = 4;

export function wipePieces(w: number, h: number, progress: number): Point[][] {
  const reach = (w / 2 + (Math.abs(SLANT) * h) / 2 + 4) * progress;
  const center = (y: number) => w / 2 + SLANT * (y - h / 2);
  const far = FAR * (w + h);
  return [-1, 1].map((side) => [
    [side * far, 0],
    [center(0) + side * reach, 0],
    [center(h) + side * reach, h],
    [side * far, h],
  ]);
}

function katanaCenter(aspect: number): Point {
  const fract = (value: number) => value - Math.floor(value);
  const q = [0.1031, 0.103, 0.0973].map((scale) => fract(7 * scale));
  const mixed = q[0] * (q[1] + 33.33) + q[1] * (q[2] + 33.33) + q[2] * (q[0] + 33.33);
  const [x, y, z] = q.map((value) => value + mixed);
  return [(fract((x + y) * z) - 0.5) * 0.1 * aspect, (fract((x + z) * y) - 0.5) * 0.1];
}

const KATANA_INK = "#2a2d31";
const KATANA_PAPER = "#f4f1ea";
const KATANA_ACCENT = "#c4473a";
const JOLT_BANDS = 3;
const SLASH_POINTS = 48;

export interface Shape {
  color: string;
  points: Point[];
}

export interface KatanaPiece {
  clip: Point[];
  dx: number;
  dy: number;
  shadow: Shape | null;
  seam: Shape | null;
}

const unit = (value: number) => Math.min(1, Math.max(0, value));

function smoothstep(from: number, to: number, value: number): number {
  const x = unit((value - from) / (to - from));
  return x * x * (3 - 2 * x);
}

function katanaCut(w: number, h: number, progress: number) {
  const aspect = w / h;
  const d = [Math.cos(KATANA_ANGLE), Math.sin(KATANA_ANGLE)];
  const n = [-d[1], d[0]];
  const c = katanaCenter(aspect);
  const extent = (axis: number[]) => 0.5 * (Math.abs(axis[0]) * aspect + Math.abs(axis[1])) + Math.abs(c[0] * axis[0] + c[1] * axis[1]);
  const halfAlong = extent(d);
  return {
    d,
    n,
    halfAlong,
    halfAcross: extent(n),
    head: (1 - (1 - unit(progress / 0.2)) ** 3) * 1.04,
    tail: smoothstep(0, 1, (progress - 0.07) / 0.24) * 1.04,
    along: (part: number) => (part - 0.5) * 2 * halfAlong,
    at: (along: number, across: number): Point => [w / 2 + (c[0] + d[0] * along + n[0] * across) * h, h / 2 + (c[1] + d[1] * along + n[1] * across) * h],
  };
}

export function katanaPieces(w: number, h: number, progress: number): KatanaPiece[] {
  const { d, n, halfAlong, halfAcross, head, along, at } = katanaCut(w, h, progress);
  const x = unit((progress - 0.26) / 0.74);
  const eased = (x * x * (3 - 2 * x) + x * x) / 2;
  const apart = halfAcross * 1.03 * eased;
  const jolt = 0.006 * smoothstep(0.02, 0.12, progress) * (1 - smoothstep(0.12, 0.34, progress));
  const far = (FAR * (w + h)) / h;
  const overlap = 0.5 / h;
  const stops = Array.from({ length: JOLT_BANDS + 1 }, (_, i) => head - 0.15 + (0.15 * i) / JOLT_BANDS);
  const bands = jolt > 0 ? [-far, ...stops.map(along), far].slice(1).map((to, i) => ({ from: i ? along(stops[i - 1]) : -far, to, pull: 1 - smoothstep(0, 1, (i - 0.5) / JOLT_BANDS) })) : [{ from: -far, to: far, pull: 0 }];
  return [-1, 1].flatMap((side) =>
    bands.map(({ from, to, pull }) => {
      const shift = side * (halfAlong * 0.9 * eased + jolt * pull);
      const strip = (start: number, end: number, inner: number, outer: number) => [at(start - shift, side * inner), at(end - shift, side * inner), at(end - shift, side * outer), at(start - shift, side * outer)];
      const cut = Math.min(to, along(head));
      return {
        clip: strip(from, to + overlap, 0, far),
        dx: (side * n[0] * apart + d[0] * shift) * h,
        dy: (side * n[1] * apart + d[1] * shift) * h,
        shadow: eased > 0 ? { color: "rgba(42, 45, 49, 0.28)", points: strip(from, to, -Math.min(apart, 0.014 * (1 - eased)), 0) } : null,
        seam: progress > 0 && cut > from ? { color: KATANA_INK, points: strip(from, cut, 0, 0.0022) } : null,
      };
    }),
  );
}

export function katanaSlash(w: number, h: number, progress: number): Shape[] {
  const { head, tail, along, at } = katanaCut(w, h, progress);
  if (progress <= 0 || head - tail < 0.001) return [];
  const parts = Array.from({ length: SLASH_POINTS + 1 }, (_, i) => tail + ((head - tail) * i) / SLASH_POINTS);
  const blade = (part: number) => smoothstep(tail, tail + (head - tail) * 0.75 + 0.0001, part) * (1 - smoothstep(head - 0.035, head, part));
  const accent = (part: number) => smoothstep(tail + 0.06, tail + 0.06 + (head - tail) * 0.6 + 0.0001, part) * (1 - smoothstep(head - 0.16, head - 0.08, part));
  const ribbon = (color: string, center: number, width: (part: number) => number) => ({
    color,
    points: [...parts.map((part) => at(along(part), center - width(part))), ...[...parts].reverse().map((part) => at(along(part), center + width(part)))],
  });
  return [
    ribbon(KATANA_INK, 0, (part) => (0.011 + 0.0024) * blade(part)),
    ribbon(KATANA_PAPER, 0, (part) => 0.011 * blade(part)),
    ribbon(KATANA_ACCENT, 0.011 * 2.4 + 0.004, (part) => 0.0016 * accent(part)),
  ];
}

export const WIPE = `
fn shade(uv: vec2f) -> vec4f {
  let color = sample_content(uv);
  let progress = nsh.progress;
  if (progress <= 0.0) { return color; }
  if (progress >= 1.0) { return vec4f(0.0); }
  let slant = -0.18;
  let p = uv * nsh.size;
  let center = 0.5 * nsh.size.x + slant * (p.y - 0.5 * nsh.size.y);
  let reach = 0.5 * nsh.size.x + abs(slant) * 0.5 * nsh.size.y + 4.0;
  let edge = (abs(p.x - center) - reach * progress) / sqrt(1.0 + slant * slant);
  return vec4f(color.rgb, color.a * clamp(edge + 0.5, 0.0, 1.0));
}
`;

export const KATANA = `
const SEED: f32 = 7.0;
const INTENSITY: f32 = 1.0;
const DIR: f32 = -0.5235987755982988;
const INK: vec4f = vec4f(0.16470588, 0.17647059, 0.19215686, 1.0);
const PAPER: vec4f = vec4f(0.95686275, 0.94509804, 0.91764706, 1.0);
const ACCENT: vec4f = vec4f(0.76862745, 0.27843137, 0.22745098, 1.0);

fn hash22(p: vec2f) -> vec2f {
  var q = fract(vec3f(p.x, p.y, p.x) * vec3f(0.1031, 0.1030, 0.0973));
  q = q + vec3f(dot(q, q.yzx + vec3f(33.33)));
  return fract((q.xx + q.yz) * q.zy);
}

fn half_extent(axis: vec2f, aspect: f32) -> f32 {
  return 0.5 * (abs(axis.x) * aspect + abs(axis.y));
}

fn shade(uv: vec2f) -> vec4f {
  let t = nsh.progress;
  let aspect = nsh.size.x / nsh.size.y;
  let pxs = 1.0 / nsh.size.y;
  let k = clamp(INTENSITY, 0.0, 2.0);
  let p = vec2f((uv.x - 0.5) * aspect, uv.y - 0.5);
  let d = vec2f(cos(DIR), sin(DIR));
  let n = vec2f(-d.y, d.x);
  let c = (hash22(vec2f(SEED, 7.0)) - vec2f(0.5)) * vec2f(0.10 * aspect, 0.10);
  let r = p - c;
  let ha = half_extent(d, aspect) + abs(dot(c, d));
  let hn = half_extent(n, aspect) + abs(dot(c, n));
  let al = dot(r, d) / (2.0 * ha) + 0.5;
  let s = dot(r, n);
  let side = select(-1.0, 1.0, s >= 0.0);

  let hx = 1.0 - clamp(t / 0.20, 0.0, 1.0);
  let head = (1.0 - hx * hx * hx) * 1.04;
  let tx = clamp((t - 0.07) / 0.24, 0.0, 1.0);
  let tail = tx * tx * (3.0 - 2.0 * tx) * 1.04;
  let cut = step(al, head);

  let x = clamp((t - 0.26) / 0.74, 0.0, 1.0);
  let e = mix(x * x * (3.0 - 2.0 * x), x * x, 0.5);
  let jolt = k * 0.006 * smoothstep(0.02, 0.12, t) * (1.0 - smoothstep(0.12, 0.34, t)) * (1.0 - smoothstep(head - 0.15, head, al));
  let off = side * (n * hn * 1.03 * e + d * (ha * 0.9 * e + jolt));

  let src = r - off;
  let ss = dot(src, n) * side;
  let moved = src + c;
  let src_uv = vec2f(moved.x / aspect + 0.5, moved.y + 0.5);
  let inb = src_uv.x >= 0.0 && src_uv.x <= 1.0 && src_uv.y >= 0.0 && src_uv.y <= 1.0;
  let still = sample_content(uv);
  let texel = sample_content(clamp(src_uv, vec2f(0.0), vec2f(1.0)));
  if (t <= 0.0) { return still; }
  if (t >= 1.0) { return vec4f(0.0); }

  var col = vec4f(0.0);
  let shadow = 0.014 * (1.0 - e);
  if (e > 0.0 && inb) { col = mix(col, INK, 0.28 * smoothstep(-shadow - pxs, -shadow + pxs, ss)); }
  if (inb) {
    var piece = vec4f(texel.rgb * texel.a, texel.a);
    let edge = 0.0022;
    piece = mix(piece, INK, cut * (1.0 - smoothstep(edge - pxs, edge + pxs, ss)));
    col = mix(col, piece, smoothstep(-pxs * 0.75, pxs * 0.75, ss));
  }

  let prof = smoothstep(tail, tail + (head - tail) * 0.75 + 0.0001, al) * (1.0 - smoothstep(head - 0.035, head, al));
  let bw = (0.0050 + 0.0060 * k) * prof;
  let rim = bw + 0.0024 * prof;
  col = mix(col, INK, (1.0 - smoothstep(rim - pxs, rim + pxs, abs(s))) * step(0.001, prof));
  col = mix(col, PAPER, (1.0 - smoothstep(bw - pxs, bw + pxs, abs(s))) * step(0.001, prof));

  let prof2 = smoothstep(tail + 0.06, tail + 0.06 + (head - tail) * 0.6 + 0.0001, al) * (1.0 - smoothstep(head - 0.16, head - 0.08, al));
  let aw = 0.0016 * (0.5 + 0.5 * k) * prof2;
  let line = abs(s - (0.0050 + 0.0060 * k) * 2.4 - 0.004);
  col = mix(col, ACCENT, (1.0 - smoothstep(aw - pxs, aw + pxs, line)) * step(0.001, prof2));
  return vec4f(col.rgb / max(col.a, 0.0001), col.a);
}
`;
