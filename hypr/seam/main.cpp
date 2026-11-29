#include <cmath>
#include <stdexcept>
#include <string>

#include <hyprland/src/desktop/view/Window.hpp>
#include <hyprland/src/output/Monitor.hpp>
#include <hyprland/src/plugins/HookSystem.hpp>
#include <hyprland/src/plugins/PluginAPI.hpp>
#include <hyprland/src/render/Renderer.hpp>
#include <hyprland/src/render/decorations/DecorationPositioner.hpp>
#include <hyprland/src/render/decorations/IHyprWindowDecoration.hpp>
#include <hyprland/src/render/pass/SurfacePassElement.hpp>
#include <hyprland/src/state/MonitorState.hpp>

using DrawElement = void (*)(void*, WP<IPassElement>, const CRegion&);

static const std::string TARGET = "Render::IElementRenderer::drawElement(Hyprutils::Memory::CWeakPointer<IPassElement>";

static CFunctionHook* g_hook = nullptr;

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

static bool seamClips(CSurfacePassElement& element, CBox& upper, CBox& lower) {
    const auto& data    = element.m_data;
    const auto  monitor = data.pMonitor.lock();

    if (!monitor || !data.pWindow || data.popup || data.dontRound || data.rounding <= 0)
        return false;

    CBox box = element.getTexBox();
    box.scale(monitor->m_scale).round();

    const double top = std::round((data.pos.y - monitor->m_position.y) * monitor->m_scale);
    if (std::abs(box.y - top) >= 1 || box.height < 2.0 * data.rounding)
        return false;

    if (!hasTitleBar(data.pWindow, data.rounding / monitor->m_scale))
        return false;

    auto& modif = g_pHyprRenderer->m_renderData.renderModif;
    CBox  strip = {box.x, box.y, box.width, sc<double>(data.rounding)};
    modif.applyToBox(box);
    modif.applyToBox(strip);

    const double left   = std::floor(box.x) - 1;
    const double right  = std::ceil(box.x + box.width) + 1;
    const double seam   = std::round(strip.y + strip.height);
    const double first  = std::floor(box.y) - 1;
    const double bottom = std::ceil(box.y + box.height) + 1;

    upper = {left, first, right - left, seam - first};
    lower = {left, seam, right - left, bottom - seam};

    if (!data.clipBox.empty()) {
        upper = upper.intersection(data.clipBox);
        lower = lower.intersection(data.clipBox);
    }

    return !upper.empty() && !lower.empty();
}

static void hkDrawElement(void* self, WP<IPassElement> element, const CRegion& damage) {
    const auto original = rc<DrawElement>(g_hook->m_original);
    const auto surface  = element && element->type() == EK_SURFACE ? dynamic_cast<CSurfacePassElement*>(element.get()) : nullptr;

    CBox upper, lower;
    if (!surface || !seamClips(*surface, upper, lower)) {
        original(self, element, damage);
        return;
    }

    auto&      data     = surface->m_data;
    const CBox clip     = data.clipBox;
    const bool feedback = g_pHyprRenderer->m_bBlockSurfaceFeedback;

    data.dontRound                           = true;
    data.clipBox                             = upper;
    g_pHyprRenderer->m_bBlockSurfaceFeedback = true;
    original(self, element, damage);

    data.dontRound                           = false;
    data.clipBox                             = lower;
    g_pHyprRenderer->m_bBlockSurfaceFeedback = feedback;
    original(self, element, damage);

    data.clipBox = clip;
}

static void damageMonitors() {
    for (const auto& monitor : State::monitorState()->monitors())
        g_pHyprRenderer->damageMonitor(monitor);
}

APICALL EXPORT std::string PLUGIN_API_VERSION() {
    return HYPRLAND_API_VERSION;
}

APICALL EXPORT PLUGIN_DESCRIPTION_INFO PLUGIN_INIT(HANDLE handle) {
    if (std::string(__hyprland_api_get_hash()) != __hyprland_api_get_client_hash())
        throw std::runtime_error("aresta-seam: built for another Hyprland version, run Aresta's install.sh again");

    for (const auto& match : HyprlandAPI::findFunctionsByName(handle, "drawElement")) {
        if (!match.demangled.starts_with(TARGET))
            continue;

        g_hook = HyprlandAPI::createFunctionHook(handle, match.address, rc<void*>(&hkDrawElement));
        break;
    }

    if (!g_hook || !g_hook->hook())
        throw std::runtime_error("aresta-seam: could not hook the surface draw call");

    damageMonitors();

    return {"aresta-seam", "Straight seam between the title bar and the window content", "Aresta", "1.0"};
}

APICALL EXPORT void PLUGIN_EXIT() {
    damageMonitors();
}
