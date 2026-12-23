export const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

export interface QuakePanel {
  w: number;
  h: number;
  x: number;
  minWidth: number;
  minHeight: number;
  left: number;
  right: number;
  bottom: number;
}

export interface QuakeFrame {
  x: number;
  y: number;
  width: number;
  height: number;
  shift: number;
  opacity: number;
  growth: number;
  barFill: number;
  content: number;
  hollow: number;
}

export function quakePanel(width: number, height: number, position: string, size: number, tall: number, center: number): QuakePanel {
  const minWidth = Math.min(79, Math.max(34, Math.ceil(25600 / width)));
  const minHeight = Math.min(94, Math.max(26, Math.ceil(11000 / height)));
  const automatic = Math.min(Math.max(75, minWidth), (height * 100) / width);
  const w = clamp(size || automatic, minWidth, 96);
  const h = clamp(tall, minHeight, 94);
  const limit = 2 + w / 2;
  const x = position === "free" ? clamp(center, limit, 100 - limit) : position === "left" ? limit : position === "right" ? 100 - limit : 50;
  return {
    w,
    h,
    x,
    minWidth,
    minHeight,
    left: Math.round((width * (x - w / 2)) / 100),
    right: Math.round((width * (100 - x - w / 2)) / 100),
    bottom: Math.ceil((height * (100 - h)) / 100),
  };
}

export function quakeRamp(value: number, start: number, end: number) {
  const t = clamp((value - start) / (end - start), 0, 1);
  return t * t * (3 - 2 * t);
}

export function quakeFrame(progress: number, center: number, width: number, height: number, startWidth: number, startHeight: number) {
  const spread = quakeRamp(progress, 0, 0.63);
  const growth = quakeRamp(progress, 0.24, 1);
  const barFill = quakeRamp(progress, 0, 0.24);
  const lip = startHeight * barFill;
  const w = startWidth + (width - startWidth) * spread;
  return { x: center - w / 2, width: w, height: lip + (height - lip) * growth, growth, barFill };
}

export function quakeMotion(style: string, progress: number, center: number, width: number, height: number, startWidth: number, startHeight: number): QuakeFrame {
  if (!["slide", "fade", "curtain", "none"].includes(style)) {
    const f = quakeFrame(progress, center, width, height, startWidth, startHeight);
    return { ...f, y: 0, shift: 0, opacity: 1, content: quakeRamp(f.growth, 0.34, 0.91), hollow: quakeRamp(f.growth, 0.91, 1) };
  }
  const eased = style === "none" ? (progress > 0 ? 1 : 0) : style === "fade" ? 1 - (1 - progress) ** 2 : 1 - (1 - progress) ** 3;
  const shift = style === "slide" ? (eased - 1) * height : 0;
  return {
    x: center - width / 2,
    y: 0,
    width,
    shift,
    height: style === "curtain" ? height * eased : Math.max(0, height + shift),
    opacity: style === "fade" || style === "none" ? eased : 1,
    growth: 1,
    barFill: progress > 0 ? 1 : 0,
    content: 1,
    hollow: 1,
  };
}

export const quakeRadius = (radius: number, growth: number, start: number) => start + (radius - start) * growth;

export function quakeOutline(width: number, height: number, radius: number, shoulders: boolean) {
  const a = Math.min(radius * 0.82, height * 0.45);
  const b = Math.min(radius, height - a, width / 2);
  let path = `M${-a} 0 Q0 0 0 ${a}`;
  if (shoulders) path += ` V0 Z M${width} 0 V${a}`;
  else path += ` V${height - b} q0 ${b} ${b} ${b} h${width - 2 * b} q${b} 0 ${b} ${-b} V${a}`;
  return `${path} Q${width} 0 ${width + a} 0 Z`;
}
