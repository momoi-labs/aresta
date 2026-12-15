#include <algorithm>
#include <array>
#include <cmath>
#include <filesystem>
#include <stdexcept>
#include <string>
#include <vector>

#include <dlfcn.h>
#include <lua.hpp>

#include <hyprland/src/config/shared/animation/AnimationTree.hpp>
#include <hyprland/src/desktop/rule/windowRule/WindowRuleApplicator.hpp>
#include <hyprland/src/desktop/state/WindowState.hpp>
#include <hyprland/src/desktop/view/window/Window.hpp>
#include <hyprland/src/desktop/view/window/WindowBackend.hpp>
#include <hyprland/src/desktop/view/window/WindowEffectsController.hpp>
#include <hyprland/src/desktop/view/window/WindowPresentation.hpp>
#include <hyprland/src/managers/fullscreen/FullscreenController.hpp>
#include <hyprland/src/output/Monitor.hpp>
#include <hyprland/src/plugins/HookSystem.hpp>
#include <hyprland/src/plugins/PluginAPI.hpp>
#include <hyprland/src/render/Context.hpp>
#include <hyprland/src/render/Framebuffer.hpp>
#include <hyprland/src/render/OpenGL.hpp>
#include <hyprland/src/render/Renderer.hpp>
#include <hyprland/src/render/decorations/DecorationPositioner.hpp>
#include <hyprland/src/render/decorations/IHyprWindowDecoration.hpp>
#include <hyprland/src/render/WindowRenderPresentation.hpp>
#include <hyprland/src/render/pass/SurfacePassElement.hpp>
#include <hyprland/src/render/scene/SceneSelection.hpp>
#include <hyprland/src/state/MonitorState.hpp>
#include <hyprland/src/state/WorkspaceState.hpp>
#include <hyprland/src/workspace/HLWorkspace.hpp>

using STextureRenderData     = Render::GL::CHyprOpenGLImpl::STextureRenderData;
using Presentation           = Render::SWindowRenderPresentation;
using DrawElement            = void (*)(void*, Render::CRenderContext&, WP<IPassElement>, const CRegion&);
using RenderTexture          = void (*)(void*, Render::CRenderContext&, SP<Render::ITexture>, const CBox&, const STextureRenderData&);
using InitShaders            = bool (*)(void*, const std::string&);
using RenderWorkspaceWindows = void (*)(void*, Render::CRenderContext&, PHLMONITOR, PHLWORKSPACE, const Time::steady_tp&, Render::eSceneMode);
using ShadowDecoDraw         = void (*)(void*, Render::CRenderContext&, PHLMONITOR, const float&, const Presentation&);
using RenderRoundedShadow    = void (*)(void*, Render::CRenderContext&, const CBox&, int, float, int, const Config::CGradientValueData&, const Config::CGradientValueData&, float,
                                     float, const Presentation&);

static constexpr int MAX_TILED_CLIPS = 24;

static constexpr std::array<Render::ShaderFeatureFlags, 4> SHADOW_VARIANTS = {
    0,
    +Render::SH_FEAT_CM,
    +Render::SH_FEAT_MIRROR,
    sc<Render::ShaderFeatureFlags>(Render::SH_FEAT_CM | Render::SH_FEAT_MIRROR),
};

static CFunctionHook*                     g_elementHook    = nullptr;
static CFunctionHook*                     g_textureHook    = nullptr;
static CFunctionHook*                     g_shaderHook     = nullptr;
static CFunctionHook*                     g_workspaceHook  = nullptr;
static CFunctionHook*                     g_shadowDecoHook = nullptr;
static CFunctionHook*                     g_shadowHook     = nullptr;
static bool                               g_tiledShadows   = false;
static std::vector<void*>                 g_hoistedShadowDecos;
static bool                               g_inWorkspaceTiledPass = false;
static std::string                        g_shaderFolder;
static CBox                               g_box;
static double                             g_rows = 0;
static bool                               g_quake = false;

static bool hasTitleBar(const PHLWINDOW& window, double height) {
    for (const auto& decoration : window->presentation().decorations()) {
        if (!(decoration->getDecorationFlags() & DECORATION_PART_OF_MAIN_WINDOW))
            continue;

        const auto info = decoration->getPositioningInfo();
        if (info.policy == DECORATION_POSITION_STICKY && info.edges == DECORATION_EDGE_TOP && info.desiredExtents.topLeft.y >= height)
            return true;
    }
    return false;
}

static bool underTitleBar(CSurfacePassElement& element, CBox& box) {
    const auto& data    = element.m_data;
    const auto  monitor = data.pMonitor.lock();

    if (!monitor || !data.pWindow || !data.decorate || data.popup || data.dontRound || data.rounding <= 0)
        return false;

    if (!data.pWindow->m_ruleApplicator->decorate().valueOrDefault())
        return false;

    box = element.getTexBox();
    box.scale(monitor->m_scale).round();

    const double top = std::round((data.pos.y - monitor->m_position.y) * monitor->m_scale);
    if (std::abs(box.y - top) >= 1 || box.height < 2.0 * data.rounding)
        return false;

    if (g_quake && !data.pWindow->isFloating() && data.pWindow->m_workspace && data.pWindow->m_workspace->addressableName() == "special:qconsole")
        return true;

    return hasTitleBar(data.pWindow, data.rounding / monitor->m_scale);
}

static void hkDrawElement(void* self, Render::CRenderContext& ctx, WP<IPassElement> element, const CRegion& damage) {
    const auto original = rc<DrawElement>(g_elementHook->m_original);
    const auto surface  = element && element->type() == EK_SURFACE ? dynamic_cast<CSurfacePassElement*>(element.get()) : nullptr;

    if (!surface || !underTitleBar(*surface, g_box)) {
        original(self, ctx, element, damage);
        return;
    }

    g_rows = surface->m_data.rounding;
    original(self, ctx, element, damage);
    g_rows = 0;
}

static void hkRenderTexture(void* self, Render::CRenderContext& ctx, SP<Render::ITexture> tex, const CBox& box, const STextureRenderData& data) {
    const auto original = rc<RenderTexture>(g_textureHook->m_original);

    if (g_rows <= 0 || data.round <= 0 || !data.damage || data.damage->empty() || box != g_box) {
        original(self, ctx, tex, box, data);
        return;
    }

    auto&      render = ctx.m_data;
    const CBox clip   = render.clipBox;

    CRegion area = *data.damage;
    if (!clip.empty() || !data.clipRegion.empty()) {
        area = data.clipRegion.empty() ? CRegion(clip) : data.clipRegion;
        if (!clip.empty())
            area.intersect(clip);
    }

    CBox upper = {box.x - 1, box.y - 1, box.width + 2, g_rows + 1};
    render.renderModif.applyToBox(upper);
    upper.round();

    CRegion top = area.copy().intersect(upper);
    area.subtract(upper);

    STextureRenderData part = data;
    part.clipRegion         = {};
    render.clipBox          = {};

    if (!top.empty()) {
        part.damage = &top;
        part.round  = 0;
        original(self, ctx, tex, box, part);
    }

    if (!area.empty()) {
        part.damage = &area;
        part.round  = data.round;
        original(self, ctx, tex, box, part);
    }

    render.clipBox = clip;
}

static bool isolateTiledShadows(const Render::CRenderContext& ctx) {
    return g_tiledShadows && !g_shaderFolder.empty() && g_pHyprRenderer && !ctx.m_renderingSnapshot;
}

static GLuint shadowProgram(Render::CRenderContext& ctx, const PHLMONITOR& monitor) {
    const auto& fb = ctx.m_data.currentFB;
    if (!fb || !Render::GL::g_pHyprOpenGL)
        return 0;

    const auto               tf       = fb->imageDescription()->value().transferFunction;
    Render::ShaderFeatureFlags features = tf != NColorManagement::CM_TRANSFER_FUNCTION_EXT_LINEAR ? Render::SH_FEAT_CM : 0;
    if (monitor->needsUnmodifiedCopy() && fb->getMirrorTexture())
        features |= Render::SH_FEAT_MIRROR;

    const auto shader = Render::GL::g_pHyprOpenGL->getShaderVariant(Render::SH_FRAG_SHADOW, features, tf);
    return shader ? shader->program() : 0;
}

static void setShadowClipUniforms(GLuint prog, int count, const float* boxes, const float* radii) {
    if (!prog)
        return;

    const GLint locCount = glGetUniformLocation(prog, "arestaClipCount");
    if (locCount < 0)
        return;

    glProgramUniform1i(prog, locCount, count);
    if (count <= 0)
        return;

    if (const GLint locBoxes = glGetUniformLocation(prog, "arestaClipBoxes"); locBoxes >= 0)
        glProgramUniform4fv(prog, locBoxes, count, boxes);
    if (const GLint locRadii = glGetUniformLocation(prog, "arestaClipRadii"); locRadii >= 0)
        glProgramUniform2fv(prog, locRadii, count, radii);
}

static bool isPinned(const PHLWINDOW& w) {
    return sc<bool>(w->m_state & Desktop::View::WINDOW_STATE_PINNED);
}

static bool isVisibleTiledWindow(const PHLWINDOW& w, const PHLMONITOR& monitor, const PHLWORKSPACE& workspace) {
    if (!Desktop::View::validMapped(w) || w->isHidden() || w->isFloating() || isPinned(w) || w->isBlockedByFullscreen())
        return false;
    if (w->m_workspace != workspace || w->onSpecialWorkspace() != (workspace->type() == Workspace::eWorkspaceType::SPECIAL))
        return false;
    if (!w->presentation().renderPresentation().alphaVisible || !g_pHyprRenderer->shouldRenderWindow(w, monitor))
        return false;
    return true;
}

static bool canHoistShadow(const PHLWINDOW& w) {
    return !w->effects().hasActiveTransformers() && !w->presentation().movingFromMonitor() && !w->backend().traits().suggestsNoBorder &&
        Fullscreen::controller()->getFullscreenModes(w).internal != Fullscreen::FSMODE_FULLSCREEN;
}

static float shadowAlpha(const PHLWINDOW& w, const Presentation& presentation) {
    const float alpha = w->m_ruleApplicator->opaque().valueOrDefault() ? 1.f : presentation.alpha;
    return alpha * presentation.fadeAlpha;
}

static void hkShadowDecoDraw(void* self, Render::CRenderContext& ctx, PHLMONITOR monitor, const float& a, const Presentation& presentation) {
    if (g_inWorkspaceTiledPass && std::ranges::find(g_hoistedShadowDecos, self) != g_hoistedShadowDecos.end())
        return;

    const auto original = rc<ShadowDecoDraw>(g_shadowDecoHook->m_original);
    original(self, ctx, monitor, a, presentation);
}

static void hkRenderWorkspaceWindows(void* self, Render::CRenderContext& ctx, PHLMONITOR monitor, PHLWORKSPACE workspace, const Time::steady_tp& now,
                                     Render::eSceneMode mode) {
    const auto original = rc<RenderWorkspaceWindows>(g_workspaceHook->m_original);
    if (!isolateTiledShadows(ctx) || mode != Render::eSceneMode::MONITOR || g_inWorkspaceTiledPass || !monitor || !workspace) {
        original(self, ctx, monitor, workspace, now, mode);
        return;
    }

    const auto origDecoDraw = rc<ShadowDecoDraw>(g_shadowDecoHook->m_original);

    g_hoistedShadowDecos.clear();
    for (const auto& w : Desktop::windowState()->windows()) {
        if (!isVisibleTiledWindow(w, monitor, workspace) || !canHoistShadow(w))
            continue;

        const auto deco = w->presentation().decoration(DECORATION_SHADOW);
        if (!deco)
            continue;

        const auto presentation = w->presentation().renderPresentation(mode);
        origDecoDraw(deco.get(), ctx, monitor, shadowAlpha(w, presentation), presentation);
        g_hoistedShadowDecos.push_back(deco.get());
    }

    g_inWorkspaceTiledPass = true;
    Render::CScopeGuard guard([&] {
        g_inWorkspaceTiledPass = false;
        g_hoistedShadowDecos.clear();
    });

    original(self, ctx, monitor, workspace, now, mode);
}

static void hkRenderRoundedShadow(void* self, Render::CRenderContext& ctx, const CBox& box, int round, float roundingPower, int range, const Config::CGradientValueData& grad1,
                                  const Config::CGradientValueData& grad2, float lerp, float a, const Presentation& presentation) {
    const auto original = rc<RenderRoundedShadow>(g_shadowHook->m_original);
    if (!isolateTiledShadows(ctx) || presentation.workspaceScene) {
        original(self, ctx, box, round, roundingPower, range, grad1, grad2, lerp, a, presentation);
        return;
    }

    auto&      render  = ctx.m_data;
    const auto monitor = render.pMonitor.lock();
    const auto window  = render.currentWindow.lock();

    if (!monitor || !window || window->isFloating() || isPinned(window) || !window->m_workspace || render.damage.empty()) {
        original(self, ctx, box, round, roundingPower, range, grad1, grad2, lerp, a, presentation);
        return;
    }

    CBox shadowBox = box;
    render.renderModif.applyToBox(shadowBox);

    CRegion savedDamage   = render.damage;
    CRegion clippedDamage = render.damage;

    std::array<float, MAX_TILED_CLIPS * 4> clipBoxes = {};
    std::array<float, MAX_TILED_CLIPS * 2> clipRadii = {};
    int                                    clipCount = 0;

    const float combinedScale = render.renderModif.combinedScale();

    for (const auto& sibling : Desktop::windowState()->windows()) {
        if (sibling == window || !isVisibleTiledWindow(sibling, monitor, window->m_workspace))
            continue;

        const auto siblingPresentation = sibling->presentation().renderPresentation();
        CBox       sBox                = sibling->getWindowMainSurfaceBox();
        sBox.addExtents(sibling->getWindowExtentsUnified(Desktop::View::RESERVED_EXTENTS));
        sBox.translate(siblingPresentation.workspaceOffset + siblingPresentation.floatingOffset);
        sBox.translate(-monitor->m_position);
        sBox.scale(monitor->m_scale).round();
        render.renderModif.applyToBox(sBox);

        if (sBox.w <= 0.0 || sBox.h <= 0.0)
            continue;

        const float baseRound  = sibling->presentation().rounding();
        const int   border     = sibling->presentation().borderSize();
        const float outerRound = baseRound > 0.0f ? baseRound + sc<float>(border) : 0.0f;
        const float sRadius    = std::roundf(std::max(0.0f, outerRound * sc<float>(monitor->m_scale)) * combinedScale);
        const float sPower     = sibling->presentation().roundingPower();

        const double left   = std::ceil(sBox.x);
        const double top    = std::ceil(sBox.y);
        const double right  = std::floor(sBox.x + sBox.w);
        const double bottom = std::floor(sBox.y + sBox.h);
        const double inset  = sRadius > 0.0f ? std::ceil(sc<double>(sRadius)) : 0.0;

        if (right > left && bottom - top > 2.0 * inset)
            clippedDamage.subtract(CBox{left, top + inset, right - left, (bottom - top) - 2.0 * inset});
        if (inset > 0.0 && right - left > 2.0 * inset && bottom > top)
            clippedDamage.subtract(CBox{left + inset, top, (right - left) - 2.0 * inset, bottom - top});

        if (sRadius > 0.0f && clipCount < MAX_TILED_CLIPS && sBox.overlaps(shadowBox)) {
            const Vector2D tl            = sBox.pos() - shadowBox.pos();
            const Vector2D br            = tl + sBox.size();
            clipBoxes[clipCount * 4 + 0] = sc<float>(tl.x);
            clipBoxes[clipCount * 4 + 1] = sc<float>(tl.y);
            clipBoxes[clipCount * 4 + 2] = sc<float>(br.x);
            clipBoxes[clipCount * 4 + 3] = sc<float>(br.y);
            clipRadii[clipCount * 2 + 0] = sRadius;
            clipRadii[clipCount * 2 + 1] = sPower;
            clipCount++;
        }
    }

    if (clippedDamage.empty())
        return;

    const GLuint prog = shadowProgram(ctx, monitor);
    render.damage     = clippedDamage;
    setShadowClipUniforms(prog, clipCount, clipBoxes.data(), clipRadii.data());
    Render::CScopeGuard guard([&] {
        render.damage = savedDamage;
        setShadowClipUniforms(prog, 0, nullptr, nullptr);
    });

    original(self, ctx, box, round, roundingPower, range, grad1, grad2, lerp, a, presentation);
}

static bool hkInitShaders(void* self, const std::string& path) {
    const auto original = rc<InitShaders>(g_shaderHook->m_original);
    return original(self, path.empty() ? g_shaderFolder : path);
}

static CFunctionHook* hook(HANDLE handle, const std::string& name, const std::string& signature, void* destination) {
    for (const auto& match : HyprlandAPI::findFunctionsByName(handle, name)) {
        if (!match.demangled.starts_with(signature))
            continue;

        const auto found = HyprlandAPI::createFunctionHook(handle, match.address, destination);
        return found && found->hook() ? found : nullptr;
    }
    return nullptr;
}

static void unhookTiledShadows(HANDLE handle) {
    for (auto* found : {&g_workspaceHook, &g_shadowDecoHook, &g_shadowHook}) {
        if (*found)
            HyprlandAPI::removeFunctionHook(handle, *found);
        *found = nullptr;
    }
    g_tiledShadows = false;
}

static void hookTiledShadows(HANDLE handle) {
    g_workspaceHook  = hook(handle, "renderWorkspaceWindows",
                            "Render::IHyprRenderer::renderWorkspaceWindows(Render::CRenderContext&, Hyprutils::Memory::CSharedPointer<Monitor::CMonitor>, "
                            "Hyprutils::Memory::CSharedPointer<Workspace::CHLWorkspace>, std::chrono::time_point<std::chrono::_V2::steady_clock, "
                            "std::chrono::duration<long, std::ratio<1l, 1000000000l> > > const&, Render::eSceneMode)",
                            rc<void*>(&hkRenderWorkspaceWindows));
    g_shadowDecoHook = hook(handle, "draw", "CHyprDropShadowDecoration::draw(", rc<void*>(&hkShadowDecoDraw));
    g_shadowHook     = hook(
        handle, "renderRoundedShadow",
        "Render::GL::CHyprOpenGLImpl::renderRoundedShadow(Render::CRenderContext&, Hyprutils::Math::CBox const&, int, float, int, Config::CGradientValueData const&, "
        "Config::CGradientValueData const&,",
        rc<void*>(&hkRenderRoundedShadow));

    g_tiledShadows = g_workspaceHook && g_shadowDecoHook && g_shadowHook;
    if (!g_tiledShadows)
        unhookTiledShadows(handle);
}

static void damageMonitors() {
    for (const auto& monitor : State::monitorState()->monitors())
        g_pHyprRenderer->damageMonitor(monitor);
}

static std::string shaderFolder() {
    Dl_info info;
    if (!dladdr(&g_rows, &info) || !info.dli_fname)
        return "";

    const auto folder = std::filesystem::path(info.dli_fname).parent_path() / "shaders";
    return std::filesystem::exists(folder / "shadow.glsl") ? folder.string() : "";
}

static bool shadowCompiles() {
    for (const Render::ShaderFeatureFlags features : SHADOW_VARIANTS) {
        const auto shader = Render::GL::g_pHyprOpenGL->getShaderVariant(Render::SH_FRAG_SHADOW, features);
        if (!shader || !shader->program())
            return false;
    }
    return true;
}

static bool loadShaders(const std::string& folder) {
    if (!Render::GL::g_pHyprOpenGL)
        return false;

    Render::GL::g_pHyprOpenGL->makeEGLCurrent();
    return g_pHyprRenderer->reloadShaders(folder);
}

static bool useShaders(const std::string& folder) {
    if (folder == g_shaderFolder)
        return true;

    g_shaderFolder = folder;
    const bool loaded = folder.empty() ? loadShaders("") : loadShaders(folder) && shadowCompiles();
    if (!loaded) {
        g_shaderFolder.clear();
        loadShaders("");
    }

    damageMonitors();
    return loaded;
}

static int luaQuake(lua_State*) {
    g_quake = true;
    for (const auto& ref : State::workspaceState()->workspaceRefs()) {
        const auto ws = ref.lock();
        if (ws && ws->addressableName() == "special:qconsole") {
            ws->m_renderOffset->warp();
            ws->m_alpha->warp();
            break;
        }
    }
    return 0;
}

static int luaQuakeInstant(lua_State* L) {
    const auto id  = sc<MONITORID>(lua_tointeger(L, 1));
    const bool dim = lua_toboolean(L, 2);
    for (const auto& monitor : State::monitorState()->monitors()) {
        if (monitor->m_id != id)
            continue;
        monitor->m_specialFade->warp();
        monitor->m_specialBlur->warp();
        if (dim)
            monitor->m_specialDim->warp();
        break;
    }
    return 0;
}

static std::vector<MONITORID> g_dimmed;
static float                  g_dimSpecial = 0;

static int luaQuakeDim(lua_State* L) {
    const auto id  = sc<MONITORID>(lua_tointeger(L, 1));
    const auto dim = sc<float>(lua_tonumber(L, 2));
    g_dimSpecial   = sc<float>(lua_tonumber(L, 3));
    for (const auto& monitor : State::monitorState()->monitors()) {
        if (monitor->m_id != id)
            continue;
        monitor->m_specialDim->setConfig(Config::animationTree()->getAnimationPropertyConfig(dim > 0 ? "specialWorkspaceIn" : "specialWorkspaceOut"));
        *monitor->m_specialDim = dim;
        if (std::ranges::find(g_dimmed, id) == g_dimmed.end())
            g_dimmed.push_back(id);
        break;
    }
    return 0;
}

static int luaResetQuake(lua_State*) {
    g_quake = false;
    return 0;
}

static int luaBlurredShadow(lua_State*) {
    useShaders(shaderFolder());
    return 0;
}

static int luaStockShadow(lua_State*) {
    useShaders("");
    return 0;
}

APICALL EXPORT std::string PLUGIN_API_VERSION() {
    return HYPRLAND_API_VERSION;
}

APICALL EXPORT PLUGIN_DESCRIPTION_INFO PLUGIN_INIT(HANDLE handle) {
    if (std::string(__hyprland_api_get_hash()) != __hyprland_api_get_client_hash())
        throw std::runtime_error("aresta-windows: built for another Hyprland version, run Aresta's install.sh again");

    g_elementHook = hook(handle, "drawElement", "Render::IElementRenderer::drawElement(Render::CRenderContext&, Hyprutils::Memory::CWeakPointer<IPassElement>", rc<void*>(&hkDrawElement));
    if (!g_elementHook)
        throw std::runtime_error("aresta-windows: could not hook the surface draw call");

    g_textureHook = hook(handle, "renderTextureInternal", "Render::GL::CHyprOpenGLImpl::renderTextureInternal(", rc<void*>(&hkRenderTexture));
    if (!g_textureHook)
        throw std::runtime_error("aresta-windows: could not hook the texture draw call");

    g_shaderHook = hook(handle, "initShaders", "Render::GL::CHyprOpenGLImpl::initShaders(", rc<void*>(&hkInitShaders));
    if (!g_shaderHook)
        throw std::runtime_error("aresta-windows: could not hook the shader load call");

    hookTiledShadows(handle);

    if (!HyprlandAPI::addLuaFunction(handle, "aresta_windows", "quake", &luaQuake) ||
        !HyprlandAPI::addLuaFunction(handle, "aresta_windows", "quake_instant", &luaQuakeInstant) ||
        !HyprlandAPI::addLuaFunction(handle, "aresta_windows", "quake_dim", &luaQuakeDim) ||
        !HyprlandAPI::addLuaFunction(handle, "aresta_windows", "reset_quake", &luaResetQuake) ||
        !HyprlandAPI::addLuaFunction(handle, "aresta_windows", "blurred_shadow", &luaBlurredShadow) ||
        !HyprlandAPI::addLuaFunction(handle, "aresta_windows", "stock_shadow", &luaStockShadow))
        throw std::runtime_error("aresta-windows: could not add the window controls to the config");

    const auto folder = shaderFolder();
    if (folder.empty() || !useShaders(folder))
        throw std::runtime_error("aresta-windows: could not load the shadow shader, run Aresta's install.sh again");

    return {"aresta-windows", "Straight seam under the title bar and a blurred window shadow", "Aresta", "1.0"};
}

APICALL EXPORT void PLUGIN_EXIT() {
    useShaders("");
    g_tiledShadows         = false;
    g_inWorkspaceTiledPass = false;
    g_hoistedShadowDecos.clear();
    g_workspaceHook = g_shadowDecoHook = g_shadowHook = nullptr;
    g_elementHook = g_textureHook = g_shaderHook = nullptr;
    g_rows = 0;
    for (const auto& monitor : State::monitorState()->monitors()) {
        if (std::ranges::find(g_dimmed, monitor->m_id) != g_dimmed.end())
            *monitor->m_specialDim = monitor->m_activeSpecialWorkspace ? g_dimSpecial : 0.F;
    }
    g_dimmed.clear();
}
