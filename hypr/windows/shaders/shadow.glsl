#ifndef ALLOW_INCLUDES
#define ALLOW_INCLUDES
#extension GL_ARB_shading_language_include : enable
#endif
#ifndef SHADOW_GLSL
#define SHADOW_GLSL

#include "defines.h"
#include "rounding.glsl"
#include "cm_helpers.glsl"
#include "gradient.glsl"

uniform int  arestaClipCount;
uniform vec4 arestaClipBoxes[24];
uniform vec2 arestaClipRadii[24];

float arestaErf(float x) {
    float a = abs(x);
    float t = 1.0 / (1.0 + 0.3275911 * a);
    float y = 1.0 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * exp(-a * a);
    return x < 0.0 ? -y : y;
}

float arestaSpan(float from, float to, float at, float sigma) {
    float scale = 0.70710678 / sigma;
    return 0.5 * (arestaErf((to - at) * scale) - arestaErf((from - at) * scale));
}

float arestaCoverage(vec2 at, vec2 extent, float radius, float power, float sigma) {
    radius     = min(radius, min(extent.x, extent.y));
    vec2  inner = extent - radius;
    float sum  = arestaSpan(-extent.x, extent.x, at.x, sigma) * arestaSpan(-inner.y, inner.y, at.y, sigma);

    if (radius <= 0.0)
        return sum;

    sum += arestaSpan(-inner.x, inner.x, at.x, sigma) * (arestaSpan(inner.y, extent.y, at.y, sigma) + arestaSpan(-extent.y, -inner.y, at.y, sigma));

    float reach = 3.5 * sigma;
    if (abs(at.x) < inner.x - reach || abs(at.y) < inner.y - reach)
        return sum;

    float falloff = 0.5 / (sigma * sigma);
    int   count   = int(clamp(ceil(1.5 * radius / sigma), 12.0, 128.0));
    float corners = 0.0;
    for (int i = 0; i < count; i++) {
        float node   = (float(i) + 0.5) / float(count);
        float down   = radius * node;
        float across = radius * pow(1.0 - pow(node, power), 1.0 / power);
        float lower  = at.y - inner.y - down;
        float upper  = at.y + inner.y + down;
        corners += (exp(-lower * lower * falloff) + exp(-upper * upper * falloff)) *
            (arestaSpan(inner.x, inner.x + across, at.x, sigma) + arestaSpan(-inner.x - across, -inner.x, at.x, sigma));
    }

    return sum + radius * 0.39894228 / sigma / float(count) * corners;
}

bool pointInRoundedRect(vec2 pixCoord, vec2 tl, vec2 br, float radius, float roundingPower) {
    if (pixCoord.x < tl.x || pixCoord.x > br.x || pixCoord.y < tl.y || pixCoord.y > br.y)
        return false;

    if (radius <= 0.0)
        return true;

    radius = min(radius, min((br.x - tl.x) * 0.5, (br.y - tl.y) * 0.5));

    vec2 innerTL = tl + vec2(radius, radius);
    vec2 innerBR = br - vec2(radius, radius);

    if (pixCoord.x >= innerTL.x && pixCoord.x <= innerBR.x)
        return true;

    if (pixCoord.y >= innerTL.y && pixCoord.y <= innerBR.y)
        return true;

    vec2 delta = vec2(0.0, 0.0);
    delta.x    = pixCoord.x < innerTL.x ? innerTL.x - pixCoord.x : pixCoord.x - innerBR.x;
    delta.y    = pixCoord.y < innerTL.y ? innerTL.y - pixCoord.y : pixCoord.y - innerBR.y;

    return distanceWithRounding(delta, roundingPower) <= radius;
}

#if USE_MIRROR
vec4[2]
#else
vec4
#endif
    getShadow(vec4 pixColor, vec4 colorSRGB, vec2 v_texcoord, float borderRadius, float roundingPower, vec2 topLeft, vec2 fullSize, float range, float shadowPower,
              vec2 bottomRight, vec2 windowTopLeft, vec2 windowBottomRight, float windowRadius, int gradientLength, vec4 gradient[10], float angle, int gradient2Length,
              vec4 gradient2[10], float angle2, float gradientLerp, float alpha
#if USE_CM
              ,
              int srcTF
#endif
    ) {
    vec2 pixCoord = fullSize * v_texcoord;

    if (gradientLength > 0 || gradient2Length > 0)
        pixColor = getColorForCoord(v_texcoord, gradientLength, gradient, angle, gradient2Length, gradient2, angle2, gradientLerp);

    bool clipped = pointInRoundedRect(pixCoord, windowTopLeft, windowBottomRight, windowRadius, roundingPower);
    for (int i = 0; !clipped && i < arestaClipCount; i++) {
        vec4 clip = arestaClipBoxes[i];
        vec2 rad  = arestaClipRadii[i];
        clipped   = pointInRoundedRect(pixCoord, clip.xy, clip.zw, rad.x, rad.y);
    }

    if (clipped)
        pixColor[3] = 0.0;
    else
        pixColor[3] = min(2.0 * pixColor[3] * arestaCoverage(pixCoord - fullSize * 0.5, max(fullSize * 0.5 - range, vec2(0.0)), borderRadius, max(roundingPower, 1.0),
                                                              max(range / 3.0, 0.001)),
                          1.0) *
            alpha;

    if (pixColor[3] <= 0.0) {
        discard;
#if USE_MIRROR
        vec4[2] pixColors;
        pixColors[0] = pixColor;
        pixColors[1] = pixColor;
        return pixColors;
#else
        return pixColor;
#endif
    }

#if USE_CM
    pixColor.rgb = toLinearRGB(pixColor.rgb, srcTF);
    pixColor.rgb *= pixColor[3];
    pixColor.rgb = fromLinearRGB(pixColor.rgb, srcTF);
#else
    pixColor.rgb *= pixColor[3];
#endif

#if USE_MIRROR
    vec4[2] pixColors;
    pixColors[0]   = pixColor;
    pixColors[1]   = colorSRGB;
    pixColors[1].a = pixColor.a;
    pixColors[1].rgb *= pixColors[1].a;
    return pixColors;
#else
    return pixColor;
#endif
}
#endif
