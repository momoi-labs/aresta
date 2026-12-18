// Exact WebGL port of plugins/animations/shaders/katana.frag and wipe.frag
// Uniforms and timing mirror plugins/animations/TransitionEffect.qml & Crossfade.qml

export type TransitionStyle = "crossfade" | "wipe" | "katana";

const VERT_SRC = `
attribute vec2 aPos;
varying vec2 vUv;
void main() {
  // Match Qt Quick qt_TexCoord0: (0,0) top-left, (1,1) bottom-right
  vUv = vec2(aPos.x * 0.5 + 0.5, 0.5 - aPos.y * 0.5);
  gl_Position = vec4(aPos, 0.0, 1.0);
}
`;

const CROSSFADE_FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uFrom;
uniform sampler2D uTo;
uniform float uProgress;
void main() {
  vec4 under = texture2D(uTo, vUv);
  vec4 over = texture2D(uFrom, vUv);
  gl_FragColor = mix(over, under, clamp(uProgress, 0.0, 1.0));
}
`;

const WIPE_FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uFrom;
uniform sampler2D uTo;
uniform vec2 uResolution;
uniform float uProgress;
uniform float uSlant;

void main() {
  vec4 under = texture2D(uTo, vUv);
  vec4 color = texture2D(uFrom, vUv);
  if (uProgress <= 0.0) {
    gl_FragColor = color;
    return;
  }
  if (uProgress >= 1.0) {
    gl_FragColor = under;
    return;
  }
  vec2 p = vUv * uResolution;
  float center = 0.5 * uResolution.x + uSlant * (p.y - 0.5 * uResolution.y);
  float reach = 0.5 * uResolution.x + abs(uSlant) * 0.5 * uResolution.y + 4.0;
  float edge = (abs(p.x - center) - reach * uProgress) / sqrt(1.0 + uSlant * uSlant);
  float mask = clamp(edge + 0.5, 0.0, 1.0);
  gl_FragColor = mix(under, color, mask);
}
`;

const KATANA_FRAG = `
precision highp float;
varying vec2 vUv;
uniform sampler2D uFrom;
uniform sampler2D uTo;
uniform vec2 uResolution;
uniform float uProgress;
uniform float uDirAngle;
uniform float uIntensity;
uniform float uSeed;
uniform vec3 uInkColor;
uniform vec3 uPaperColor;
uniform vec3 uAccentColor;

vec2 hash22(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  q += dot(q, q.yzx + 33.33);
  return fract((q.xx + q.yz) * q.zy);
}

float aspect() { return uResolution.x / uResolution.y; }
float px() { return 1.0 / uResolution.y; }
vec2 centered(vec2 uv) { return vec2((uv.x - 0.5) * aspect(), uv.y - 0.5); }
vec2 uncentered(vec2 p) { return vec2(p.x / aspect() + 0.5, p.y + 0.5); }
vec2 dirVec() { return vec2(cos(uDirAngle), sin(uDirAngle)); }
float halfExtent(vec2 axis) { return 0.5 * (abs(axis.x) * aspect() + abs(axis.y)); }
float easeOutCubic(float x) { x = 1.0 - x; return 1.0 - x * x * x; }

void main() {
  vec2 uv = vUv;
  vec4 under = texture2D(uTo, uv);
  if (uProgress <= 0.0) {
    gl_FragColor = texture2D(uFrom, uv);
    return;
  }
  if (uProgress >= 1.0) {
    gl_FragColor = under;
    return;
  }

  float t = uProgress;
  float k = clamp(uIntensity, 0.0, 2.0);
  float pxs = px();
  vec2 p = centered(uv);
  vec2 d = dirVec();
  vec2 n = vec2(-d.y, d.x);
  vec2 c = (hash22(vec2(uSeed, 7.0)) - 0.5) * vec2(0.10 * aspect(), 0.10);
  vec2 r = p - c;
  float hA = halfExtent(d) + abs(dot(c, d));
  float hN = halfExtent(n) + abs(dot(c, n));
  float al = dot(r, d) / (2.0 * hA) + 0.5;
  float s = dot(r, n);
  float side = s >= 0.0 ? 1.0 : -1.0;

  float head = easeOutCubic(clamp(t / 0.20, 0.0, 1.0)) * 1.04;
  float tx = clamp((t - 0.07) / 0.24, 0.0, 1.0);
  float tail = tx * tx * (3.0 - 2.0 * tx) * 1.04;
  float cut = step(al, head);

  float x = clamp((t - 0.26) / 0.74, 0.0, 1.0);
  float e = mix(x * x * (3.0 - 2.0 * x), x * x, 0.5);
  float jolt = k * 0.006 * smoothstep(0.02, 0.12, t) * (1.0 - smoothstep(0.12, 0.34, t))
             * (1.0 - smoothstep(head - 0.15, head, al));
  vec2 off = side * (n * hN * 1.03 * e + d * (hA * 0.9 * e + jolt));

  vec2 src = r - off;
  float ss = dot(src, n) * side;
  vec2 srcUv = uncentered(src + c);
  bool inb = srcUv.x >= 0.0 && srcUv.x <= 1.0 && srcUv.y >= 0.0 && srcUv.y <= 1.0;

  vec4 ink = vec4(uInkColor, 1.0);
  vec4 col = vec4(0.0);
  float shW = 0.014 * (1.0 - e);
  if (e > 0.0 && inb) col = mix(col, ink, 0.28 * smoothstep(-shW - pxs, -shW + pxs, ss));
  if (inb) {
    vec4 half_ = texture2D(uFrom, srcUv);
    float edgeW = 0.0022;
    half_ = mix(half_, ink, cut * (1.0 - smoothstep(edgeW - pxs, edgeW + pxs, ss)));
    col = mix(col, half_, smoothstep(-pxs * 0.75, pxs * 0.75, ss));
  }

  float prof = smoothstep(tail, tail + (head - tail) * 0.75 + 0.0001, al) * (1.0 - smoothstep(head - 0.035, head, al));
  float bw = (0.0050 + 0.0060 * k) * prof;
  float rim = bw + 0.0024 * prof;
  col = mix(col, ink, (1.0 - smoothstep(rim - pxs, rim + pxs, abs(s))) * step(0.001, prof));
  col = mix(col, vec4(uPaperColor, 1.0), (1.0 - smoothstep(bw - pxs, bw + pxs, abs(s))) * step(0.001, prof));

  float prof2 = smoothstep(tail + 0.06, tail + 0.06 + (head - tail) * 0.6 + 0.0001, al) * (1.0 - smoothstep(head - 0.16, head - 0.08, al));
  float aw = 0.0016 * (0.5 + 0.5 * k) * prof2;
  float as_ = abs(s - (0.0050 + 0.0060 * k) * 2.4 - 0.004);
  col = mix(col, vec4(uAccentColor, 1.0), (1.0 - smoothstep(aw - pxs, aw + pxs, as_)) * step(0.001, prof2));

  // Premultiplied over compositing onto the revealed destination scene
  gl_FragColor = vec4(col.rgb + under.rgb * (1.0 - col.a), 1.0);
}
`;

function compileShader(gl: WebGLRenderingContext, type: number, source: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function createProgram(gl: WebGLRenderingContext, fragSrc: string): WebGLProgram | null {
  const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fragSrc);
  if (!vs || !fs) return null;
  const prog = gl.createProgram();
  if (!prog) return null;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.deleteProgram(prog);
    return null;
  }
  return prog;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function buildDesktopSceneCanvas(wallpaper: HTMLImageElement, dark: boolean): HTMLCanvasElement {
  const w = 960;
  const h = 540;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) return c;

  // Wallpaper cover crop
  if (wallpaper.naturalWidth > 0 && wallpaper.naturalHeight > 0) {
    const scale = Math.max(w / wallpaper.naturalWidth, h / wallpaper.naturalHeight);
    const dw = wallpaper.naturalWidth * scale;
    const dh = wallpaper.naturalHeight * scale;
    ctx.drawImage(wallpaper, (w - dw) / 2, (h - dh) / 2, dw, dh);
  } else {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, dark ? "#26324f" : "#cfe6ff");
    grad.addColorStop(1, dark ? "#0d0f18" : "#ffe8c6");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  // Menu bar
  ctx.fillStyle = dark ? "rgba(24, 24, 32, 0.68)" : "rgba(255, 255, 255, 0.68)";
  ctx.fillRect(0, 0, w, 30);
  ctx.fillStyle = dark ? "#f0f0f5" : "#1c1d26";
  ctx.font = "600 13px Inter, -apple-system, sans-serif";
  ctx.fillText("Aresta Settings", 22, 20);
  ctx.textAlign = "right";
  ctx.fillText(dark ? "Aresta Dark   21:40" : "Aresta Light   09:15", w - 22, 20);
  ctx.textAlign = "left";

  // Helper to paint an Aresta window (matching AnimationPreview.qml)
  const drawWindow = (
    x: number,
    y: number,
    ww: number,
    wh: number,
    title: string,
    focused: boolean,
    isSettings: boolean
  ) => {
    ctx.save();
    ctx.shadowColor = dark ? "rgba(0, 0, 0, 0.55)" : "rgba(20, 21, 32, 0.25)";
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 14;
    drawRoundedRect(ctx, x, y, ww, wh, 14);
    ctx.fillStyle = dark ? "#1e1e24" : "#ffffff";
    ctx.fill();
    ctx.restore();

    ctx.save();
    drawRoundedRect(ctx, x, y, ww, wh, 14);
    ctx.clip();

    // Title bar
    ctx.fillStyle = dark ? "#2b2b33" : "#ededef";
    ctx.fillRect(x, y, ww, 30);
    ctx.fillStyle = dark ? "rgba(255,255,255,0.08)" : "rgba(32,33,45,0.08)";
    ctx.fillRect(x, y + 29, ww, 1);

    // Traffic lights
    const colors = focused ? ["#ff5f57", "#febc2e", "#28c840"] : [dark ? "#555562" : "#b9b9be", dark ? "#555562" : "#b9b9be", dark ? "#555562" : "#b9b9be"];
    colors.forEach((col, i) => {
      ctx.beginPath();
      ctx.arc(x + 18 + i * 18, y + 15, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
    });

    ctx.fillStyle = dark ? "rgba(240,240,245,0.78)" : "rgba(28,29,38,0.78)";
    ctx.font = "500 12px ui-monospace, Menlo, monospace";
    ctx.textAlign = "center";
    ctx.fillText(title, x + ww / 2, y + 19);
    ctx.textAlign = "left";

    // Body content
    if (!isSettings) {
      const widths = [0.76, 0.52, 0.68, 0.38];
      ctx.fillStyle = dark ? "rgba(255,255,255,0.18)" : "rgba(28,29,38,0.14)";
      widths.forEach((f, i) => {
        drawRoundedRect(ctx, x + 22, y + 52 + i * 24, (ww - 44) * f, 10, 5);
        ctx.fill();
      });
    } else {
      // Inset sidebar + rows
      drawRoundedRect(ctx, x + 12, y + 40, 128, wh - 52, 9);
      ctx.fillStyle = dark ? "#26262e" : "#f2f2f5";
      ctx.fill();

      drawRoundedRect(ctx, x + 20, y + 52, 112, 26, 7);
      ctx.fillStyle = dark ? "#0a84ff" : "#007aff";
      ctx.fill();

      for (let i = 1; i < 5; i++) {
        drawRoundedRect(ctx, x + 22, y + 58 + i * 32, 86, 10, 5);
        ctx.fillStyle = dark ? "rgba(255,255,255,0.16)" : "rgba(28,29,38,0.14)";
        ctx.fill();
      }

      // Settings cards on right
      drawRoundedRect(ctx, x + 154, y + 44, ww - 168, 84, 10);
      ctx.fillStyle = dark ? "#27272f" : "#f5f5f7";
      ctx.fill();
      ctx.fillStyle = dark ? "rgba(255,255,255,0.22)" : "rgba(28,29,38,0.16)";
      drawRoundedRect(ctx, x + 170, y + 64, 130, 10, 5);
      ctx.fill();
      drawRoundedRect(ctx, x + 170, y + 98, 100, 10, 5);
      ctx.fill();

      // Accent switch pill
      drawRoundedRect(ctx, x + ww - 68, y + 58, 38, 22, 11);
      ctx.fillStyle = dark ? "#0a84ff" : "#007aff";
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x + ww - 41, y + 69, 9, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
    }

    ctx.restore();

    // Subtle crisp outline
    drawRoundedRect(ctx, x + 0.5, y + 0.5, ww - 1, wh - 1, 14);
    ctx.strokeStyle = dark ? "rgba(255,255,255,0.12)" : "rgba(28,29,38,0.12)";
    ctx.lineWidth = 1;
    ctx.stroke();
  };

  drawWindow(58, 78, 430, 310, "seba@omarchy ~", false, false);
  drawWindow(392, 144, 506, 304, dark ? "Aresta Dark" : "Aresta Light", true, true);

  // Subtle frosted dock pill
  drawRoundedRect(ctx, (w - 280) / 2, h - 54, 280, 42, 18);
  ctx.fillStyle = dark ? "rgba(34, 34, 44, 0.66)" : "rgba(255, 255, 255, 0.58)";
  ctx.fill();
  ctx.strokeStyle = dark ? "rgba(255,255,255,0.15)" : "rgba(255,255,255,0.65)";
  ctx.lineWidth = 1;
  ctx.stroke();

  const dockColors = ["#7b7c84", "#ccd5f6", "#232533", "#7a6cf6", "#17244a", "#34c759"];
  dockColors.forEach((col, i) => {
    drawRoundedRect(ctx, (w - 280) / 2 + 20 + i * 42, h - 46, 28, 26, 7);
    ctx.fillStyle = col;
    ctx.fill();
  });

  return c;
}

function uploadTexture(gl: WebGLRenderingContext, source: TexImageSource): WebGLTexture | null {
  const tex = gl.createTexture();
  if (!tex) return null;
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, 0);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
  return tex;
}

export function initShaderPreview(
  canvas: HTMLCanvasElement,
  lightUrl: string,
  darkUrl: string
) {
  const gl = canvas.getContext("webgl", { alpha: false, antialias: true });
  if (!gl) return null;

  const programs: Record<TransitionStyle, WebGLProgram | null> = {
    crossfade: createProgram(gl, CROSSFADE_FRAG),
    wipe: createProgram(gl, WIPE_FRAG),
    katana: createProgram(gl, KATANA_FRAG)
  };

  if (!programs.crossfade || !programs.wipe || !programs.katana) return null;

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
    gl.STATIC_DRAW
  );

  let texLight: WebGLTexture | null = null;
  let texDark: WebGLTexture | null = null;
  let currentDark = false;
  let fromDark = false;
  let activeStyle: TransitionStyle = "crossfade";
  let rafId = 0;

  let contextLost = false;
  canvas.addEventListener("webglcontextlost", (event) => {
    event.preventDefault();
    contextLost = true;
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  });

  const renderFrame = (style: TransitionStyle, progress: number) => {
    if (contextLost || !texLight || !texDark) return;
    const prog = programs[style];
    if (!prog) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const cw = Math.max(320, Math.round((rect.width || 640) * dpr));
    const ch = Math.max(180, Math.round((rect.height || 360) * dpr));
    if (canvas.width !== cw || canvas.height !== ch) {
      canvas.width = cw;
      canvas.height = ch;
    }

    gl.viewport(0, 0, cw, ch);
    gl.useProgram(prog);

    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    const aPos = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(aPos);
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

    const fromTex = fromDark ? texDark : texLight;
    const toTex = currentDark ? texDark : texLight;

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, fromTex);
    gl.uniform1i(gl.getUniformLocation(prog, "uFrom"), 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, toTex);
    gl.uniform1i(gl.getUniformLocation(prog, "uTo"), 1);

    gl.uniform1f(gl.getUniformLocation(prog, "uProgress"), progress);

    const uRes = gl.getUniformLocation(prog, "uResolution");
    if (uRes) gl.uniform2f(uRes, cw, ch);

    if (style === "wipe") {
      gl.uniform1f(gl.getUniformLocation(prog, "uSlant"), -0.18);
    } else if (style === "katana") {
      gl.uniform1f(gl.getUniformLocation(prog, "uDirAngle"), (-30 * Math.PI) / 180);
      gl.uniform1f(gl.getUniformLocation(prog, "uIntensity"), 1.0);
      gl.uniform1f(gl.getUniformLocation(prog, "uSeed"), 7.0);
      gl.uniform3f(gl.getUniformLocation(prog, "uInkColor"), 42 / 255, 45 / 255, 49 / 255);
      gl.uniform3f(gl.getUniformLocation(prog, "uPaperColor"), 244 / 255, 241 / 255, 234 / 255);
      gl.uniform3f(gl.getUniformLocation(prog, "uAccentColor"), 196 / 255, 71 / 255, 58 / 255);
    }

    gl.drawArrays(gl.TRIANGLES, 0, 6);
  };

  const imgLight = new Image();
  const imgDark = new Image();
  let loaded = 0;

  const rebuildTextures = () => {
    if (contextLost) return;
    if (texLight) gl.deleteTexture(texLight);
    if (texDark) gl.deleteTexture(texDark);
    texLight = uploadTexture(gl, buildDesktopSceneCanvas(imgLight, false));
    texDark = uploadTexture(gl, buildDesktopSceneCanvas(imgDark, true));
    renderFrame(activeStyle, 1.0);
  };

  const onLoad = () => {
    loaded += 1;
    if (loaded === 2) rebuildTextures();
  };

  // Initial fallback textures immediately before images finish decoding
  rebuildTextures();
  imgLight.onload = onLoad;
  imgDark.onload = onLoad;
  imgLight.src = lightUrl;
  imgDark.src = darkUrl;

  const play = (style?: TransitionStyle) => {
    if (style) activeStyle = style;
    if (rafId) cancelAnimationFrame(rafId);

    fromDark = currentDark;
    currentDark = !currentDark;

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion) {
      renderFrame(activeStyle, 1.0);
      return;
    }

    const duration = activeStyle === "katana" ? 600 : 840;
    const isLinear = activeStyle === "katana";
    const start = performance.now();

    const tick = (now: number) => {
      const raw = Math.min(1, (now - start) / duration);
      const eased = isLinear ? raw : 1 - Math.pow(1 - raw, 3);
      renderFrame(activeStyle, eased);
      if (raw < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = 0;
      }
    };
    rafId = requestAnimationFrame(tick);
  };

  // Re-render at rest when container becomes visible or resizes
  if (typeof ResizeObserver !== "undefined") {
    const ro = new ResizeObserver(() => {
      if (!rafId) renderFrame(activeStyle, 1.0);
    });
    ro.observe(canvas);
  }

  return { play };
}
