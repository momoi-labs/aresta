#include <cmath>
#include <filesystem>
#include <stdexcept>
#include <string>

#include <dlfcn.h>

#include <hyprland/src/desktop/rule/windowRule/WindowRuleApplicator.hpp>
#include <hyprland/src/desktop/view/Window.hpp>
#include <hyprland/src/output/Monitor.hpp>
#include <hyprland/src/plugins/HookSystem.hpp>
#include <hyprland/src/plugins/PluginAPI.hpp>
#include <hyprland/src/render/OpenGL.hpp>
#include <hyprland/src/render/Renderer.hpp>
#include <hyprland/src/render/decorations/DecorationPositioner.hpp>
#include <hyprland/src/render/decorations/IHyprWindowDecoration.hpp>
#include <hyprland/src/render/pass/SurfacePassElement.hpp>
#include <hyprland/src/state/MonitorState.hpp>

using STextureRenderData = Render::GL::CHyprOpenGLImpl::STextureRenderData;
using DrawElement        = void (*)(void*, WP<IPassElement>, const CRegion&);
using RenderTexture      = void (*)(void*, SP<Render::ITexture>, const CBox&, const STextureRenderData&);
using InitShaders        = bool (*)(void*, const std::string&);

static CFunctionHook* g_elementHook = nullptr;
static CFunctionHook* g_textureHook = nullptr;
static CFunctionHook* g_shaderHook  = nullptr;
static std::string    g_shaderFolder;
static CBox           g_box;
static double         g_rows = 0;

static bool hasTitleBar(const PHLWINDOW& window, double height) {
    for (const auto& decoration : window->m_windowDecorations) {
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

    return hasTitleBar(data.pWindow, data.rounding / monitor->m_scale);
}

static void hkDrawElement(void* self, WP<IPassElement> element, const CRegion& damage) {
    const auto original = rc<DrawElement>(g_elementHook->m_original);
    const auto surface  = element && element->type() == EK_SURFACE ? dynamic_cast<CSurfacePassElement*>(element.get()) : nullptr;

    if (!surface || !underTitleBar(*surface, g_box)) {
        original(self, element, damage);
        return;
    }

    g_rows = surface->m_data.rounding;
    original(self, element, damage);
    g_rows = 0;
}

static void hkRenderTexture(void* self, SP<Render::ITexture> tex, const CBox& box, const STextureRenderData& data) {
    const auto original = rc<RenderTexture>(g_textureHook->m_original);

    if (g_rows <= 0 || data.round <= 0 || !data.damage || data.damage->empty() || box != g_box) {
        original(self, tex, box, data);
        return;
    }

    auto&      render = g_pHyprRenderer->m_renderData;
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
        original(self, tex, box, part);
    }

    if (!area.empty()) {
        part.damage = &area;
        part.round  = data.round;
        original(self, tex, box, part);
    }

    render.clipBox = clip;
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
    for (const Render::ShaderFeatureFlags features : {0, +Render::SH_FEAT_CM, +Render::SH_FEAT_MIRROR, Render::SH_FEAT_CM | Render::SH_FEAT_MIRROR}) {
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

    g_elementHook = hook(handle, "drawElement", "Render::IElementRenderer::drawElement(Hyprutils::Memory::CWeakPointer<IPassElement>", rc<void*>(&hkDrawElement));
    if (!g_elementHook)
        throw std::runtime_error("aresta-windows: could not hook the surface draw call");

    g_textureHook = hook(handle, "renderTextureInternal", "Render::GL::CHyprOpenGLImpl::renderTextureInternal(", rc<void*>(&hkRenderTexture));
    if (!g_textureHook)
        throw std::runtime_error("aresta-windows: could not hook the texture draw call");

    g_shaderHook = hook(handle, "initShaders", "Render::GL::CHyprOpenGLImpl::initShaders(", rc<void*>(&hkInitShaders));
    if (!g_shaderHook)
        throw std::runtime_error("aresta-windows: could not hook the shader load call");

    if (!HyprlandAPI::addLuaFunction(handle, "aresta_windows", "blurred_shadow", &luaBlurredShadow) ||
        !HyprlandAPI::addLuaFunction(handle, "aresta_windows", "stock_shadow", &luaStockShadow))
        throw std::runtime_error("aresta-windows: could not add the shadow switch to the config");

    const auto folder = shaderFolder();
    if (folder.empty() || !useShaders(folder))
        throw std::runtime_error("aresta-windows: could not load the shadow shader, run Aresta's install.sh again");

    return {"aresta-windows", "Straight seam under the title bar and a blurred window shadow", "Aresta", "1.0"};
}

APICALL EXPORT void PLUGIN_EXIT() {
    useShaders("");
}
