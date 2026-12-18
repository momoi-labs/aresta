import type { ModuleItem, TourChapter } from "../i18n/types";
import { initShaderPreview, type TransitionStyle } from "./transitions";

interface ClientPayload {
  modules: Record<string, ModuleItem>;
  tour: Record<string, TourChapter>;
  copiedLabel: string;
  copyFailedLabel: string;
  focusOn: string;
  focusOff: string;
}

const payloadEl = document.getElementById("aresta-client-data");
const payload: ClientPayload = payloadEl?.textContent
  ? JSON.parse(payloadEl.textContent)
  : {
      modules: {},
      tour: {},
      copiedLabel: "Copied",
      copyFailedLabel: "Copy failed",
      focusOn: "On",
      focusOff: "Off"
    };

const root = document.documentElement;
const header = document.getElementById("site-header");
const desktopStage = document.getElementById("desktop-stage");

const syncHeaderScroll = () => {
  if (!header) return;
  header.classList.toggle("is-scrolled", window.scrollY > 12);
};
syncHeaderScroll();
window.addEventListener("scroll", syncHeaderScroll, { passive: true });

const mobilePopover = document.getElementById("mobile-nav") as (HTMLElement & { hidePopover?: () => void }) | null;
if (mobilePopover) {
  mobilePopover.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      if (typeof mobilePopover.hidePopover === "function") {
        try {
          mobilePopover.hidePopover();
        } catch (_) {}
      }
    });
  });
}

const themeButtons = document.querySelectorAll<HTMLButtonElement>("[data-theme-choice]");
const stageDarkSwitch = document.getElementById("stage-dark-switch") as HTMLInputElement | null;
const ccThemePill = document.getElementById("sim-cc-theme");
const dockThemeBtn = document.getElementById("dock-theme-btn");

const applyTheme = (mode: string, persist = true) => {
  const isDark = mode === "dark";
  root.dataset.theme = mode;
  if (desktopStage) desktopStage.dataset.stageTheme = mode;

  if (persist) {
    try {
      localStorage.setItem("aresta-theme", mode);
    } catch (_) {}
  }

  themeButtons.forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.themeChoice === mode));
  });
  if (stageDarkSwitch) stageDarkSwitch.checked = isDark;
  if (ccThemePill) {
    ccThemePill.classList.toggle("is-on", isDark);
    ccThemePill.setAttribute("aria-pressed", String(isDark));
  }

  document.querySelectorAll<HTMLButtonElement>(".wallpaper-swatch").forEach((swatch) => {
    const img = swatch.querySelector("img");
    const file = swatch.dataset.wallpaper;
    if (img && file) {
      img.src = `/media/wallpapers/${isDark ? "dark" : "light"}/${file}`;
    }
  });
};

applyTheme(root.dataset.theme === "dark" ? "dark" : "light", false);

themeButtons.forEach((btn) => {
  btn.addEventListener("click", () => applyTheme(btn.dataset.themeChoice || "light"));
});

const flipTheme = () => applyTheme(root.dataset.theme === "dark" ? "light" : "dark");
if (ccThemePill) ccThemePill.addEventListener("click", flipTheme);
if (dockThemeBtn) dockThemeBtn.addEventListener("click", flipTheme);

const focusedAppLabel = document.getElementById("sim-focused-app");
const shortcutChoices = document.querySelectorAll<HTMLButtonElement>("[data-overlay-select]");
const overlayPanels: Record<string, HTMLElement | null> = {
  quake: document.getElementById("sim-quake"),
  cc: document.getElementById("sim-cc"),
  search: document.getElementById("sim-search"),
  switcher: document.getElementById("sim-switcher")
};

let lastOverlayTrigger: HTMLElement | null = null;

const setOverlay = (mode?: string, trigger?: HTMLElement | null) => {
  if (!desktopStage) return;
  const next = mode || "none";
  desktopStage.dataset.overlay = next;

  const activeEl = document.activeElement instanceof HTMLElement ? document.activeElement : null;

  Object.entries(overlayPanels).forEach(([key, el]) => {
    if (!el) return;
    const hidden = key !== next;
    if (hidden && activeEl && el.contains(activeEl)) {
      const fallback =
        (lastOverlayTrigger && document.contains(lastOverlayTrigger) ? lastOverlayTrigger : null) ||
        document.querySelector<HTMLElement>(`.shortcut-choice[data-overlay-select="${next}"]`) ||
        document.querySelector<HTMLElement>(`[data-overlay-trigger="${key}"]`);
      if (fallback && !fallback.closest("[inert]")) {
        fallback.focus();
      } else {
        activeEl.blur();
      }
    }
    el.inert = hidden;
    el.setAttribute("aria-hidden", String(hidden));
  });

  if (next === "none") {
    lastOverlayTrigger = null;
  } else if (trigger) {
    lastOverlayTrigger = trigger;
  }

  document.querySelectorAll<HTMLElement>("[data-overlay-trigger]").forEach((btn) => {
    btn.setAttribute("aria-pressed", String(btn.dataset.overlayTrigger === next));
  });

  shortcutChoices.forEach((choice) => {
    const active = choice.dataset.overlaySelect === next;
    choice.classList.toggle("is-active", active);
    choice.setAttribute("aria-pressed", String(active));
  });

  if (focusedAppLabel) {
    if (next === "quake") {
      focusedAppLabel.textContent = "Ghostty";
    } else {
      const focusedWin = document.querySelector<HTMLElement>(".sim-window.is-focused");
      focusedAppLabel.textContent = focusedWin?.dataset.winName || "Aresta Settings";
    }
  }
};

document.querySelectorAll<HTMLElement>("[data-overlay-trigger]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const target = btn.dataset.overlayTrigger || "none";
    const current = desktopStage ? desktopStage.dataset.overlay : "none";
    setOverlay(current === target ? "none" : target, btn);
  });
});

document.querySelectorAll<HTMLElement>("[data-overlay-close]").forEach((btn) => {
  btn.addEventListener("click", () => setOverlay("none"));
});

shortcutChoices.forEach((choice) => {
  choice.addEventListener("click", () => setOverlay(choice.dataset.overlaySelect, choice));
});

const focusStateEl = document.getElementById("sim-focus-state");
document.querySelectorAll<HTMLButtonElement>("[data-cc-toggle]").forEach((pill) => {
  pill.addEventListener("click", () => {
    const isOn = pill.classList.toggle("is-on");
    pill.setAttribute("aria-pressed", String(isOn));
    if (pill.hasAttribute("data-cc-focus") && focusStateEl) {
      focusStateEl.textContent = isOn ? payload.focusOn : payload.focusOff;
    }
  });
});

document.querySelectorAll<HTMLInputElement>("[data-stage-toggle]").forEach((input) => {
  input.addEventListener("change", () => {
    if (!desktopStage) return;
    const target = input.dataset.stageToggle;
    if (target === "bar") {
      desktopStage.dataset.showBar = String(input.checked);
      if (!input.checked && desktopStage.dataset.overlay === "quake") setOverlay("none");
    } else if (target === "dock") {
      desktopStage.dataset.showDock = String(input.checked);
    } else if (target === "titlebars") {
      desktopStage.dataset.showTitlebars = String(input.checked);
    } else if (target === "dark") {
      applyTheme(input.checked ? "dark" : "light");
    }
  });
});

const simWindows = document.querySelectorAll<HTMLElement>(".sim-window");
simWindows.forEach((win) => {
  win.addEventListener("mousedown", () => {
    simWindows.forEach((w) => w.classList.toggle("is-focused", w === win));
    if (focusedAppLabel && win.dataset.winName) {
      focusedAppLabel.textContent = win.dataset.winName;
    }
  });
});

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") setOverlay("none");
});

const moduleTabs = Array.from(document.querySelectorAll<HTMLButtonElement>(".module-tab"));
const moduleCard = document.getElementById("module-card");
const moduleHeading = document.getElementById("module-heading");
const moduleBody = document.getElementById("module-body");
const modulePoints = document.getElementById("module-points");
const moduleImage = document.getElementById("module-image") as HTMLImageElement | null;

const selectModule = (key: string | undefined, tabEl: HTMLButtonElement) => {
  if (!key) return;
  const data = payload.modules[key];
  if (!data) return;

  moduleTabs.forEach((t) => {
    const active = t === tabEl;
    t.classList.toggle("is-active", active);
    t.setAttribute("aria-selected", String(active));
    t.tabIndex = active ? 0 : -1;
  });

  if (moduleCard) moduleCard.setAttribute("aria-labelledby", tabEl.id);
  if (moduleHeading) moduleHeading.textContent = data.heading;
  if (moduleBody) moduleBody.textContent = data.body;
  if (modulePoints) {
    modulePoints.innerHTML = "";
    data.points.forEach((pt) => {
      const li = document.createElement("li");
      li.textContent = pt;
      modulePoints.appendChild(li);
    });
  }
  if (moduleImage) {
    moduleImage.src = data.img;
    moduleImage.alt = data.alt;
  }
};

moduleTabs.forEach((tab, idx) => {
  tab.addEventListener("click", () => selectModule(tab.dataset.module, tab));
  tab.addEventListener("keydown", (event) => {
    let next: number | null = null;
    if (event.key === "ArrowRight" || event.key === "ArrowDown") next = (idx + 1) % moduleTabs.length;
    else if (event.key === "ArrowLeft" || event.key === "ArrowUp") next = (idx - 1 + moduleTabs.length) % moduleTabs.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = moduleTabs.length - 1;
    if (next !== null) {
      event.preventDefault();
      moduleTabs[next].focus();
      selectModule(moduleTabs[next].dataset.module, moduleTabs[next]);
    }
  });
});

const tourChapters = Array.from(document.querySelectorAll<HTMLButtonElement>(".tour-chapter"));
const tourStage = document.getElementById("tour-stage");
const tourMediaBox = document.getElementById("tour-media-box");
const tourImage = document.getElementById("tour-image") as HTMLImageElement | null;
const shaderBar = document.getElementById("shader-bar");

const shaderCanvas = document.getElementById("shader-canvas") as HTMLCanvasElement | null;
const shaderOpts = document.querySelectorAll<HTMLButtonElement>(".shader-opt");
const shaderPlay = document.getElementById("shader-play");
let currentShaderStyle: TransitionStyle = "crossfade";

const shaderPreview = shaderCanvas
  ? initShaderPreview(
      shaderCanvas,
      "/media/wallpapers/light/1-aurora.webp",
      "/media/wallpapers/dark/1-aurora.webp"
    )
  : null;

const selectTour = (key: string | undefined, el: HTMLButtonElement) => {
  if (!key) return;
  const item = payload.tour[key];
  if (!item) return;

  tourChapters.forEach((c) => {
    const active = c === el;
    c.classList.toggle("is-active", active);
    c.setAttribute("aria-selected", String(active));
    c.tabIndex = active ? 0 : -1;
  });

  if (tourStage) tourStage.setAttribute("aria-labelledby", el.id);

  if (item.interactive) {
    if (tourMediaBox) tourMediaBox.hidden = true;
    if (shaderBar) shaderBar.hidden = false;
    window.requestAnimationFrame(() => shaderPreview?.play(currentShaderStyle));
  } else {
    if (shaderBar) shaderBar.hidden = true;
    if (tourMediaBox) tourMediaBox.hidden = false;
    if (tourImage && item.img) {
      tourImage.src = item.img;
      tourImage.alt = item.alt || "";
    }
  }
};

tourChapters.forEach((chapter, idx) => {
  chapter.addEventListener("click", () => selectTour(chapter.dataset.tour, chapter));
  chapter.addEventListener("keydown", (event) => {
    let next: number | null = null;
    if (event.key === "ArrowDown" || event.key === "ArrowRight") next = (idx + 1) % tourChapters.length;
    else if (event.key === "ArrowUp" || event.key === "ArrowLeft") next = (idx - 1 + tourChapters.length) % tourChapters.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tourChapters.length - 1;
    if (next !== null) {
      event.preventDefault();
      tourChapters[next].focus();
      selectTour(tourChapters[next].dataset.tour, tourChapters[next]);
    }
  });
});

shaderOpts.forEach((opt) => {
  opt.addEventListener("click", () => {
    const style = (opt.dataset.shader || "crossfade") as TransitionStyle;
    currentShaderStyle = style;
    shaderOpts.forEach((o) => {
      const active = o === opt;
      o.classList.toggle("is-active", active);
      o.setAttribute("aria-pressed", String(active));
    });
    shaderPreview?.play(style);
  });
});

if (shaderPlay) {
  shaderPlay.addEventListener("click", () => shaderPreview?.play(currentShaderStyle));
}

const curtainStage = document.getElementById("curtain-stage");
const curtainRange = document.getElementById("curtain-range") as HTMLInputElement | null;
const curtainBgLight = document.getElementById("curtain-bg-light") as HTMLImageElement | null;
const curtainBgDark = document.getElementById("curtain-bg-dark") as HTMLImageElement | null;
const wallpaperSwatches = document.querySelectorAll<HTMLButtonElement>(".wallpaper-swatch");

if (curtainRange && curtainStage) {
  const updateSplit = () => curtainStage.style.setProperty("--split", curtainRange.value + "%");
  curtainRange.addEventListener("input", updateSplit);
  updateSplit();
}

wallpaperSwatches.forEach((swatch) => {
  swatch.addEventListener("click", () => {
    const file = swatch.dataset.wallpaper;
    if (!file) return;
    wallpaperSwatches.forEach((s) => {
      const selected = s === swatch;
      s.classList.toggle("is-selected", selected);
      s.setAttribute("aria-pressed", String(selected));
    });
    if (curtainBgLight) curtainBgLight.src = `/media/wallpapers/light/${file}`;
    if (curtainBgDark) curtainBgDark.src = `/media/wallpapers/dark/${file}`;
  });
});

const galleryTrack = document.getElementById("gallery-track");
const gallerySlides = galleryTrack ? Array.from(galleryTrack.querySelectorAll<HTMLElement>(".gallery-slide")) : [];
const galleryDots = Array.from(document.querySelectorAll<HTMLButtonElement>(".gallery-dot"));
const prevBtn = document.getElementById("gallery-prev");
const nextBtn = document.getElementById("gallery-next");
let activeSlide = 0;

const setActiveDot = (index: number) => {
  activeSlide = Math.max(0, Math.min(index, gallerySlides.length - 1));
  galleryDots.forEach((dot, i) => {
    const active = i === activeSlide;
    dot.classList.toggle("is-active", active);
    dot.setAttribute("aria-pressed", String(active));
  });
};

const scrollToSlide = (index: number) => {
  const clamped = Math.max(0, Math.min(index, gallerySlides.length - 1));
  const slide = gallerySlides[clamped];
  if (slide) {
    slide.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    setActiveDot(clamped);
  }
};

galleryDots.forEach((dot) => {
  dot.addEventListener("click", () => scrollToSlide(Number(dot.dataset.slideIndex)));
});

if (prevBtn) prevBtn.addEventListener("click", () => scrollToSlide(activeSlide - 1));
if (nextBtn) nextBtn.addEventListener("click", () => scrollToSlide(activeSlide + 1));

if (galleryTrack && gallerySlides.length > 0) {
  let scrollTimer: number | undefined;
  galleryTrack.addEventListener("scroll", () => {
    window.clearTimeout(scrollTimer);
    scrollTimer = window.setTimeout(() => {
      const center = galleryTrack.scrollLeft + galleryTrack.clientWidth / 2;
      let closestIdx = 0;
      let closestDist = Infinity;
      gallerySlides.forEach((slide, i) => {
        const slideCenter = slide.offsetLeft + slide.offsetWidth / 2;
        const dist = Math.abs(slideCenter - center);
        if (dist < closestDist) {
          closestDist = dist;
          closestIdx = i;
        }
      });
      setActiveDot(closestIdx);
    }, 60);
  }, { passive: true });
}

const copyText = async (text: string): Promise<boolean> => {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (_) {}
  }
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try {
    ok = document.execCommand("copy");
  } catch (_) {
    ok = false;
  }
  ta.remove();
  return ok;
};

const copyTimers = new WeakMap<HTMLButtonElement, number>();

document.querySelectorAll<HTMLButtonElement>("[data-copy]").forEach((btn) => {
  const defaultLabel = btn.dataset.defaultLabel || btn.textContent || "Copy";
  btn.addEventListener("click", async () => {
    const ok = await copyText(btn.dataset.copy || "");
    const existing = copyTimers.get(btn);
    if (existing) window.clearTimeout(existing);
    btn.textContent = ok ? payload.copiedLabel : payload.copyFailedLabel;
    const timer = window.setTimeout(() => {
      btn.textContent = defaultLabel;
      copyTimers.delete(btn);
    }, 1800);
    copyTimers.set(btn, timer);
  });
});
