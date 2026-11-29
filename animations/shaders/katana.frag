#version 440

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    vec4 inkColor;
    vec4 paperColor;
    vec4 accentColor;
    vec2 resolution;
    float progress;
    float dirAngle;
    float intensity;
    float seed;
};

layout(binding = 1) uniform sampler2D source;

vec2 hash22(vec2 p) {
    vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.xx + q.yz) * q.zy);
}

float aspect() { return resolution.x / resolution.y; }
float px() { return 1.0 / resolution.y; }
vec2 centered(vec2 uv) { return vec2((uv.x - 0.5) * aspect(), uv.y - 0.5); }
vec2 uncentered(vec2 p) { return vec2(p.x / aspect() + 0.5, p.y + 0.5); }
vec2 dirVec() { return vec2(cos(dirAngle), sin(dirAngle)); }
float halfExtent(vec2 axis) { return 0.5 * (abs(axis.x) * aspect() + abs(axis.y)); }
float easeOutCubic(float x) { x = 1.0 - x; return 1.0 - x * x * x; }

void main() {
    vec2 uv = qt_TexCoord0;
    if (progress <= 0.0) {
        fragColor = texture(source, uv) * qt_Opacity;
        return;
    }
    if (progress >= 1.0) {
        fragColor = vec4(0.0);
        return;
    }

    float t = progress;
    float k = clamp(intensity, 0.0, 2.0);
    float pxs = px();
    vec2 p = centered(uv);
    vec2 d = dirVec();
    vec2 n = vec2(-d.y, d.x);
    vec2 c = (hash22(vec2(seed, 7.0)) - 0.5) * vec2(0.10 * aspect(), 0.10);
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

    vec4 ink = vec4(inkColor.rgb, 1.0);
    vec4 col = vec4(0.0);
    float shW = 0.014 * (1.0 - e);
    if (e > 0.0 && inb) col = mix(col, ink, 0.28 * smoothstep(-shW - pxs, -shW + pxs, ss));
    if (inb) {
        vec4 half_ = texture(source, srcUv);
        float edgeW = 0.0022;
        half_ = mix(half_, ink, cut * (1.0 - smoothstep(edgeW - pxs, edgeW + pxs, ss)));
        col = mix(col, half_, smoothstep(-pxs * 0.75, pxs * 0.75, ss));
    }

    float prof = smoothstep(tail, tail + (head - tail) * 0.75 + 0.0001, al) * (1.0 - smoothstep(head - 0.035, head, al));
    float bw = (0.0050 + 0.0060 * k) * prof;
    float rim = bw + 0.0024 * prof;
    col = mix(col, ink, (1.0 - smoothstep(rim - pxs, rim + pxs, abs(s))) * step(0.001, prof));
    col = mix(col, vec4(paperColor.rgb, 1.0), (1.0 - smoothstep(bw - pxs, bw + pxs, abs(s))) * step(0.001, prof));

    float prof2 = smoothstep(tail + 0.06, tail + 0.06 + (head - tail) * 0.6 + 0.0001, al) * (1.0 - smoothstep(head - 0.16, head - 0.08, al));
    float aw = 0.0016 * (0.5 + 0.5 * k) * prof2;
    float as_ = abs(s - (0.0050 + 0.0060 * k) * 2.4 - 0.004);
    col = mix(col, vec4(accentColor.rgb, 1.0), (1.0 - smoothstep(aw - pxs, aw + pxs, as_)) * step(0.001, prof2));
    fragColor = col * qt_Opacity;
}
