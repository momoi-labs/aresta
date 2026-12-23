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
  quake_enabled = false,
  quake_expand = true,
  quake_app = "",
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

local function read_settings(values)
  local settings_file = io.open(os.getenv("HOME") .. "/.config/aresta/settings.toml", "r")
  if not settings_file then return end
  for line in settings_file:lines() do
    local key, raw = line:match("^%s*([%w_]+)%s*=%s*(.-)%s*$")
    local current = key and values[key]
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
        values[key] = value
      end
    end
  end
  settings_file:close()
end

read_settings(settings)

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
  if window.class == "dev.momoi-labs.aresta.settings" and window.floating then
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

local CONSOLE = "special:qconsole"
local toggle_console = hl.dsp.workspace.toggle_special("qconsole")
local quake = {}

local function bar_enabled()
  local shell = io.open(os.getenv("HOME") .. "/.config/omarchy/shell.json", "r")
  if not shell then return true end
  local bar = shell:read("*a"):match('"bar"%s*:%s*(%b{})') or ""
  shell:close()
  return bar:find('"id"%s*:%s*"dev%.momoi%-labs%.aresta"') ~= nil
end

settings.quake_expand = settings.quake_expand and bar_enabled()

local function alone()
  local windows = hl.get_workspace_windows(CONSOLE)
  return #windows == 0 or (#windows == 1 and not windows[1].floating)
end

local function layout(left, right, bottom)
  hl.workspace_rule({
    workspace = CONSOLE,
    gaps_in = 0,
    gaps_out = { top = 0, left = left, right = right, bottom = bottom },
    no_border = true,
  })
  hl.exec_scheduled_prop_refresh_immediately()
end

local function restore_layout()
  local ws = hl.get_workspace(CONSOLE)
  local monitor = ws and ws.visible and ws.monitor or hl.get_active_monitor()
  if not monitor or not monitor.scale or monitor.scale <= 0 then return end
  local width, height = monitor.width, monitor.height
  if monitor.transform % 2 == 1 then width, height = height, width end
  local reserved = monitor.reserved
  width = width / monitor.scale - reserved.left - reserved.right
  height = height / monitor.scale - reserved.top - reserved.bottom
  local tall = math.floor(height / 2)
  local side = alone() and math.max(0, math.floor(width / 2 - tall)) or 0
  layout(side, side, math.floor(height - tall))
end

local function reset_quake()
  if not quake.radius then return end
  hl.window_rule({ name = "aresta-quake", enabled = false })
  quake.radius = nil
  restore_layout()
  local plugin = hl.plugin.aresta_windows
  if plugin and plugin.reset_quake then plugin.reset_quake() end
end

local function toggle_quake()
  if settings.quake_expand and alone() and #hl.get_layers({ namespace = "aresta-quake" }) > 0 then
    emit("quake")
  else
    reset_quake()
    hl.dispatch(toggle_console)
  end
end

function quake.capable()
  local plugin = hl.plugin.aresta_windows
  assert(plugin and plugin.quake_dim and plugin.quake_instant, "aresta-windows has no quake dim")
end

local function find_monitor(selector)
  if type(selector) == "number" and hl.get_monitors then
    for _, monitor in ipairs(hl.get_monitors()) do
      if monitor.id == selector then return monitor end
    end
  end
  return hl.get_monitor(selector)
end

function quake.dim(monitor_id, value)
  local plugin = hl.plugin.aresta_windows
  local monitor = find_monitor(monitor_id)
  if not (plugin and plugin.quake_dim and monitor) then return end
  local strength = hl.get_config("decoration.dim_special") or 0
  local special = hl.get_active_special_workspace(monitor)
  if special and special.name ~= CONSOLE then value = strength end
  plugin.quake_dim(monitor.id, value, strength)
end

function quake.apply(left, right, bottom, radius, show, monitor_id, instant, still)
  local ws = hl.get_workspace(CONSOLE)
  local open = ws and ws.visible
  local owner = open and ws.monitor
  if owner and monitor_id ~= nil and owner.id ~= monitor_id then return end
  if show == false and (not owner or owner.id ~= monitor_id) then return end

  local eligible = settings.quake_expand and alone()
  if not eligible then reset_quake() end
  local target = owner
  if show == false then
    owner:set_special_workspace(nil)
  elseif show == true and eligible and not open then
    target = find_monitor(monitor_id)
    if not target then return end
    target:set_special_workspace("qconsole")
  end
  if not eligible then return end

  local plugin = hl.plugin.aresta_windows
  if plugin and plugin.quake and (show ~= nil or not quake.radius) then plugin.quake() end
  if instant and show ~= nil and target and plugin and plugin.quake_instant then
    local special = hl.get_active_special_workspace(target)
    if (special ~= nil and special.name == CONSOLE) == show then plugin.quake_instant(target.id, still) end
  end
  if show == false or (show == nil and not open) then return end
  if quake.radius ~= radius then
    hl.window_rule({
      name = "aresta-quake",
      enabled = true,
      match = { workspace = CONSOLE, float = false },
      rounding = radius,
      rounding_power = 2,
      no_anim = true,
    })
    quake.radius = radius
  end
  layout(left, right, bottom)
end

local function shell_quote(str)
  if str == "" then return "''" end
  if str:match("^[%w_./:=,@%+%-]+$") then return str end
  return "'" .. str:gsub("'", "'\\''") .. "'"
end

local function expand_home(path)
  local home = os.getenv("HOME") or ""
  if path == "~" then return home end
  if path:sub(1, 2) == "~/" then return home .. path:sub(2) end
  return path
end

local DESKTOP_LAUNCHER = [=[
import os, shutil, stat, sys
def fb():
  os.execvp("omarchy-agent", ["omarchy-agent", "--pick"])
def reg(p):
  try: return stat.S_ISREG(os.stat(p).st_mode)
  except OSError: return False
def cmd_ok(p):
  if not p: return True
  if "/" in p: return reg(p) and os.access(p, os.X_OK)
  return shutil.which(p) is not None
def unesc(raw):
  out, i, n, m = [], 0, len(raw), {"s":" ","n":"\n","t":"\t","r":"\r","\\":"\\"}
  while i < n:
    if raw[i] == "\\" and i + 1 < n and raw[i + 1] in m:
      out.append(m[raw[i + 1]]); i += 2
    else:
      out.append(raw[i]); i += 1
  return "".join(out)
def split_exec(raw):
  args, cur, tok, q, i, n = [], [], False, False, 0, len(raw)
  while i < n:
    c = raw[i]
    if q:
      if c == "\"": q = False; i += 1
      elif c == "\\" and i + 1 < n and raw[i + 1] in "\"`$\\":
        cur.append(raw[i + 1]); i += 2
      else: cur.append(c); i += 1
    else:
      if c.isspace():
        if tok: args.append("".join(cur)); cur, tok = [], False
        i += 1
      elif c == "\"": q, tok = True, True; i += 1
      else: cur.append(c); tok = True; i += 1
  if q: return None
  if tok: args.append("".join(cur))
  return args
def expand(arg, name, icon, path):
  if len(arg) == 2 and arg[0] == "%" and arg[1] in "fFuUdDnNvm": return []
  if arg == "%i": return ["--icon", icon] if icon else []
  if arg == "%c": return [name] if name else []
  if arg == "%k": return [path]
  out, i, n = [], 0, len(arg)
  while i < n:
    if arg[i] == "%" and i + 1 < n:
      c = arg[i + 1]
      if c == "%": out.append("%"); i += 2
      elif c == "c": out.append(name); i += 2
      elif c == "k": out.append(path); i += 2
      elif c in "fFuUdDnNvmi": i += 2
      elif c.isalpha(): return None
      else: out.append("%"); i += 1
    else: out.append(arg[i]); i += 1
  return ["".join(out)]
def find_desktop(spec):
  if spec.startswith("/") or spec.startswith("~/"):
    p = os.path.expanduser(spec)
    return p if reg(p) else None
  if "/" in spec: return None
  home = os.environ.get("HOME", "")
  dirs = []
  dh = os.environ.get("XDG_DATA_HOME", "")
  if dh.startswith("/"): dirs.append(os.path.join(dh, "applications"))
  elif home: dirs.append(os.path.join(home, ".local/share/applications"))
  for d in (os.environ.get("XDG_DATA_DIRS") or "/usr/local/share:/usr/share").split(":"):
    if d.startswith("/"): dirs.append(os.path.join(d, "applications"))
  if home: dirs.append(os.path.join(home, ".local/share/flatpak/exports/share/applications"))
  dirs.append("/var/lib/flatpak/exports/share/applications")
  for d in dirs:
    cand = os.path.join(d, spec)
    if reg(cand): return cand
    if "-" in spec:
      nested = os.path.join(d, spec.replace("-", "/"))
      if reg(nested): return nested
  return None
path = find_desktop(sys.argv[1] if len(sys.argv) > 1 else "")
if not path: fb()
sec = None
etype = exec_raw = name = icon = try_exec = workdir = ""
terminal = hidden = False
try:
  with open(path, "r", encoding="utf-8", errors="replace") as f:
    for line in f:
      s = line.strip()
      if not s or s.startswith("#"): continue
      if s.startswith("[") and s.endswith("]"):
        if sec == "Desktop Entry": break
        sec = s[1:-1]
      elif sec == "Desktop Entry" and "=" in s:
        k, v = s.split("=", 1)
        k, v = k.strip(), v.strip()
        if k == "Type" and not etype: etype = v
        elif k == "Exec" and not exec_raw: exec_raw = unesc(v)
        elif k == "Name" and not name: name = unesc(v)
        elif k == "Icon" and not icon: icon = unesc(v)
        elif k == "TryExec" and not try_exec: try_exec = unesc(v)
        elif k == "Terminal": terminal = v == "true"
        elif k == "Hidden": hidden = v == "true"
        elif k == "Path" and not workdir: workdir = unesc(v)
except OSError:
  fb()
if hidden or etype != "Application" or not exec_raw or not cmd_ok(try_exec): fb()
tokens = split_exec(exec_raw)
if not tokens: fb()
argv = []
for tok in tokens:
  exp = expand(tok, name, icon, path)
  if exp is None: fb()
  argv.extend(exp)
if not argv: fb()
if terminal: argv = ["omarchy-launch-tui"] + argv
try:
  if workdir: os.chdir(workdir)
  os.execvp(argv[0], argv)
except OSError:
  fb()
]=]

local function resolve_quake_app(spec)
  if type(spec) ~= "string" then return nil end
  local trimmed = spec:match("^%s*(.-)%s*$")
  if trimmed == "" or trimmed:find('["\r\n]') then return nil end

  if trimmed:lower():sub(-8) == ".desktop" then
    if trimmed:sub(1, 1) == "/" or trimmed:sub(1, 2) == "~/" or not trimmed:find("/", 1, true) then
      return "exec python3 -c " .. shell_quote(DESKTOP_LAUNCHER) .. " " .. shell_quote(trimmed)
    end
    return nil
  end

  if trimmed:sub(1, 1) == "/" or trimmed:sub(1, 2) == "~/" then
    local quoted = shell_quote(expand_home(trimmed))
    return "if [ -f " .. quoted .. " ] && [ -x " .. quoted .. " ]; then exec " .. quoted .. "; else exec omarchy-agent --pick; fi"
  end

  return nil
end

quake.resolve_app = resolve_quake_app

local exec_cmd = hl.exec_cmd
if exec_cmd then
  hl.exec_cmd = function(cmd, rules, ...)
    if settings.quake_expand and cmd == "omarchy-agent --pick"
        and type(rules) == "table" and rules.workspace == CONSOLE .. " silent" then
      local custom = resolve_quake_app(settings.quake_app)
      if custom then
        return exec_cmd(custom, rules, ...)
      end
    end
    return exec_cmd(cmd, rules, ...)
  end
end

package.loaded["aresta.quake"] = quake
hl.layer_rule({ match = { namespace = "^aresta-quake(-panel)?$" }, no_anim = true, animation = "none" })

local grave = "SUPER + code:49"
local alt_grave = "SUPER + ALT + code:49"
local shift_grave = "SUPER + SHIFT + code:49"
local taken = {}
local cleared_stock = {}
local bound_quake = {}

local function reserve(key)
  taken[settings[key]:gsub("grave$", "code:49")] = true
end

local function clear_stock(key)
  if cleared_stock[key] then return end
  hl.unbind((key:gsub("code:49$", "grave")))
  hl.unbind(key)
  cleared_stock[key] = true
end

if settings.switcher_enabled then
  hl.unbind("SUPER + TAB")
  hl.unbind("SUPER + SHIFT + TAB")
  reserve("shortcut_switcher_next")
  reserve("shortcut_switcher_previous")
end
if settings.quit_enabled then
  hl.unbind("SUPER + Q")
  reserve("shortcut_quit")
end
if settings.cycle_enabled then reserve("shortcut_cycle") end

if settings.quake_expand or taken[grave] then
  clear_stock(grave)
end
if (settings.quake_expand and settings.quake_enabled) or taken[shift_grave] then
  clear_stock(shift_grave)
end

if settings.switcher_enabled then
  bind("shortcut_switcher_next", "Switch apps", switcher_step("next", "shortcut_switcher_next"), { repeating = true })
  bind("shortcut_switcher_previous", "Switch apps backwards", switcher_step("previous", "shortcut_switcher_previous"), { repeating = true })
end
if settings.quit_enabled then
  bind("shortcut_quit", "Quit app (close all its windows)", apps.quit)
end
if settings.cycle_enabled then
  bind("shortcut_cycle", "Cycle windows of the same app", apps.cycle)
end
local move_console = hl.dsp.window.move({ workspace = CONSOLE, follow = false })

local function bind_quake_key(key, description, action)
  if key == "" or taken[key:gsub("grave$", "code:49")] then return end
  o.bind(key, description, action)
  bound_quake[#bound_quake + 1] = key
end

local function bind_quake(refresh)
  if settings.quake_expand and settings.quake_enabled then
    if not taken[grave] then clear_stock(grave) end
    if not taken[shift_grave] then clear_stock(shift_grave) end
    bind_quake_key(settings.shortcut_quake_toggle, "Toggle Quake console", toggle_quake)
    bind_quake_key(settings.shortcut_quake_move, "Move window to Quake console", move_console)
  else
    if taken[grave] then
      bind_quake_key(alt_grave, "Toggle Quake console", toggle_quake)
    elseif settings.quake_expand or cleared_stock[grave] then
      clear_stock(grave)
      bind_quake_key(grave, "Toggle Quake console", toggle_quake)
    end
    if refresh and not taken[shift_grave] and (settings.quake_expand or cleared_stock[shift_grave]) then
      clear_stock(shift_grave)
      bind_quake_key(shift_grave, "Move window to Quake console", move_console)
    end
  end
end

bind_quake(false)

function quake.refresh()
  local keys = { quake_expand = true, quake_enabled = false, quake_app = "", shortcut_quake_toggle = alt_grave, shortcut_quake_move = shift_grave }
  read_settings(keys)
  keys.quake_expand = keys.quake_expand and bar_enabled()
  local bind_changed = false
  for _, key in ipairs({ "quake_expand", "quake_enabled", "shortcut_quake_toggle", "shortcut_quake_move" }) do
    if settings[key] ~= keys[key] then bind_changed = true end
  end
  for key, value in pairs(keys) do
    settings[key] = value
  end
  if not bind_changed then return end

  for _, key in ipairs(bound_quake) do hl.unbind(key) end
  bound_quake = {}
  bind_quake(true)
  if not settings.quake_expand then reset_quake() end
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
    if shadow.reset_quake then shadow.reset_quake() end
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
