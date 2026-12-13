var vault = {
  "com.1password.1Password.unlock": ["1Password", "unlock"],
  "com.1password.1Password.authorizeCLI": ["1Password CLI", "allow"],
  "com.1password.1Password.authorizeSshAgent": ["1Password SSH Agent", "allow"]
}

var explanations = {
  "/usr/bin/echo oi": ["echo", "What does /usr/bin/echo oi do?", "O que /usr/bin/echo oi faz?"],
  "/usr/bin/id": ["id", "What does /usr/bin/id show?", "O que /usr/bin/id mostra?"],
  "/usr/bin/whoami": ["whoami", "Whose name does /usr/bin/whoami show?", "Qual nome /usr/bin/whoami mostra?"],
  "/usr/bin/true": ["true", "What does /usr/bin/true do?", "O que /usr/bin/true faz?"],
  "/usr/bin/pacman -Syu": ["upgrade", "What does /usr/bin/pacman -Syu change on Arch Linux?", "O que /usr/bin/pacman -Syu muda no Arch Linux?"],
  "/usr/bin/pacman -Qu": ["updates", "What does /usr/bin/pacman -Qu list on Arch Linux?", "O que /usr/bin/pacman -Qu lista no Arch Linux?"]
}

function command(message) {
  if (/[\x00-\x1f\x7f\u200e\u200f\u202a-\u202e\u2066-\u2069]/.test(message)) return null
  var m = /^Authentication is (?:needed|required) to run \x60([^\x60']+)' as (?:the super user|user (?:[^()'\x60]+ \()?([a-z_][a-z0-9_.-]*[$]?)\)?)$/.exec(message)
  if (!m || !m[1].startsWith("/") || m[1].includes(" ... ") || m[1].includes("…")) return null
  var end = message.slice(message.lastIndexOf("' as ") + 5)
  if (m[2] && end !== "user " + m[2] && !end.endsWith(" (" + m[2] + ")")) return null
  return { text: m[1], target: m[2] || "root", path: m[1].split(" ")[0] }
}

function literal(text) {
  return text.replace(/[\x00-\x08\x0b-\x1f\x7f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, function(ch) {
    return "\\u" + ("0000" + ch.charCodeAt(0).toString(16)).slice(-4)
  })
}

function privateText(s) {
  return /(?:password|passwd|passphrase|token|secret|credential|api[-_]?key|private[-_]?key|authorization|bearer)\s*(?:[=:]|\s+)\S|(?:https?|ssh):\/\/[^/\s]+@|[a-z][a-z0-9+.-]*:\/\/[^/\s:@]+:[^/\s@]+@|(?:^|\s)-[pP]\S+|(?:sk-|ghp_|gho_|ghs_|github_pat_|glpat-|xox[bpas]-)[a-zA-Z0-9_-]{8}|\bAKIA[0-9A-Z]{16}\b|-----BEGIN\s/i.test(s)
}

function describe(id, message, icon, language) {
  var result = { action: "allow", sensitive: privateText(message), icon: "" }
  if (id === "org.omarchy.setup-security-fingerprint-enroll" || /^org\.omarchy\.pkg-add-curated\.[a-z0-9_-]+$/.test(id)) {
    result.name = "Omarchy"
    result.icon = "omarchy"
    result.action = id.endsWith("-enroll") ? "setup" : "install"
  } else if (id === "org.freedesktop.policykit.exec") {
    result.icon = "terminal"
    result.command = command(message)
    if (result.command) {
      result.action = "run"
      if (!result.sensitive) {
        var entry = explanations[result.command.text]
        if (entry) {
          result.help = entry[0]
          result.question = entry[language === "pt-BR" ? 2 : 1]
        } else {
          result.question = language === "pt-BR"
            ? "O que " + result.command.text + " faz?"
            : "What does " + result.command.text + " do?"
        }
      }
    }
  } else if (Object.hasOwnProperty.call(vault, id)) {
    result.vault = true
    result.name = vault[id][0]
    result.action = vault[id][1]
    result.icon = "1password"
  } else if (icon && /^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,127}$/.test(icon)) {
    result.icon = icon
  }
  return result
}

function matches(expected, command, now) {
  if (!expected || !command || now > expected.until) return false
  var program = expected.program
  return program === command.text || (program.split(" ")[0].indexOf("/") < 0
    && "/usr/bin/" + program === command.text)
}

function identityName(identity) {
  if (!identity) return ""
  return String(identity.string || identity.displayName || (identity.id === undefined ? "" : identity.id))
}

function driveAllowed(device) {
  return /^\/dev\/(?:sd[a-z]+[0-9]*|vd[a-z]+[0-9]*|xvd[a-z]+[0-9]*|nvme[0-9]+n[0-9]+(?:p[0-9]+)?|mmcblk[0-9]+(?:p[0-9]+)?|loop[0-9]+(?:p[0-9]+)?|dm-[0-9]+|md[0-9]+(?:p[0-9]+)?)$/.test(device)
}

function fingerprintConfigured(raw) {
  return raw.split("\n").some(function(line) {
    return /^\s*auth\s+[^#]*\bpam_fprintd\.so\b/.test(line)
  })
}

function preferences(raw) {
  var values = { original: false, summary: false, ai: true }
  for (var line of raw.split("\n")) {
    if (/^\s*\[/.test(line)) break
    var match = /^\s*authorization_(original|summary|ai)\s*=\s*(true|false)\s*(?:#.*)?$/.exec(line)
    if (match) values[match[1]] = match[2] === "true"
  }
  return values
}

function windowSettings(raw, sharp, rounded, noGaps, noAnimations) {
  var values = {
    windows_enabled: true, corners_enabled: true, border_enabled: true, shadow_enabled: true,
    window_rounding: 24, window_rounding_power: 3.1, border_size: 1,
    border_light_opacity: 5, border_dark_opacity: 15,
    shadow_range: 45, shadow_offset: 18, shadow_active_opacity: 20
  }
  var limits = { window_rounding: 24, window_rounding_power: 5, border_size: 8, shadow_range: 60, shadow_offset: 40 }
  for (var line of raw.split("\n")) {
    if (/^\s*\[/.test(line)) break
    var match = /^\s*([a-z_]+)\s*=\s*(true|false|\d+(?:\.\d+)?)\s*(?:#.*)?$/.exec(line)
    if (!match || !Object.prototype.hasOwnProperty.call(values, match[1])) continue
    var key = match[1]
    var value = match[2]
    if (typeof values[key] === "boolean") {
      if (value === "true" || value === "false") values[key] = value === "true"
    } else if (isFinite(Number(value))) {
      values[key] = Math.max(key === "window_rounding_power" ? 2 : 0, Math.min(limits[key] || 100, Number(value)))
    }
  }
  values.corners_enabled = !sharp && !noGaps && (rounded || (values.windows_enabled && values.corners_enabled))
  if (rounded) {
    values.window_rounding = 6
    values.window_rounding_power = 3
  }
  values.border_enabled = noGaps || (values.windows_enabled && values.border_enabled)
  if (noGaps) values.border_size = 0
  values.shadow_enabled = !noAnimations && (!values.windows_enabled || values.shadow_enabled)
  return values
}

function prompt(commandText, targetUser, language) {
  return "Target user: " + (targetUser || "root") + "\n" +
    "Command: " + commandText + "\n" +
    "Language: " + (language === "pt-BR" ? "Brazilian Portuguese" : "English") + "\n" +
    "Output: JSON {\"effect\", \"impact\"}"
}

function answer(raw) {
  try {
    var text = String(raw || "").trim()
    if (!text || text.length > 32768) return null
    var start = text.indexOf("{")
    var end = text.lastIndexOf("}")
    if (start < 0 || end <= start) return null
    var fields = JSON.parse(text.slice(start, end + 1))
    if (fields && typeof fields === "object" && !Array.isArray(fields) && typeof fields.response === "string" && fields.done !== false && fields.done_reason !== "length") {
      fields = JSON.parse(fields.response)
    }
    if (!fields || typeof fields !== "object" || Array.isArray(fields)) return null
    function sentence(value) {
      if (typeof value !== "string" || value.length > 240) return ""
      return literal(value.replace(/\s+/g, " ").trim())
    }
    var effect = sentence(fields.effect)
    var impact = sentence(fields.impact)
    if (effect && impact) return { effect: effect, impact: impact }
  } catch (error) {}
  return null
}

if (typeof module !== "undefined") module.exports = { command, describe, literal, matches, identityName, driveAllowed, fingerprintConfigured, privateText, preferences, windowSettings, prompt, answer }
