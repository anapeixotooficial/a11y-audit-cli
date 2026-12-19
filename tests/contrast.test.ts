import { describe, expect, it } from 'vitest';
import {
  blendOver,
  extractBackgroundColor,
  formatRgbHex,
  getContrastRatio,
  getRelativeLuminance,
  isLargeText,
  parseCssColor,
  parseInlineStyle,
  parseStyleBlocks,
} from '../src/utils/contrast.js';

describe('WCAG 2.1 Color & Contrast Utilities', () => {
  it('parses 3-digit, 6-digit, 8-digit hex, rgb, rgba and named colors', () => {
    expect(parseCssColor('#fff')).toEqual({ r: 255, g: 255, b: 255, a: 1 });
    expect(parseCssColor('#0f172a')).toEqual({ r: 15, g: 23, b: 42, a: 1 });
    expect(parseCssColor('rgb(255, 0, 128)')).toEqual({ r: 255, g: 0, b: 128, a: 1 });
    expect(parseCssColor('rgba(0, 0, 0, 0.5)')).toEqual({ r: 0, g: 0, b: 0, a: 0.5 });
    expect(parseCssColor('navy')).toEqual({ r: 0, g: 0, b: 128, a: 1 });
    expect(parseCssColor('inherit')).toBeNull();
    expect(parseCssColor('not-a-color')).toBeNull();
  });

  it('computes exact WCAG 2.1 relative luminance for black and white', () => {
    expect(getRelativeLuminance({ r: 0, g: 0, b: 0, a: 1 })).toBeCloseTo(0, 5);
    expect(getRelativeLuminance({ r: 255, g: 255, b: 255, a: 1 })).toBeCloseTo(1, 5);
  });

  it('computes accurate WCAG 2.1 contrast ratios', () => {
    const black = { r: 0, g: 0, b: 0, a: 1 };
    const white = { r: 255, g: 255, b: 255, a: 1 };
    expect(getContrastRatio(black, white)).toBe(21);
    expect(getContrastRatio(white, white)).toBe(1);

    // #767676 on #ffffff is the classic WCAG AA boundary (~4.54:1)
    const aaGray = parseCssColor('#767676')!;
    expect(getContrastRatio(aaGray, white)).toBeGreaterThanOrEqual(4.5);

    // #a8a8a8 on #ffffff fails WCAG AA (~2.39:1)
    const lowGray = parseCssColor('#a8a8a8')!;
    expect(getContrastRatio(lowGray, white)).toBeLessThan(3.0);
  });

  it('alpha-blends semi-transparent foreground colors over background', () => {
    const blended = blendOver({ r: 0, g: 0, b: 0, a: 0.5 }, { r: 255, g: 255, b: 255, a: 1 });
    expect(blended).toEqual({ r: 128, g: 128, b: 128, a: 1 });
    expect(formatRgbHex(blended)).toBe('#808080');
  });

  it('parses inline styles, style blocks and background shorthand', () => {
    const inline = parseInlineStyle('color: #333; background: #fff no-repeat; font-size: 16px');
    expect(inline['color']).toBe('#333');
    expect(extractBackgroundColor(inline)).toEqual({ r: 255, g: 255, b: 255, a: 1 });

    const blocks = parseStyleBlocks('/* comment */ .alert, p { color: #111; background-color: #eee; }');
    expect(blocks).toHaveLength(2);
    expect(blocks[0]?.selector).toBe('.alert');
    expect(blocks[1]?.selector).toBe('p');
  });

  it('identifies WCAG large text correctly', () => {
    expect(isLargeText('p', { 'font-size': '24px' })).toBe(true);
    expect(isLargeText('p', { 'font-size': '19px', 'font-weight': 'bold' })).toBe(true);
    expect(isLargeText('p', { 'font-size': '16px', 'font-weight': '400' })).toBe(false);
    expect(isLargeText('h1', {})).toBe(true);
  });
});
