export interface RgbColor {
  r: number;
  g: number;
  b: number;
  a: number;
}

const NAMED_COLORS: Record<string, string> = {
  black: '#000000',
  white: '#ffffff',
  red: '#ff0000',
  green: '#008000',
  lime: '#00ff00',
  blue: '#0000ff',
  yellow: '#ffff00',
  cyan: '#00ffff',
  aqua: '#00ffff',
  magenta: '#ff00ff',
  fuchsia: '#ff00ff',
  silver: '#c0c0c0',
  gray: '#808080',
  grey: '#808080',
  darkgray: '#a9a9a9',
  darkgrey: '#a9a9a9',
  lightgray: '#d3d3d3',
  lightgrey: '#d3d3d3',
  dimgray: '#696969',
  dimgrey: '#696969',
  gainsboro: '#dcdcdc',
  whitesmoke: '#f5f5f5',
  maroon: '#800000',
  olive: '#808000',
  purple: '#800080',
  teal: '#008080',
  navy: '#000080',
  orange: '#ffa500',
  darkorange: '#ff8c00',
  gold: '#ffd700',
  pink: '#ffc0cb',
  hotpink: '#ff69b4',
  crimson: '#dc143c',
  coral: '#ff7f50',
  tomato: '#ff6347',
  brown: '#a52a2a',
  indigo: '#4b0082',
  violet: '#ee82ee',
  skyblue: '#87ceeb',
  lightblue: '#add8e6',
  darkblue: '#00008b',
  steelblue: '#4682b4',
  royalblue: '#4169e1',
  dodgerblue: '#1e90ff',
  forestgreen: '#228b22',
  darkgreen: '#006400',
  lightgreen: '#90ee90',
  beige: '#f5f5dc',
  ivory: '#fffff0',
  khaki: '#f0e68c',
  lavender: '#e6e6fa',
  plum: '#dda0dd',
  salmon: '#fa8072',
  tan: '#d2b48c',
  turquoise: '#40e0d0',
  wheat: '#f5deb3',
  transparent: '#00000000',
};

/**
 * Parses CSS color strings (#hex, rgb(), rgba(), or named colors) into RGBA.
 */
export function parseCssColor(raw: string): RgbColor | null {
  const value = raw.trim().toLowerCase().replace(/!important$/i, '').trim();
  if (!value || value === 'inherit' || value === 'initial' || value === 'unset') {
    return null;
  }

  const mapped = NAMED_COLORS[value];
  const normalized = mapped ?? value;

  if (normalized.startsWith('#')) {
    const hex = normalized.slice(1);
    if (hex.length === 3 || hex.length === 4) {
      const r = parseInt(hex[0]! + hex[0]!, 16);
      const g = parseInt(hex[1]! + hex[1]!, 16);
      const b = parseInt(hex[2]! + hex[2]!, 16);
      const a = hex.length === 4 ? parseInt(hex[3]! + hex[3]!, 16) / 255 : 1;
      if ([r, g, b, a].some(Number.isNaN)) return null;
      return { r, g, b, a };
    }
    if (hex.length === 6 || hex.length === 8) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      const a = hex.length === 8 ? parseInt(hex.slice(6, 8), 16) / 255 : 1;
      if ([r, g, b, a].some(Number.isNaN)) return null;
      return { r, g, b, a };
    }
    return null;
  }

  const rgbMatch = normalized.match(
    /^rgba?\(\s*([0-9.]+)\s*[,\s]\s*([0-9.]+)\s*[,\s]\s*([0-9.]+)(?:\s*[,/]\s*([0-9.]+%?))?\s*\)$/,
  );
  if (rgbMatch) {
    const r = Math.min(255, Math.max(0, Math.round(Number(rgbMatch[1]))));
    const g = Math.min(255, Math.max(0, Math.round(Number(rgbMatch[2]))));
    const b = Math.min(255, Math.max(0, Math.round(Number(rgbMatch[3]))));
    let a = 1;
    if (rgbMatch[4] !== undefined) {
      a = rgbMatch[4].endsWith('%')
        ? Number(rgbMatch[4].slice(0, -1)) / 100
        : Number(rgbMatch[4]);
      a = Math.min(1, Math.max(0, a));
    }
    if ([r, g, b, a].some(Number.isNaN)) return null;
    return { r, g, b, a };
  }

  return null;
}

/**
 * Alpha-blends a foreground color over an opaque background color.
 */
export function blendOver(fg: RgbColor, bg: RgbColor): RgbColor {
  if (fg.a >= 1) {
    return { r: fg.r, g: fg.g, b: fg.b, a: 1 };
  }
  const alpha = fg.a;
  return {
    r: Math.round(fg.r * alpha + bg.r * (1 - alpha)),
    g: Math.round(fg.g * alpha + bg.g * (1 - alpha)),
    b: Math.round(fg.b * alpha + bg.b * (1 - alpha)),
    a: 1,
  };
}

/**
 * Computes WCAG 2.1 relative luminance for an sRGB color.
 * Formula: https://www.w3.org/TR/WCAG21/#dfn-relative-luminance
 */
export function getRelativeLuminance(color: RgbColor): number {
  const linearize = (channel: number): number => {
    const sRgb = channel / 255;
    return sRgb <= 0.04045 ? sRgb / 12.92 : Math.pow((sRgb + 0.055) / 1.055, 2.4);
  };

  const r = linearize(color.r);
  const g = linearize(color.g);
  const b = linearize(color.b);

  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/**
 * Computes WCAG 2.1 contrast ratio between foreground and background colors.
 * Returns a value in [1, 21].
 */
export function getContrastRatio(foreground: RgbColor, background: RgbColor): number {
  const opaqueBg = background.a < 1 ? blendOver(background, { r: 255, g: 255, b: 255, a: 1 }) : background;
  const effectiveFg = foreground.a < 1 ? blendOver(foreground, opaqueBg) : foreground;

  const l1 = getRelativeLuminance(effectiveFg);
  const l2 = getRelativeLuminance(opaqueBg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);

  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

/**
 * Parses inline CSS declarations (e.g. "color: #777; background-color: #fff").
 */
export function parseInlineStyle(styleAttr: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!styleAttr) return result;

  for (const part of styleAttr.split(';')) {
    const colonIdx = part.indexOf(':');
    if (colonIdx === -1) continue;
    const prop = part.slice(0, colonIdx).trim().toLowerCase();
    const val = part.slice(colonIdx + 1).trim();
    if (prop && val) {
      result[prop] = val;
    }
  }
  return result;
}

export interface CssRuleBlock {
  selector: string;
  declarations: Record<string, string>;
}

/**
 * Extracts simple CSS rules from <style> blocks (tag, .class, #id selectors).
 */
export function parseStyleBlocks(cssText: string): CssRuleBlock[] {
  const withoutComments = cssText.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules: CssRuleBlock[] = [];
  const blockRegex = /([^{}@]+)\{([^{}]+)\}/g;

  let match: RegExpExecArray | null;
  while ((match = blockRegex.exec(withoutComments)) !== null) {
    const rawSelectors = match[1]?.trim() ?? '';
    const body = match[2]?.trim() ?? '';
    if (!rawSelectors || !body) continue;

    const declarations = parseInlineStyle(body);
    for (const sel of rawSelectors.split(',')) {
      const cleaned = sel.trim();
      if (cleaned) {
        rules.push({ selector: cleaned, declarations });
      }
    }
  }

  return rules;
}

/**
 * Extracts background color from either `background-color` or shorthand `background`.
 */
export function extractBackgroundColor(declarations: Record<string, string>): RgbColor | null {
  if (declarations['background-color']) {
    return parseCssColor(declarations['background-color']);
  }
  if (declarations['background']) {
    const tokens = declarations['background'].split(/\s+/);
    for (const token of tokens) {
      const parsed = parseCssColor(token);
      if (parsed && parsed.a > 0) {
        return parsed;
      }
    }
  }
  return null;
}

/**
 * Determines whether text qualifies as WCAG 2.1 "large text":
 * >= 18pt (24px) regular, OR >= 14pt (18.66px) bold (font-weight >= 700).
 */
export function isLargeText(tagName: string, declarations: Record<string, string>): boolean {
  const tag = tagName.toLowerCase();
  const fontSizeRaw = declarations['font-size']?.toLowerCase().trim();
  const fontWeightRaw = declarations['font-weight']?.toLowerCase().trim();

  let fontSizePx: number | null = null;
  if (fontSizeRaw) {
    if (fontSizeRaw.endsWith('px')) {
      fontSizePx = parseFloat(fontSizeRaw);
    } else if (fontSizeRaw.endsWith('pt')) {
      fontSizePx = parseFloat(fontSizeRaw) * (4 / 3);
    } else if (fontSizeRaw.endsWith('rem') || fontSizeRaw.endsWith('em')) {
      fontSizePx = parseFloat(fontSizeRaw) * 16;
    }
  } else if (tag === 'h1') {
    fontSizePx = 32;
  } else if (tag === 'h2') {
    fontSizePx = 24;
  }

  const isBold =
    fontWeightRaw === 'bold' ||
    fontWeightRaw === 'bolder' ||
    (fontWeightRaw !== undefined && Number(fontWeightRaw) >= 700) ||
    tag === 'h1' ||
    tag === 'h2' ||
    tag === 'h3' ||
    tag === 'strong' ||
    tag === 'b';

  if (fontSizePx !== null && !Number.isNaN(fontSizePx)) {
    if (fontSizePx >= 24) return true;
    if (fontSizePx >= 18.66 && isBold) return true;
  }

  return false;
}

export function formatRgbHex(color: RgbColor): string {
  const toHex = (n: number) => n.toString(16).padStart(2, '0');
  return `#${toHex(color.r)}${toHex(color.g)}${toHex(color.b)}`;
}
