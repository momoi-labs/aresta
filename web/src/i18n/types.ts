export type LocaleCode = "en-us" | "pt-br" | "es-es";

export type ModuleKey =
  | "menubar"
  | "dock"
  | "cc"
  | "search"
  | "titlebars"
  | "quake"
  | "switcher"
  | "auth";

export type TourKey = "quake" | "shaders" | "windows" | "settings";

export interface ModuleItem {
  key: ModuleKey;
  label: string;
  heading: string;
  body: string;
  points: [string, string, string];
  img: string;
  alt: string;
}

export interface TourChapter {
  key: TourKey;
  title: string;
  body: string;
  img?: string;
  alt?: string;
  interactive?: boolean;
}

export interface GallerySlide {
  img: string;
  alt: string;
  caption: string;
}

export interface FaqEntry {
  question: string;
  answer: string;
}

export interface SiteCopy {
  code: LocaleCode;
  htmlLang: string;
  shortLabel: string;
  nativeName: string;
  path: string;
  meta: {
    title: string;
    description: string;
  };
  skipToContent: string;
  nav: {
    primaryAria: string;
    mobileAria: string;
    modules: string;
    tour: string;
    themes: string;
    gallery: string;
    install: string;
    answers: string;
    menu: string;
    light: string;
    dark: string;
    languageLabel: string;
  };
  hero: {
    title: string;
    subtitle: string;
    cta: string;
    previewAria: string;
    shortcutsAria: string;
    shortcuts: {
      desktopKbd: string;
      desktopLabel: string;
      searchLabel: string;
      quakeLabel: string;
      switcherLabel: string;
      ccKbd: string;
      ccLabel: string;
    };
    sim: {
      clock: string;
      search: string;
      settingsSectionsAria: string;
      appearance: string;
      wallpaper: string;
      menuBar: string;
      frostedDock: string;
      titleBars: string;
      windows: string;
      arestaDark: string;
      homeWifi: string;
      devicesConnected: string;
      music: string;
      sampleArtist: string;
      focus: string;
      focusOn: string;
      focusOff: string;
      nightLight: string;
      display: string;
      sound: string;
      calculator: string;
      open: string;
      writeBody: string;
      writeOpened: string;
      writeWords: string;
    };
  };
  modulesSection: {
    heading: string;
    intro: string;
    items: ModuleItem[];
  };
  tourSection: {
    heading: string;
    intro: string;
    canvasAria: string;
    styleAria: string;
    chapters: TourChapter[];
    shaderStyles: {
      crossfade: string;
      wipe: string;
      katana: string;
      preview: string;
    };
  };
  themesSection: {
    heading: string;
    intro: string;
    compareAria: string;
    wallpapersAria: string;
    appearance: string;
    mode: string;
    autoSunrise: string;
    autoSunset: string;
    blurPanels: string;
    enabled: string;
    icons: string;
    wallpapers: { file: string; name: string }[];
  };
  gallerySection: {
    heading: string;
    intro: string;
    prevAria: string;
    nextAria: string;
    slideLabel: string;
    slides: GallerySlide[];
  };
  installSection: {
    heading: string;
    intro: string;
    copy: string;
    copied: string;
    copyFailed: string;
    fullTitle: string;
    fullBody: string;
    minimalTitle: string;
    minimalBody: string;
    updateTitle: string;
    updateBody: string;
    sourceTitle: string;
    sourceBody: string;
    uninstallTitle: string;
    uninstallBody: string;
  };
  faqSection: {
    heading: string;
    items: FaqEntry[];
  };
  footer: {
    credit: string;
    releases: string;
    changelog: string;
    legal: string;
    origin: string;
  };
}
