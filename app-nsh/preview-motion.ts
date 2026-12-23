import { reduceMotion, signal } from "nsh";
import { clamp } from "./quake";
import type { Settings } from "./data";

const STEP = 16;
const FRAME_WAIT = 250;
const outCubic = (t: number) => 1 - (1 - t) ** 3;
const linear = (t: number) => t;

function createTween() {
  let timer: ReturnType<typeof setInterval> | undefined;
  let frame: number | undefined;
  const stop = () => {
    if (timer !== undefined) clearInterval(timer);
    cancelAnimationFrame(frame);
    timer = undefined;
  };
  const start = (from: number, to: number, duration: number, ease: (t: number) => number, update: (value: number) => void, done?: () => void) => {
    stop();
    const asked = Date.now();
    let began: number | undefined;
    frame = requestAnimationFrame(() => (frame = requestAnimationFrame(() => (began = Date.now()))));
    timer = setInterval(() => {
      if (began === undefined && Date.now() - asked < FRAME_WAIT) return;
      began ??= Date.now();
      const t = Math.min(1, (Date.now() - began) / duration);
      update(from + (to - from) * ease(t));
      if (t < 1) return;
      stop();
      done?.();
    }, STEP);
  };
  return { start, stop };
}

export function createPreviewMotion(settings: () => Settings, still: () => boolean = () => false) {
  const reduced = () => reduceMotion() || still();
  const text = (key: string) => String(settings()[key] ?? "");
  const flag = (key: string) => settings()[key] === true;

  const dark = signal(false);
  const fromDark = signal(false);
  const playing = signal(false);
  const playingStyle = signal("crossfade");
  const cover = signal(0);
  const fade = createTween();

  function stopTransition() {
    fade.stop();
    cover.set(0);
    fromDark.set(dark());
    playing.set(false);
  }

  function playTransition() {
    if (!flag("transitions_enabled")) return;
    fade.stop();
    const style = text("transitions_style");
    playingStyle.set(style);
    fromDark.set(dark());
    dark.set(!dark());
    if (reduced()) return stopTransition();
    cover.set(1);
    playing.set(true);
    fade.start(1, 0, style === "katana" ? 600 : 840, style === "katana" ? linear : outCubic, cover.set, stopTransition);
  }

  const progress = signal(1);
  const displayStyle = signal("dynamic");
  const phase = signal<"idle" | "closing" | "paused" | "opening">("idle");
  const drag = signal<number | null>(null);
  const keepGripFocus = { current: false };
  const motion = createTween();
  let beat: ReturnType<typeof setTimeout> | undefined;
  let replay: ReturnType<typeof setTimeout> | undefined;

  const quakeActive = () => flag("plugin_bar") && flag("quake_expand");
  const quakeStill = () => !quakeActive() || text("quake_style") === "none" || reduced();
  const quakeDuration = () => clamp(Number(settings().quake_duration) || 180, 160, 600);

  function stopQuake() {
    clearTimeout(beat);
    clearTimeout(replay);
    motion.stop();
  }

  function settleQuake() {
    stopQuake();
    phase.set("idle");
    displayStyle.set(text("quake_style"));
    progress.set(1);
  }

  function openQuake() {
    clearTimeout(beat);
    motion.stop();
    if (quakeStill()) return settleQuake();
    displayStyle.set(text("quake_style"));
    phase.set("opening");
    motion.start(progress(), 1, Math.max(1, Math.round(quakeDuration() * (1 - progress()))), linear, progress.set, () => {
      phase.set("idle");
      if (displayStyle() !== text("quake_style")) replayQuake();
    });
  }

  function replayQuake() {
    clearTimeout(replay);
    if (quakeStill()) return settleQuake();
    if (progress() <= 0) return openQuake();
    if (phase() === "closing") return;
    clearTimeout(beat);
    motion.stop();
    if (displayStyle() === "none" && progress() >= 1) displayStyle.set(text("quake_style"));
    phase.set("closing");
    motion.start(progress(), 0, Math.max(1, Math.round(quakeDuration() * progress())), linear, progress.set, () => {
      if (quakeStill()) return settleQuake();
      displayStyle.set(text("quake_style"));
      phase.set("paused");
      beat = setTimeout(openQuake, 90);
    });
  }

  function quakeStyleChanged() {
    clearTimeout(replay);
    if (quakeStill()) settleQuake();
    else if (phase() !== "opening" || displayStyle() !== text("quake_style")) replayQuake();
  }

  function quakeDurationChanged() {
    if (quakeStill()) return settleQuake();
    clearTimeout(replay);
    replay = setTimeout(replayQuake, 180);
  }

  function quakeActiveChanged() {
    if (!quakeActive()) return settleQuake();
    displayStyle.set(text("quake_style"));
    replayQuake();
  }

  const dockHidden = signal(0);
  const slide = createTween();

  function moveDock(hidden: boolean, animate: boolean) {
    const target = hidden ? 1 : 0;
    slide.stop();
    if (!animate || reduced()) dockHidden.set(target);
    else slide.start(dockHidden(), target, 180, outCubic, dockHidden.set);
  }

  return {
    dark,
    fromDark,
    playing,
    playingStyle,
    cover,
    playTransition,
    stopTransition,
    progress,
    displayStyle,
    drag,
    keepGripFocus,
    settleQuake,
    quakeStyleChanged,
    quakeDurationChanged,
    quakeActiveChanged,
    dockHidden,
    moveDock,
  };
}

export type PreviewMotion = ReturnType<typeof createPreviewMotion>;
