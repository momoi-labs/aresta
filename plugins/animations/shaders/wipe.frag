#version 440

layout(location = 0) in vec2 qt_TexCoord0;
layout(location = 0) out vec4 fragColor;

layout(std140, binding = 0) uniform buf {
    mat4 qt_Matrix;
    float qt_Opacity;
    vec2 resolution;
    float progress;
    float slant;
};

layout(binding = 1) uniform sampler2D source;

void main() {
    vec4 color = texture(source, qt_TexCoord0) * qt_Opacity;
    if (progress <= 0.0) {
        fragColor = color;
        return;
    }
    if (progress >= 1.0) {
        fragColor = vec4(0.0);
        return;
    }
    vec2 p = qt_TexCoord0 * resolution;
    float center = 0.5 * resolution.x + slant * (p.y - 0.5 * resolution.y);
    float reach = 0.5 * resolution.x + abs(slant) * 0.5 * resolution.y + 4.0;
    float edge = (abs(p.x - center) - reach * progress) / sqrt(1.0 + slant * slant);
    fragColor = color * clamp(edge + 0.5, 0.0, 1.0);
}
