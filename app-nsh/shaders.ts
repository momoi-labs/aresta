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
