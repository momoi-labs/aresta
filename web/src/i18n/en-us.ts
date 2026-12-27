import type { SiteCopy } from "./types";

export const enUS: SiteCopy = {
  code: "en-us",
  htmlLang: "en-US",
  shortLabel: "EN",
  nativeName: "English (US)",
  path: "/",
  meta: {
    title: "Aresta: A crafted desktop, with rounded edges",
    description:
      "A desktop look for Omarchy 4.6+, inspired by macOS. Menu bar, dock, Control Center, Search, Quake Console, transitions and Aresta Settings."
  },
  skipToContent: "Skip to content",
  nav: {
    primaryAria: "Primary navigation",
    mobileAria: "Mobile navigation",
    modules: "Modules",
    tour: "Tour",
    themes: "Themes",
    gallery: "Gallery",
    install: "Install",
    answers: "Answers",
    menu: "Menu",
    light: "Light",
    dark: "Dark",
    languageLabel: "Language"
  },
  hero: {
    title: "A crafted desktop, with rounded edges.",
    subtitle: "A desktop look for Omarchy 4.6+, inspired by macOS. Each part has a switch.",
    cta: "Install Aresta",
    previewAria: "Interactive Aresta desktop preview",
    shortcutsAria: "Desktop shortcuts",
    shortcuts: {
      desktopKbd: "Desktop",
      desktopLabel: "Live switches",
      searchLabel: "Search and math",
      quakeLabel: "Quake Console",
      switcherLabel: "App Switcher",
      ccKbd: "Control Center",
      ccLabel: "Floating pills"
    },
    sim: {
      clock: "Sun 13 Dec 03:27",
      search: "Search",
      settingsSectionsAria: "Settings sections",
      appearance: "Appearance",
      wallpaper: "Wallpaper",
      menuBar: "Menu bar",
      frostedDock: "Frosted dock",
      titleBars: "Title bars",
      windows: "Windows",
      arestaDark: "Aresta Dark theme",
      homeWifi: "Home Wi-Fi",
      devicesConnected: "2 devices",
      music: "Music",
      sampleArtist: "Sample Artist",
      focus: "Focus",
      focusOn: "On",
      focusOff: "Off",
      nightLight: "Night Light",
      display: "Display",
      sound: "Sound",
      calculator: "Calculator",
      open: "Open",
      writeBody: "A desktop for Omarchy.",
      writeOpened: "Opened Welcome.md",
      writeWords: "5 Words"
    }
  },
  modulesSection: {
    heading: "Turn on only what you want.",
    intro: "Each part has a switch. Turning one off gives back Omarchy's own behavior.",
    items: [
      {
        key: "menubar",
        label: "Menu bar",
        heading: "A slim top bar",
        body: "Replaces the Omarchy bar with the menu button, active app name, clock and your status widgets.",
        points: [
          "Optional desktops as numbers or dots",
          "Uses your theme's bar text color and blurs the background by default",
          "SF Pro when installed, then Inter or Noto Sans"
        ],
        img: "/media/demos/menu-bar.gif",
        alt: "Turning on the Aresta menu bar in Aresta Settings"
      },
      {
        key: "dock",
        label: "Dock",
        heading: "Frosted glass dock",
        body: "Pinned apps, recent apps, minimized window previews, Downloads and Trash at the bottom edge.",
        points: [
          "Keeps your existing Omarchy dock pins",
          "Autohide, magnification and open-app dots",
          "Moves floating windows clear of the dock"
        ],
        img: "/media/demos/dock.png",
        alt: "The Aresta dock at the bottom of the screen"
      },
      {
        key: "cc",
        label: "Control Center",
        heading: "Control Center",
        body: "Floating pills next to the clock for Wi-Fi, Bluetooth, Focus, theme, Night Light, display, sound and media.",
        points: [
          "Click any chevron to open Omarchy's own panel",
          "Hides duplicate status icons in the bar",
          "Choose which controls and bar icons stay visible"
        ],
        img: "/media/demos/control-center.gif",
        alt: "Opening the Control Center pills in the top-right corner"
      },
      {
        key: "search",
        label: "Search",
        heading: "One field for apps, menus and math",
        body: "Super+Space opens a single search box with apps first, menu paths below and inline calculator results.",
        points: [
          "Evaluate math like 2^10 or 1+1,22 and press Enter to copy",
          "Press Backspace in an empty field to return to the previous menu",
          "Drag or resize to remember its spot per display"
        ],
        img: "/media/demos/search.gif",
        alt: "Aresta Search finding Calculator and evaluating 1+1,22"
      },
      {
        key: "titlebars",
        label: "Title bars",
        heading: "Title bars and rounded windows",
        body: "Traffic lights on floating workspaces, rounded corners, thin theme outlines and offset shadows.",
        points: [
          "Square corners under title bars via aresta-windows",
          "Optional title bars on tiled windows too",
          "One switch restores Omarchy's stock window look"
        ],
        img: "/media/demos/title-bars.gif",
        alt: "Floating windows with Aresta title bars and traffic lights"
      },
      {
        key: "quake",
        label: "Quake Console",
        heading: "Drop-down Quake Console",
        body: "Press Super+Alt+` to expand your selected app from the menu bar, matching the bar to the window color.",
        points: [
          "Pick any installed app or executable as default",
          "Left, Center, Right or Free position and edge resize",
          "Dynamic, Slide, Curtain, Fade or None animations"
        ],
        img: "/media/demos/quake-console.gif",
        alt: "Expanding the Quake Console from the menu bar"
      },
      {
        key: "switcher",
        label: "App Switcher",
        heading: "App Switcher on Super+Tab",
        body: "A centered strip of open apps in most-recently-used order, like Cmd+Tab.",
        points: [
          "Brings minimized windows back when selected",
          "Works even if you keep the default Omarchy bar",
          "Super+Q quits the app. Super+` cycles through its windows"
        ],
        img: "/media/demos/switcher.png",
        alt: "The centered app switcher strip over three windows"
      },
      {
        key: "auth",
        label: "Authorization",
        heading: "Clear authorization prompts",
        body: "Shows the account and exact command before you enter a password, styled to match your desktop.",
        points: [
          "Press Ctrl+E for an optional AI explanation",
          "Skips AI on private, shortened and drive prompts",
          "Switch back to Omarchy's dialog live in Settings"
        ],
        img: "/media/demos/authorization.gif",
        alt: "The Aresta authorization dialog with command explanation"
      }
    ]
  },
  tourSection: {
    heading: "How it works.",
    intro: "Qt 6 shaders, a small Hyprland plugin and an optional GTK 4 settings app.",
    canvasAria: "Interactive GPU shader transition preview",
    styleAria: "Transition style",
    chapters: [
      {
        key: "quake",
        title: "Quake Console from the bar.",
        body: "Expands straight from the menu bar and matches the bar to the selected app's color while open. Pick any app, position and animation style.",
        img: "/media/demos/quake-console.gif",
        alt: "Expanding the Quake Console from the menu bar"
      },
      {
        key: "shaders",
        title: "One-pass screen transitions.",
        body: "Holds a frame of the screen while applying theme or wallpaper changes, then reveals the result with Crossfade, Omarchy wipe or Katana.",
        interactive: true
      },
      {
        key: "windows",
        title: "Square seams under title bars.",
        body: "The aresta-windows Hyprland plugin squares the app's top corners under title bars and draws offset Gaussian shadows.",
        img: "/media/demos/title-bars.gif",
        alt: "Windows with square seams under title bars and rounded bottom corners"
      },
      {
        key: "settings",
        title: "Aresta Settings and Doctor.",
        body: "Optional GTK 4 app with live previews, health checks and TOML backup. Skip it if you prefer editing settings.toml.",
        img: "/media/demos/settings.png",
        alt: "Doctor page in Aresta Settings with health checks and backup controls"
      }
    ],
    shaderStyles: {
      crossfade: "Crossfade",
      wipe: "Omarchy wipe",
      katana: "Katana",
      preview: "Preview transition"
    }
  },
  themesSection: {
    heading: "Works with every Omarchy theme.",
    intro: "Includes Aresta Light and Aresta Dark, five paired wallpapers and sunrise-to-sunset switching.",
    compareAria: "Compare Aresta Light and Aresta Dark",
    wallpapersAria: "Wallpapers",
    appearance: "Appearance",
    mode: "Mode",
    autoSunrise: "Auto (Sunrise)",
    autoSunset: "Auto (Sunset)",
    blurPanels: "Blur behind panels",
    enabled: "Enabled",
    icons: "Icons",
    wallpapers: [
      { file: "1-aurora.webp", name: "Aurora" },
      { file: "2-horizon.webp", name: "Horizon" },
      { file: "3-ribbon.webp", name: "Ribbon" },
      { file: "4-tiles.webp", name: "Tiles" },
      { file: "5-chamfer.webp", name: "Chamfer" }
    ]
  },
  gallerySection: {
    heading: "See it in action.",
    intro: "Captures from Omarchy running Aresta.",
    prevAria: "Previous screenshot",
    nextAria: "Next screenshot",
    slideLabel: "Slide",
    slides: [
      { img: "/media/demos/themes.png", alt: "Aresta Light on the left and Aresta Dark on the right", caption: "Aresta Light and Aresta Dark" },
      { img: "/media/demos/dock.png", alt: "Aresta dock with pinned apps and minimized window preview", caption: "Dock with minimized window preview" },
      { img: "/media/demos/control-center.gif", alt: "Opening Control Center pills", caption: "Control Center pills" },
      { img: "/media/demos/search.gif", alt: "Aresta Search evaluating math", caption: "Search and built-in math" },
      { img: "/media/demos/quake-console.gif", alt: "Quake Console expanding from the menu bar", caption: "Quake Console from the menu bar" },
      { img: "/media/demos/switcher.png", alt: "App Switcher strip centered over windows", caption: "App Switcher on Super+Tab" },
      { img: "/media/demos/settings.png", alt: "Doctor page in Aresta Settings", caption: "Aresta Settings and Doctor" }
    ]
  },
  installSection: {
    heading: "Install in one command.",
    intro: "Requires Omarchy 4.6 or newer and mise. Installs aresta-update and Omarchy hooks to keep Aresta and aresta-windows up to date.",
    copy: "Copy",
    copied: "Copied",
    copyFailed: "Copy failed",
    fullTitle: "Full install",
    fullBody: "All seven plugins, themes, the window plugin, aresta-update, Auto appearance timer and Aresta Settings (prebuilt on x86_64).",
    minimalTitle: "Without Settings",
    minimalBody: "Installs everything except Aresta Settings and its Auto appearance timer.",
    updateTitle: "Update",
    updateBody: "Pull the latest GitHub release and rebuild aresta-windows if Hyprland changed. Runs automatically during omarchy update.",
    sourceTitle: "From source",
    sourceBody: "Build Aresta Settings locally with GTK 4. mise installs nsh for you.",
    uninstallTitle: "Uninstall",
    uninstallBody: "Run ~/.local/share/aresta/uninstall.sh, or ./uninstall.sh from a manual clone. Keeps settings.toml."
  },
  faqSection: {
    heading: "Quick answers.",
    items: [
      {
        question: "Can I turn off just one part?",
        answer: "Yes. Each part has a switch in Aresta Settings. Turn it off to restore Omarchy's default behavior."
      },
      {
        question: "Does it keep my Omarchy themes and dock pins?",
        answer: "Yes. Every plugin follows your active Omarchy theme, and the dock shares your existing Omarchy dock pins."
      },
      {
        question: "What happens after a Hyprland update?",
        answer: "Aresta's Omarchy post-update and post-boot hooks rebuild aresta-windows automatically when Hyprland updates. You can also run aresta-update --windows-only manually."
      },
      {
        question: "What do I need to install Aresta?",
        answer: "Every install requires mise, even if you skip Settings. Aresta Settings needs GTK 4. On x86_64, the installer downloads and verifies the package. If that fails or you use another architecture, mise installs nsh for a local build."
      },
      {
        question: "Are AI command explanations required?",
        answer: "No. Press Ctrl+E when you want Omarchy's default agent to explain a command, or disable AI explanations in Aresta Settings or settings.toml."
      },
      {
        question: "How do I uninstall Aresta?",
        answer: "Run ~/.local/share/aresta/uninstall.sh. If you cloned the repository yourself, run ./uninstall.sh from that directory. Your settings.toml stays in place."
      }
    ]
  },
  footer: {
    credit: "Built by Momoi Labs for Omarchy.",
    releases: "Releases",
    changelog: "Changelog",
    legal: "macOS is a trademark of Apple Inc. Aresta is open-source software and is not affiliated with Apple.",
    origin: "Made in Brazil 🇧🇷"
  }
};
