-- Copyright (c) 2026 Sebastian Webber
-- Copyright (c) 2026 Rafael Bertholdo
-- Copyright (c) 2026 Renan Tonheiro
-- Licensed under the MIT License. See LICENSE.

local TITLEBARS = "/usr/lib/omarchy-hyprland-titlebars/titlebars.so"
local WINDOWS = os.getenv("HOME") .. "/.local/lib/aresta/aresta-windows.so"

local LIGHTS = {
  ["×"] = { order = 1, bg = "rgb(ff5f57)" },
  ["−"] = { order = 2, bg = "rgb(febc2e)" },
  ["□"] = { order = 3, bg = "rgb(28c840)" },
}
local LIGHT_COUNT = 3
local TILE_COLOR = "rgb(8e8e93)"

local settings = {
  windows_enabled = true,
  corners_enabled = true,
  border_enabled = true,
  traffic_lights_enabled = true,
  switcher_enabled = true,
  quit_enabled = true,
  cycle_enabled = true,
  quake_enabled = true,
  panels_translucent = true,
  panels_blur = true,
  window_rounding = 24,
  window_rounding_power = 3.1,
  border_size = 1,
  border_light_opacity = 5,
  border_dark_opacity = 15,
  shadow_enabled = true,
  shadow_range = 45,
  shadow_offset = 18,
  shadow_active_opacity = 20,
  shadow_inactive_opacity = 13,
  traffic_light_size = 14,
  traffic_lights_position = "left",
  traffic_lights_grey_inactive = true,
  traffic_light_icons_on_hover = true,
  title_align = "center",
  title_bar_content = "title",
  title_bar_tile_button = false,
  title_bars_always = false,
  shortcut_quit = "SUPER + Q",
  shortcut_cycle = "SUPER + code:49",
  shortcut_switcher_next = "SUPER + code:23",
  shortcut_switcher_previous = "SUPER + SHIFT + code:23",
  shortcut_quake_toggle = "SUPER + ALT + code:49",
  shortcut_quake_move = "SUPER + SHIFT + code:49",
}

local settings_file = io.open(os.getenv("HOME") .. "/.config/aresta/settings.toml", "r")
if settings_file then
  for line in settings_file:lines() do
    local key, raw = line:match("^%s*([%w_]+)%s*=%s*(.-)%s*$")
    local current = key and settings[key]
    if current ~= nil then
      local value
      if type(current) == "string" then
        value = raw:match('^"(.*)"$')
      elseif type(current) == "boolean" then
        if raw == "true" then value = true elseif raw == "false" then value = false end
      else
        value = tonumber(raw)
      end
      if value ~= nil then
        settings[key] = value
      end
    end
  end
  settings_file:close()
end

local function bind(key, description, action, options)
  if settings[key] ~= "" then
    o.bind(settings[key], description, action, options)
  end
end

local function alpha(percent)
  return string.format("%02x", math.floor(math.max(0, math.min(100, percent)) * 255 / 100 + 0.5))
end

local BUTTON_SIZE = math.floor(settings.traffic_light_size)

local function theme_is_dark()
  local values = {}
  local file = io.open(os.getenv("HOME") .. "/.local/state/omarchy/current/theme/colors.toml", "r")
  if file then
    for line in file:lines() do
      local key, value = line:match("^%s*(.-)%s*=%s*(.-)%s*$")
      if key and values[key] == nil then
        values[key] = value:match('^"*(.-)"*$')
      end
    end
    file:close()
  end
  if values.mode == "dark" or values.mode == "light" then
    return values.mode == "dark"
  end
  local background = (values.background or ""):match("^#(%x%x%x%x%x%x)$")
  if not background then
    return true
  end
  local function channel(index)
    local value = tonumber(background:sub(index, index + 1), 16) / 255
    return value <= 0.03928 and value / 12.92 or ((value + 0.055) / 1.055) ^ 2.4
  end
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5) <= 0.5
end

if settings.windows_enabled and settings.border_enabled then
  local line = "rgba(000000" .. alpha(theme_is_dark() and settings.border_dark_opacity or settings.border_light_opacity) .. ")"
  hl.config({
    general = {
      border_size = math.floor(settings.border_size),
      col = {
        active_border = line,
        inactive_border = line,
      },
    },
  })
end

if settings.windows_enabled and settings.corners_enabled then
  local power = math.max(1, math.min(10, settings.window_rounding_power))
  hl.config({
    decoration = {
      rounding = math.min(20, math.floor(settings.window_rounding * 2 / power + 0.5)),
      rounding_power = power,
    },
  })
end

local function blurred_shadow()
  local plugins = hl.get_loaded_plugins()
  for index = 1, #plugins do
    if plugins[index].name == "aresta-windows" then
      return true
    end
  end
  return false
end

if settings.windows_enabled and settings.shadow_enabled then
  local blurred = blurred_shadow()
  local size = math.floor(settings.shadow_range)
  hl.config({
    decoration = {
      shadow = {
        enabled = true,
        range = blurred and math.floor(size * 4 / 3 + 0.5) or size,
        render_power = 2,
        offset = "0 " .. (blurred and math.floor(settings.shadow_offset) or 0),
        color = "rgba(000000" .. alpha(settings.shadow_active_opacity) .. ")",
        color_inactive = "rgba(000000" .. alpha(settings.shadow_inactive_opacity) .. ")",
      },
    },
  })
elseif settings.windows_enabled then
  hl.config({ decoration = { shadow = { enabled = true } } })
  hl.window_rule({ match = { class = ".*" }, no_shadow = true })
end

local software_rendering = o and o.software_rendering_defaults and o.software_rendering_defaults()

if settings.panels_translucent and settings.panels_blur and not software_rendering then
  hl.config({
    decoration = {
      blur = {
        enabled = true,
        size = 8,
        passes = 3,
        new_optimizations = true,
        xray = false,
        contrast = 0.9,
        brightness = 0.9,
        noise = 0.02,
        vibrancy = 0.25,
        vibrancy_darkness = 0.2,
        popups = true,
        popups_ignorealpha = 0.45,
      },
    },
  })
  hl.layer_rule({ match = { namespace = "^(aresta-bar|aresta-dock|aresta-dock-apps|omarchy-menu|aresta-switcher)$" }, blur = true, ignore_alpha = 0.45 })
  hl.layer_rule({ match = { namespace = "^aresta-bar$" }, blur_popups = true })
end

local MINIMIZED = "special:minimized"

local function target(window)
  return "address:" .. tostring(window.address)
end

hl.on("window.open", function(window)
  if window.class == "aresta-settings" and window.floating then
    hl.dispatch(hl.dsp.window.resize({ x = 1040, y = 690, relative = false, window = target(window) }))
    hl.dispatch(hl.dsp.window.center({ window = target(window) }))
  end
end)

local function app_windows(class, visible_only)
  local windows = {}
  for _, window in ipairs(hl.get_windows()) do
    local workspace = window.workspace and window.workspace.name
    if window.class == class and window.mapped
        and not (visible_only and workspace == MINIMIZED) then
      windows[#windows + 1] = window
    end
  end
  return windows
end

local apps = {}

function apps.quit()
  local active = hl.get_active_window()
  if not active then
    return
  end
  for _, window in ipairs(app_windows(active.class)) do
    hl.dispatch(hl.dsp.window.close({ window = target(window) }))
  end
end

function apps.cycle()
  local active = hl.get_active_window()
  if not active then
    return
  end
  local windows = app_windows(active.class, true)
  if #windows < 2 then
    return
  end
  table.sort(windows, function(a, b)
    return tostring(a.address) < tostring(b.address)
  end)
  for index, window in ipairs(windows) do
    if tostring(window.address) == tostring(active.address) then
      local next_window = windows[index % #windows + 1]
      hl.dispatch(hl.dsp.focus({ window = target(next_window) }))
      return
    end
  end
end

package.loaded["aresta.apps"] = apps

local SWITCHER = "aresta-switcher"
local RECORDER = "aresta-record"
local MODIFIER_KEYS = {
  SUPER = { codes = { [133] = true, [134] = true }, names = { "Super_L", "Super_R" } },
  ALT = { codes = { [64] = true, [108] = true }, names = { "Alt_L", "Alt_R" } },
  CTRL = { codes = { [37] = true, [105] = true }, names = { "Control_L", "Control_R" } },
}
local switcher = { open = false, hold = MODIFIER_KEYS.SUPER }
local emit_queue = {}

local function flush_emits()
  local batch = emit_queue
  emit_queue = {}
  for _, name in ipairs(batch) do
    hl.dispatch(hl.dsp.global("aresta:" .. name))
  end
end

local function emit(name)
  emit_queue[#emit_queue + 1] = name
  if #emit_queue == 1 then
    hl.timer(flush_emits, { timeout = 1, type = "oneshot" })
  end
end

local function hold_down(hold)
  return hl.is_key_down(hold.names[1]) or hl.is_key_down(hold.names[2])
end

local function switcher_step(name, key)
  local hold = MODIFIER_KEYS[settings[key]:match("^(%u+) %+")]
  return function()
    if not switcher.open then
      if hold and not hold_down(hold) then
        return
      end
      switcher.open = true
      switcher.hold = hold or MODIFIER_KEYS.SUPER
      hl.dispatch(hl.dsp.submap(SWITCHER))
    end
    emit(name)
  end
end

local function switcher_finish(name)
  if not switcher.open then
    return
  end
  switcher.open = false
  hl.dispatch(hl.dsp.submap("reset"))
  emit(name)
end

function switcher.activate(address)
  local window = hl.get_window("address:" .. address)
  if not window then
    return
  end
  local workspace = window.workspace and window.workspace.name
  if workspace == MINIMIZED then
    local active = hl.get_active_workspace()
    if not active or active.id < 1 then
      return
    end
    hl.dispatch(hl.dsp.window.move({ workspace = tostring(active.id), window = target(window) }))
  end
  hl.dispatch(hl.dsp.focus({ window = target(window) }))
  hl.dispatch(hl.dsp.window.alter_zorder({ mode = "top", window = target(window) }))
end

switcher.finish = switcher_finish

package.loaded["aresta.switcher"] = switcher

hl.define_submap(SWITCHER, function()
  if settings.shortcut_switcher_next ~= "" then
    hl.bind(settings.shortcut_switcher_next, switcher_step("next", "shortcut_switcher_next"), { repeating = true })
  end
  if settings.shortcut_switcher_previous ~= "" then
    hl.bind(settings.shortcut_switcher_previous, switcher_step("previous", "shortcut_switcher_previous"), { repeating = true })
  end
  hl.bind("code:9", function() switcher_finish("cancel") end, { ignore_mods = true })
end)

hl.define_submap(RECORDER, function()
  hl.bind("SUPER + CTRL + ALT + code:9", hl.dsp.submap("reset"))
end)

hl.on("input.keyboard.key", function(keycode, _, value)
  if not switcher.open or value ~= 0 or not switcher.hold.codes[keycode] then
    return
  end
  hl.timer(function()
    if not hold_down(switcher.hold) then
      switcher_finish("commit")
    end
  end, { timeout = 1, type = "oneshot" })
end)

hl.layer_rule({ match = { namespace = "^" .. SWITCHER .. "$" }, no_anim = true, animation = "none" })

if settings.switcher_enabled then
  hl.unbind("SUPER + TAB")
  hl.unbind("SUPER + SHIFT + TAB")
  bind("shortcut_switcher_next", "Switch apps", switcher_step("next", "shortcut_switcher_next"), { repeating = true })
  bind("shortcut_switcher_previous", "Switch apps backwards", switcher_step("previous", "shortcut_switcher_previous"), { repeating = true })
end

if settings.quit_enabled then
  hl.unbind("SUPER + Q")
  bind("shortcut_quit", "Quit app (close all its windows)", apps.quit)
end

if settings.cycle_enabled then
  hl.unbind("SUPER + grave")
  hl.unbind("SUPER + code:49")
  bind("shortcut_cycle", "Cycle windows of the same app", apps.cycle)
end

if settings.quake_enabled then
  hl.unbind("SUPER + SHIFT + grave")
  hl.unbind("SUPER + SHIFT + code:49")
  bind("shortcut_quake_toggle", "Toggle Quake console", hl.dsp.workspace.toggle_special("qconsole"))
  bind("shortcut_quake_move", "Move window to Quake console", hl.dsp.window.move({ workspace = "special:qconsole", follow = false }))
end

hl.layer_rule({ match = { namespace = "^aresta-bar$" }, no_anim = true, animation = "none" })
hl.layer_rule({ match = { namespace = "^(aresta-transition|aresta-transition-bg)$" }, no_anim = true, animation = "none" })
hl.layer_rule({ match = { namespace = "^(aresta-dock|aresta-dock-apps)$" }, no_anim = true, animation = "none" })

local function installed(path)
  local file = io.open(path, "r")
  if not file then
    return false
  end
  file:close()
  return true
end

if installed(WINDOWS) then
  hl.plugin.load(WINDOWS)
  local shadow = hl.plugin.aresta_windows
  if shadow then
    if settings.windows_enabled then shadow.blurred_shadow() else shadow.stock_shadow() end
  end
end

if not settings.traffic_lights_enabled or package.loaded["hypr.titlebars"] then
  return
end

local BUTTON_POSITION = settings.traffic_lights_position == "right" and "right" or "left"
local BAR_HEIGHT = 30

local function button_inset(bar_height)
  return (bar_height - BUTTON_SIZE + 1) // 2
end

local function corner_inset(border, row)
  local power = hl.get_config("decoration.rounding_power") or 2
  local radius = (hl.get_config("decoration.rounding") or 0) * power / 2 + border
  if row >= radius then
    return 0
  end
  local curve = radius - radius * (1 - ((radius - row) / radius) ^ power) ^ (1 / power)
  return math.floor(curve + 0.5)
end

local function title_content(bars)
  local content = settings.title_bar_content
  if hl.get_config("plugin.hyprbars.bar_app_icon") == nil then
    bars.bar_title_enabled = true
    bars.bar_app_icon = nil
    return
  end
  bars.bar_title_enabled = content ~= "icon"
  bars.bar_app_icon = content == "icon" or content == "both"
end

local config = hl.config
hl.config = function(values)
  local bars = values and values.plugin and values.plugin.hyprbars
  if bars then
    local inset = button_inset(bars.bar_height or BAR_HEIGHT)
    local border = hl.get_config("general.border_size") or 0
    bars.bar_buttons_alignment = BUTTON_POSITION
    bars.bar_text_align = settings.title_align
    bars.button_rounding = BUTTON_SIZE // 2
    bars.icon_on_hover = settings.traffic_light_icons_on_hover
    bars.inactive_button_color = settings.traffic_lights_grey_inactive and "rgba(8e8e9399)" or "rgba(00000000)"
    bars.bar_padding = inset + corner_inset(border, border + inset + BUTTON_SIZE / 2)
    bars.bar_button_padding = inset + border
    title_content(bars)
    if settings.title_bars_always then
      bars.workspace_tag = ""
    end
  end
  return config(values)
end

local function wrap_add_button(hyprbars)
  if not hyprbars or hyprbars.__traffic_lights then
    return
  end
  local add_button = hyprbars.add_button
  local pending = {}
  local lights_added = false
  local tile
  local tile_added = false

  local function add_tile()
    if tile and not tile_added then
      tile_added = true
      add_button(tile)
    end
  end

  hyprbars.add_button = function(button)
    if button and (button.shape == "tile" or button.icon == "◫") then
      if not settings.title_bar_tile_button or tile then
        return
      end
      button.bg_color = TILE_COLOR
      button.fg_color = "rgba(00000099)"
      button.size = BUTTON_SIZE
      tile = button
      if lights_added then
        add_tile()
      end
      return
    end
    local light = button and LIGHTS[button.icon]
    if not light then
      return add_button(button)
    end
    if lights_added then
      return
    end

    button.bg_color = light.bg
    button.fg_color = "rgba(00000099)"
    button.size = BUTTON_SIZE
    pending[light.order] = button

    local count = 0
    for _ in pairs(pending) do
      count = count + 1
    end
    if count == LIGHT_COUNT then
      lights_added = true
      for i = 1, LIGHT_COUNT do
        add_button(pending[i])
      end
      pending = {}
      add_tile()
    end
  end
  hyprbars.__traffic_lights = true
end

local load = hl.plugin.load
hl.plugin.load = function(path, ...)
  local result = load(path, ...)
  if path == TITLEBARS then
    wrap_add_button(hl.plugin.hyprbars)
  end
  return result
end

local function theme_colors()
  local colors = {}
  local file = io.open(os.getenv("HOME") .. "/.local/state/omarchy/current/theme/colors.toml", "r")
  if file then
    for line in file:lines() do
      local key, value = line:match('^%s*([%w_]+)%s*=%s*"#(%x%x%x%x%x%x)"')
      if key then
        colors[key] = "rgb(" .. value .. ")"
      end
    end
    file:close()
  end

  local background = colors.background or "rgb(1a1b26)"
  local titlebar = colors.lighter_background
  if not titlebar or titlebar == background then
    titlebar = colors.selection or background
  end

  return {
    foreground = colors.foreground or "rgb(c0caf5)",
    titlebar = titlebar,
  }
end

if settings.title_bars_always and installed(TITLEBARS) then
  hl.plugin.load(TITLEBARS)
  if hl.plugin.hyprbars then
    local colors = theme_colors()
    local window = [[window = "address:%WINDOW%"]]
    hl.config({
      plugin = {
        hyprbars = {
          enabled = true,
          workspace_tag = "",
          bar_height = BAR_HEIGHT,
          bar_color = colors.titlebar,
          col = { text = colors.foreground },
          bar_text_font = "monospace",
          bar_text_size = 12,
          bar_text_weight = "normal",
          bar_text_align = "left",
          bar_buttons_alignment = "right",
          bar_part_of_window = true,
          bar_precedence_over_border = true,
          button_rounding = 0,
          icon_on_hover = false,
          inactive_button_color = colors.titlebar,
          on_double_click = "hyprctl dispatch 'hl.dsp.window.fullscreen({ mode = \"maximized\", action = \"toggle\", " .. window .. " })'",
        },
      },
    })
    for _, button in ipairs({
      { icon = "×", shape = "close", action = "hyprctl dispatch 'hl.dsp.window.close({ " .. window .. " })'" },
      { icon = "◫", shape = "tile", action = "omarchy-hyprland-window-tile %WINDOW%" },
      { icon = "□", shape = "maximize", action = "hyprctl dispatch 'hl.dsp.window.fullscreen({ mode = \"maximized\", action = \"toggle\", " .. window .. " })'" },
      { icon = "−", shape = "minimize", action = "omarchy-hyprland-window-minimize %WINDOW%" },
    }) do
      hl.plugin.hyprbars.add_button({
        bg_color = colors.titlebar,
        fg_color = colors.foreground,
        size = 20,
        icon = button.icon,
        shape = button.shape,
        action = button.action,
      })
    end
  end
end
