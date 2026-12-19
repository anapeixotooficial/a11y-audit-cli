import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { auditHtml } from '../src/rules/wcag.js';
import { ALL_WCAG_RULE_IDS } from '../src/types.js';

const BASE_GOOD_HTML = `<!DOCTYPE html>
<html lang="pt-BR">
<head><title>Página de Teste</title></head>
<body>
  <a href="#main" class="skip-link">Pular para o conteúdo</a>
  <main id="main">
    <h1>Título Principal</h1>
  </main>
</body>
</html>`;

describe('WCAG 2.1 AA Rules Engine', () => {
  it('passes completely on a compliant minimal page', () => {
    const res = auditHtml(BASE_GOOD_HTML, 'minimal.html');
    expect(res.violations).toHaveLength(0);
    expect(res.passedRules).toEqual([...ALL_WCAG_RULE_IDS]);
  });

  it('WCAG-1.1.1: flags <img> missing alt or empty alt without role="presentation"', () => {
    const html = BASE_GOOD_HTML.replace(
      '<h1>Título Principal</h1>',
      `<h1>Título Principal</h1>
       <img src="a.png">
       <img src="b.png" alt="">
       <img src="c.png" alt="" role="presentation">
       <img src="d.png" alt="Logo da escola">`,
    );
    const res = auditHtml(html);
    const ruleViolations = res.violations.filter((v) => v.ruleId === 'WCAG-1.1.1');
    expect(ruleViolations).toHaveLength(2);
    expect(ruleViolations[0]?.severity).toBe('critical');
    expect(ruleViolations[0]?.remediation).toContain('Como corrigir:');
  });

  it('WCAG-1.3.1: flags form controls without label or aria-label, ignores hidden/submit', () => {
    const html = BASE_GOOD_HTML.replace(
      '<h1>Título Principal</h1>',
      `<h1>Título Principal</h1>
       <form>
         <input type="text" name="sem_rotulo">
         <select name="uf"><option>BA</option></select>
         <textarea name="bio"></textarea>
         <input type="hidden" name="csrf" value="123">
         <input type="submit" value="Enviar">
         <label for="ok-input">Nome</label>
         <input id="ok-input" type="text">
         <input type="search" aria-label="Pesquisar">
       </form>`,
    );
    const res = auditHtml(html);
    const ruleViolations = res.violations.filter((v) => v.ruleId === 'WCAG-1.3.1');
    expect(ruleViolations).toHaveLength(3);
    expect(ruleViolations[0]?.severity).toBe('serious');
  });

  it('WCAG-1.4.3: flags insufficient color contrast and passes compliant contrast', () => {
    const html = BASE_GOOD_HTML.replace(
      '<h1>Título Principal</h1>',
      `<h1>Título Principal</h1>
       <p style="color: #aaaaaa; background-color: #ffffff;">Texto ilegível</p>
       <p style="color: #111827; background-color: #ffffff;">Texto legível</p>
       <p style="color: #767676; background-color: #ffffff; font-size: 24px;">Texto grande AA</p>`,
    );
    const res = auditHtml(html);
    const ruleViolations = res.violations.filter((v) => v.ruleId === 'WCAG-1.4.3');
    expect(ruleViolations).toHaveLength(1);
    expect(ruleViolations[0]?.message).toContain('Contraste insuficiente');
  });

  it('WCAG-2.4.1: flags missing <main> and skip-link', () => {
    const html = `<!DOCTYPE html><html lang="pt-BR"><head><title>Sem Main</title></head><body><div><h1>Oi</h1></div></body></html>`;
    const res = auditHtml(html);
    const ruleViolations = res.violations.filter((v) => v.ruleId === 'WCAG-2.4.1');
    expect(ruleViolations).toHaveLength(1);
    expect(ruleViolations[0]?.severity).toBe('moderate');
  });

  it('WCAG-2.4.2: flags missing or empty <title>', () => {
    const htmlMissing = `<html lang="pt-BR"><head></head><body><main><h1>Oi</h1></main></body></html>`;
    const htmlEmpty = `<html lang="pt-BR"><head><title>   </title></head><body><main><h1>Oi</h1></main></body></html>`;
    expect(auditHtml(htmlMissing).violations.some((v) => v.ruleId === 'WCAG-2.4.2')).toBe(true);
    expect(auditHtml(htmlEmpty).violations.some((v) => v.ruleId === 'WCAG-2.4.2')).toBe(true);
  });

  it('WCAG-2.4.6: flags skipped heading levels and multiple <h1>', () => {
    const html = BASE_GOOD_HTML.replace(
      '<h1>Título Principal</h1>',
      `<h1>Primeiro H1</h1><h1>Segundo H1</h1><h3>Salto de H1 para H3</h3>`,
    );
    const res = auditHtml(html);
    const ruleViolations = res.violations.filter((v) => v.ruleId === 'WCAG-2.4.6');
    expect(ruleViolations).toHaveLength(2);
  });

  it('WCAG-3.1.1: flags missing <html lang="...">', () => {
    const html = `<!DOCTYPE html><html><head><title>Sem Idioma</title></head><body><main><h1>Oi</h1></main></body></html>`;
    const res = auditHtml(html);
    const ruleViolations = res.violations.filter((v) => v.ruleId === 'WCAG-3.1.1');
    expect(ruleViolations).toHaveLength(1);
    expect(ruleViolations[0]?.severity).toBe('serious');
  });

  it('WCAG-4.1.2: flags empty <button> and <a> without accessible name', () => {
    const html = BASE_GOOD_HTML.replace(
      '<h1>Título Principal</h1>',
      `<h1>Título Principal</h1>
       <button></button>
       <a href="/x"></a>
       <button aria-label="Fechar"></button>
       <a href="/y">Ir para início</a>`,
    );
    const res = auditHtml(html);
    const ruleViolations = res.violations.filter((v) => v.ruleId === 'WCAG-4.1.2');
    expect(ruleViolations).toHaveLength(2);
    expect(ruleViolations[0]?.severity).toBe('critical');
  });

  it('detects all 8 WCAG rules on examples/bad-page.html and 0 violations on examples/good-page.html', () => {
    const badPath = path.resolve(process.cwd(), 'examples/bad-page.html');
    const goodPath = path.resolve(process.cwd(), 'examples/good-page.html');

    const badRes = auditHtml(fs.readFileSync(badPath, 'utf8'), 'examples/bad-page.html');
    const triggeredRules = new Set(badRes.violations.map((v) => v.ruleId));
    for (const ruleId of ALL_WCAG_RULE_IDS) {
      expect(triggeredRules.has(ruleId)).toBe(true);
    }

    const goodRes = auditHtml(fs.readFileSync(goodPath, 'utf8'), 'examples/good-page.html');
    expect(goodRes.violations).toHaveLength(0);
    expect(goodRes.passedRules).toHaveLength(ALL_WCAG_RULE_IDS.length);
  });
});
