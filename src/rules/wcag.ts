import { parse, HTMLElement, NodeType } from 'node-html-parser';
import {
  ALL_WCAG_RULE_IDS,
  FileAuditResult,
  Violation,
} from '../types.js';
import {
  CssRuleBlock,
  RgbColor,
  extractBackgroundColor,
  formatRgbHex,
  getContrastRatio,
  isLargeText,
  parseCssColor,
  parseInlineStyle,
  parseStyleBlocks,
} from '../utils/contrast.js';

const DEFAULT_FG: RgbColor = { r: 0, g: 0, b: 0, a: 1 };
const DEFAULT_BG: RgbColor = { r: 255, g: 255, b: 255, a: 1 };

const IGNORED_INPUT_TYPES = new Set([
  'hidden',
  'submit',
  'button',
  'reset',
  'image',
]);

const SKIP_CONTRAST_TAGS = new Set([
  'script',
  'style',
  'head',
  'meta',
  'link',
  'title',
  'noscript',
  'template',
  'svg',
  'br',
  'hr',
  'img',
]);

function getLineNumber(html: string, index: number | undefined): number {
  if (index === undefined || index < 0) return 1;
  let line = 1;
  const limit = Math.min(index, html.length);
  for (let i = 0; i < limit; i++) {
    if (html.charCodeAt(i) === 10) {
      line++;
    }
  }
  return line;
}

function getElementLine(html: string, el: HTMLElement): number {
  const range = el.range;
  if (range && Array.isArray(range) && typeof range[0] === 'number') {
    return getLineNumber(html, range[0]);
  }
  return 1;
}

function getSnippet(el: HTMLElement, maxLength = 140): string {
  const raw = el.outerHTML.replace(/\s+/g, ' ').trim();
  if (raw.length <= maxLength) return raw;
  return `${raw.slice(0, maxLength - 3)}...`;
}

function getSelectorHint(el: HTMLElement): string {
  const tag = (el.rawTagName || el.tagName || 'element').toLowerCase();
  const id = el.getAttribute('id');
  const className = el.getAttribute('class')?.trim().split(/\s+/)[0];
  if (id) return `${tag}#${id}`;
  if (className) return `${tag}.${className}`;
  return tag;
}

function selectorMatchesElement(selector: string, el: HTMLElement): boolean {
  const trimmed = selector.trim();
  if (!trimmed || trimmed.includes(' ') || trimmed.includes('>') || trimmed.includes(':')) {
    return false;
  }

  const tag = (el.rawTagName || el.tagName || '').toLowerCase();
  const id = el.getAttribute('id')?.trim();
  const classes = (el.getAttribute('class') ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (trimmed.startsWith('#')) {
    return id === trimmed.slice(1);
  }
  if (trimmed.startsWith('.')) {
    return classes.includes(trimmed.slice(1));
  }
  if (trimmed.includes('.')) {
    const [selTag, selClass] = trimmed.split('.');
    return tag === selTag?.toLowerCase() && Boolean(selClass && classes.includes(selClass));
  }
  if (trimmed.includes('#')) {
    const [selTag, selId] = trimmed.split('#');
    return tag === selTag?.toLowerCase() && id === selId;
  }
  return tag === trimmed.toLowerCase();
}

function getComputedDeclarations(
  el: HTMLElement,
  styleRules: CssRuleBlock[],
): Record<string, string> {
  const merged: Record<string, string> = {};
  for (const rule of styleRules) {
    if (selectorMatchesElement(rule.selector, el)) {
      Object.assign(merged, rule.declarations);
    }
  }
  Object.assign(merged, parseInlineStyle(el.getAttribute('style')));
  return merged;
}

function hasDirectText(el: HTMLElement): boolean {
  return el.childNodes.some(
    (node) => node.nodeType === NodeType.TEXT_NODE && node.rawText.trim().length > 0,
  );
}

function hasAccessibleName(el: HTMLElement): boolean {
  const text = el.text.trim();
  if (text.length > 0) return true;

  const ariaLabel = el.getAttribute('aria-label')?.trim();
  if (ariaLabel && ariaLabel.length > 0) return true;

  const ariaLabelledBy = el.getAttribute('aria-labelledby')?.trim();
  if (ariaLabelledBy && ariaLabelledBy.length > 0) return true;

  const title = el.getAttribute('title')?.trim();
  if (title && title.length > 0) return true;

  const images = el.querySelectorAll('img');
  for (const img of images) {
    const alt = img.getAttribute('alt')?.trim();
    if (alt && alt.length > 0) return true;
  }

  return false;
}

/**
 * Deterministic WCAG 2.1 AA auditor for HTML content.
 */
export function auditHtml(html: string, filePath = '<inline>'): FileAuditResult {
  const root = parse(html, {
    comment: false,
    blockTextElements: {
      script: true,
      noscript: true,
      style: true,
      pre: true,
    },
  });

  const violations: Violation[] = [];

  // 1. WCAG-1.1.1 — Non-text Content (Images without alt)
  const images = root.querySelectorAll('img');
  for (const img of images) {
    const role = img.getAttribute('role')?.trim().toLowerCase();
    const ariaHidden = img.getAttribute('aria-hidden')?.trim().toLowerCase();
    const isDecorative = role === 'presentation' || role === 'none' || ariaHidden === 'true';

    const altAttr = img.getAttribute('alt');
    const missingOrEmptyAlt = altAttr === undefined || altAttr.trim().length === 0;

    if (missingOrEmptyAlt && !isDecorative) {
      violations.push({
        ruleId: 'WCAG-1.1.1',
        criterion: '1.1.1 Conteúdo Não Textual (Nível A)',
        severity: 'critical',
        message:
          altAttr === undefined
            ? 'Elemento <img> sem atributo "alt" obrigatório.'
            : 'Elemento <img> com atributo "alt" vazio sem indicação de imagem decorativa.',
        remediation:
          'Como corrigir: Adicione um atributo alt descritivo que transmita a finalidade da imagem (ex.: <img src="grafico.png" alt="Gráfico de matrículas de 2026">). Se a imagem for puramente decorativa, utilize alt="" em conjunto com role="presentation".',
        line: getElementLine(html, img),
        snippet: getSnippet(img),
        selector: getSelectorHint(img),
        wcagUrl: 'https://www.w3.org/WAI/WCAG21/Understanding/non-text-content.html',
      });
    }
  }

  // 2. WCAG-1.3.1 — Info & Relationships (Form inputs without label)
  const labels = root.querySelectorAll('label');
  const labelForIds = new Set<string>();
  for (const label of labels) {
    const forId = label.getAttribute('for')?.trim();
    if (forId && label.text.trim().length > 0) {
      labelForIds.add(forId);
    }
  }

  const formControls = root.querySelectorAll('input, select, textarea');
  for (const control of formControls) {
    const tag = (control.rawTagName || control.tagName || '').toLowerCase();
    if (tag === 'input') {
      const inputType = (control.getAttribute('type') ?? 'text').trim().toLowerCase();
      if (IGNORED_INPUT_TYPES.has(inputType)) continue;
    }

    const id = control.getAttribute('id')?.trim();
    const ariaLabel = control.getAttribute('aria-label')?.trim();
    const ariaLabelledBy = control.getAttribute('aria-labelledby')?.trim();
    const title = control.getAttribute('title')?.trim();

    const wrappedInLabel = (() => {
      let current = control.parentNode;
      while (current && current instanceof HTMLElement) {
        if ((current.rawTagName || current.tagName || '').toLowerCase() === 'label') {
          return current.text.trim().length > 0;
        }
        current = current.parentNode;
      }
      return false;
    })();

    const hasAssociatedLabel =
      (id !== undefined && labelForIds.has(id)) ||
      wrappedInLabel ||
      Boolean(ariaLabel) ||
      Boolean(ariaLabelledBy) ||
      Boolean(title);

    if (!hasAssociatedLabel) {
      violations.push({
        ruleId: 'WCAG-1.3.1',
        criterion: '1.3.1 Informações e Relações (Nível A)',
        severity: 'serious',
        message: `Campo de formulário <${tag}> sem rótulo acessível (<label for="..."> ou aria-label).`,
        remediation:
          'Como corrigir: Associe um elemento <label for="id-do-campo"> ao campo usando o mesmo atributo id (ex.: <label for="email">E-mail</label><input id="email" type="email">). Caso o rótulo visual não seja desejado, informe aria-label="Descrição do campo".',
        line: getElementLine(html, control),
        snippet: getSnippet(control),
        selector: getSelectorHint(control),
        wcagUrl: 'https://www.w3.org/WAI/WCAG21/Understanding/info-and-relationships.html',
      });
    }
  }

  // 3. WCAG-1.4.3 — Contrast Minimum (AA: 4.5:1 normal text, 3.0:1 large text)
  const styleBlocksText = root
    .querySelectorAll('style')
    .map((s) => s.text)
    .join('\n');
  const styleRules = parseStyleBlocks(styleBlocksText);

  const walkContrast = (
    el: HTMLElement,
    inheritedFg: RgbColor,
    inheritedBg: RgbColor,
  ): void => {
    const tag = (el.rawTagName || el.tagName || '').toLowerCase();
    if (SKIP_CONTRAST_TAGS.has(tag)) return;

    const declarations = getComputedDeclarations(el, styleRules);
    const parsedFg = declarations['color'] ? parseCssColor(declarations['color']) : null;
    const parsedBg = extractBackgroundColor(declarations);

    const effectiveFg = parsedFg ?? inheritedFg;
    const effectiveBg = parsedBg && parsedBg.a > 0 ? parsedBg : inheritedBg;

    const hasExplicitColorStyle = Boolean(parsedFg || parsedBg);
    if (hasExplicitColorStyle && hasDirectText(el)) {
      const large = isLargeText(tag, declarations);
      const minRatio = large ? 3.0 : 4.5;
      const ratio = getContrastRatio(effectiveFg, effectiveBg);

      if (ratio < minRatio) {
        const fgHex = formatRgbHex(effectiveFg);
        const bgHex = formatRgbHex(effectiveBg);
        violations.push({
          ruleId: 'WCAG-1.4.3',
          criterion: '1.4.3 Contraste (Mínimo) (Nível AA)',
          severity: 'serious',
          message: `Contraste insuficiente (${ratio}:1) entre texto ${fgHex} e fundo ${bgHex}. Mínimo exigido: ${minRatio}:1 (${large ? 'texto grande' : 'texto normal'}).`,
          remediation: `Como corrigir: Escureça a cor do texto (${fgHex}) ou aumente o contraste com o fundo (${bgHex}) até atingir pelo menos ${minRatio}:1 (ex.: texto #1a1a1a em fundo #ffffff gera contraste 17.4:1).`,
          line: getElementLine(html, el),
          snippet: getSnippet(el),
          selector: getSelectorHint(el),
          wcagUrl: 'https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html',
        });
      }
    }

    for (const child of el.childNodes) {
      if (child instanceof HTMLElement) {
        walkContrast(child, effectiveFg, effectiveBg);
      }
    }
  };

  for (const child of root.childNodes) {
    if (child instanceof HTMLElement) {
      walkContrast(child, DEFAULT_FG, DEFAULT_BG);
    }
  }

  // 4. WCAG-2.4.1 — Bypass Blocks (Missing <main> landmark or skip-link)
  const mainLandmark = root.querySelector('main, [role="main"]');
  const skipLink = root.querySelectorAll('a[href^="#"]').find((anchor) => {
    const href = anchor.getAttribute('href')?.trim() ?? '';
    const text = anchor.text.trim().toLowerCase();
    const cls = (anchor.getAttribute('class') ?? '').toLowerCase();
    return (
      href.length > 1 &&
      (cls.includes('skip') ||
        text.includes('pular') ||
        text.includes('ir para') ||
        text.includes('skip') ||
        text.includes('conteúdo') ||
        text.includes('conteudo') ||
        text.includes('content'))
    );
  });

  if (!mainLandmark && !skipLink) {
    const bodyEl = root.querySelector('body') ?? root.querySelector('html');
    violations.push({
      ruleId: 'WCAG-2.4.1',
      criterion: '2.4.1 Ignorar Blocos (Nível A)',
      severity: 'moderate',
      message:
        'A página não possui marco semântico <main> nem link de atalho ("skip-link") para pular blocos repetitivos.',
      remediation:
        'Como corrigir: Envolva o conteúdo principal em <main id="conteudo-principal">...</main> e adicione um link de salto no início do <body> (ex.: <a href="#conteudo-principal" class="skip-link">Pular para o conteúdo principal</a>).',
      line: bodyEl ? getElementLine(html, bodyEl) : 1,
      snippet: bodyEl ? `<body>...</body>` : '<html>...</html>',
      selector: bodyEl ? getSelectorHint(bodyEl) : 'document',
      wcagUrl: 'https://www.w3.org/WAI/WCAG21/Understanding/bypass-blocks.html',
    });
  }

  // 5. WCAG-2.4.2 — Page Titled (Missing or empty <title>)
  const titleEl = root.querySelector('title');
  if (!titleEl || titleEl.text.trim().length === 0) {
    const headEl = root.querySelector('head');
    violations.push({
      ruleId: 'WCAG-2.4.2',
      criterion: '2.4.2 Página com Título (Nível A)',
      severity: 'serious',
      message: !titleEl
        ? 'Documento HTML sem elemento <title> dentro de <head>.'
        : 'Elemento <title> está vazio ou contém apenas espaços.',
      remediation:
        'Como corrigir: Inclua um elemento <title> descritivo e único dentro de <head> que identifique o assunto da página (ex.: <title>Portal Acadêmico — Matrícula Online</title>).',
      line: titleEl ? getElementLine(html, titleEl) : headEl ? getElementLine(html, headEl) : 1,
      snippet: titleEl ? getSnippet(titleEl) : '<head> (sem <title>)',
      selector: titleEl ? 'title' : 'head',
      wcagUrl: 'https://www.w3.org/WAI/WCAG21/Understanding/page-titled.html',
    });
  }

  // 6. WCAG-2.4.6 — Headings (Skipped heading levels or multiple <h1>)
  const headings = root.querySelectorAll('h1, h2, h3, h4, h5, h6');
  let h1Count = 0;
  let previousLevel: number | null = null;

  for (const heading of headings) {
    const tag = (heading.rawTagName || heading.tagName || '').toLowerCase();
    const level = Number(tag.slice(1));
    if (Number.isNaN(level)) continue;

    if (level === 1) {
      h1Count++;
      if (h1Count > 1) {
        violations.push({
          ruleId: 'WCAG-2.4.6',
          criterion: '2.4.6 Cabeçalhos e Rótulos (Nível AA)',
          severity: 'moderate',
          message: `Múltiplos cabeçalhos <h1> encontrados na página (${h1Count}º <h1>).`,
          remediation:
            'Como corrigir: Utilize apenas um <h1> por página para o título principal e organize as seções internas com <h2>, <h3> e assim sucessivamente, respeitando a hierarquia.',
          line: getElementLine(html, heading),
          snippet: getSnippet(heading),
          selector: getSelectorHint(heading),
          wcagUrl: 'https://www.w3.org/WAI/WCAG21/Understanding/headings-and-labels.html',
        });
      }
    }

    if (previousLevel !== null && level > previousLevel + 1) {
      violations.push({
        ruleId: 'WCAG-2.4.6',
        criterion: '2.4.6 Cabeçalhos e Rótulos (Nível AA)',
        severity: 'moderate',
        message: `Salto de nível na hierarquia de cabeçalhos: de <h${previousLevel}> diretamente para <h${level}>.`,
        remediation: `Como corrigir: Não pule níveis de cabeçalho. Altere <h${level}> para <h${previousLevel + 1}> ou insira um cabeçalho intermediário <h${previousLevel + 1}> antes desta seção para manter a navegação lógica em leitores de tela.`,
        line: getElementLine(html, heading),
        snippet: getSnippet(heading),
        selector: getSelectorHint(heading),
        wcagUrl: 'https://www.w3.org/WAI/WCAG21/Understanding/headings-and-labels.html',
      });
    }

    previousLevel = level;
  }

  // 7. WCAG-3.1.1 — Language of Page (Missing <html lang="...">)
  const htmlEl = root.querySelector('html');
  const langAttr = htmlEl?.getAttribute('lang')?.trim();
  if (!htmlEl || !langAttr) {
    violations.push({
      ruleId: 'WCAG-3.1.1',
      criterion: '3.1.1 Idioma da Página (Nível A)',
      severity: 'serious',
      message:
        'Elemento <html> sem atributo "lang" válido para identificar o idioma principal da página.',
      remediation:
        'Como corrigir: Defina o código BCP 47 do idioma principal no elemento raiz <html> (ex.: <html lang="pt-BR"> para português do Brasil ou <html lang="en"> para inglês), permitindo que leitores de tela utilizem a pronúncia correta.',
      line: htmlEl ? getElementLine(html, htmlEl) : 1,
      snippet: htmlEl ? `<html${htmlEl.rawAttrs ? ' ' + htmlEl.rawAttrs : ''}>` : '(sem elemento <html>)',
      selector: 'html',
      wcagUrl: 'https://www.w3.org/WAI/WCAG21/Understanding/language-of-page.html',
    });
  }

  // 8. WCAG-4.1.2 — Name, Role, Value (Empty <button> or <a> without accessible name)
  const interactiveElements = root.querySelectorAll('button, a');
  for (const el of interactiveElements) {
    const tag = (el.rawTagName || el.tagName || '').toLowerCase();
    const ariaHidden = el.getAttribute('aria-hidden')?.trim().toLowerCase();
    if (ariaHidden === 'true') continue;

    if (!hasAccessibleName(el)) {
      violations.push({
        ruleId: 'WCAG-4.1.2',
        criterion: '4.1.2 Nome, Função, Valor (Nível A)',
        severity: 'critical',
        message: `Elemento interativo <${tag}> sem nome acessível (texto visível, aria-label ou texto alternativo).`,
        remediation:
          tag === 'button'
            ? 'Como corrigir: Insira texto descritivo dentro do <button> (ex.: <button type="button">Salvar</button>) ou, em botões somente com ícone, adicione aria-label="Fechar janela".'
            : 'Como corrigir: Forneça texto visível que explique o destino do link (ex.: <a href="/ajuda">Central de Ajuda</a>) ou adicione aria-label="Abrir central de ajuda" quando o link contiver apenas um ícone.',
        line: getElementLine(html, el),
        snippet: getSnippet(el),
        selector: getSelectorHint(el),
        wcagUrl: 'https://www.w3.org/WAI/WCAG21/Understanding/name-role-value.html',
      });
    }
  }

  const failedRuleIds = new Set(violations.map((v) => v.ruleId));
  const passedRules = ALL_WCAG_RULE_IDS.filter((id) => !failedRuleIds.has(id));

  const summary = {
    total: violations.length,
    critical: violations.filter((v) => v.severity === 'critical').length,
    serious: violations.filter((v) => v.severity === 'serious').length,
    moderate: violations.filter((v) => v.severity === 'moderate').length,
  };

  return {
    filePath,
    violations,
    passedRules: [...passedRules],
    summary,
  };
}
