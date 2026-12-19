import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { auditTarget } from '../src/auditor.js';
import { formatConsoleReport } from '../src/reporters/console.js';
import { formatHtmlReport } from '../src/reporters/html.js';
import { formatJsonReport } from '../src/reporters/json.js';
import { auditHtml } from '../src/rules/wcag.js';
import { AuditReportSchema } from '../src/types.js';

describe('Audit Reporters (Console, JSON, HTML)', () => {
  const examplesDir = path.resolve(process.cwd(), 'examples');
  const report = auditTarget(examplesDir, process.cwd());

  it('formats a valid pt-BR console report with remediation guidance', () => {
    const output = formatConsoleReport(report, false);
    expect(output).toContain('A11Y-AUDIT CLI');
    expect(output).toContain('Resumo Geral da Auditoria');
    expect(output).toContain('Como corrigir:');
    expect(output).toContain('WCAG-1.1.1');
  });

  it('formats a schema-valid JSON report', () => {
    const jsonStr = formatJsonReport(report);
    const parsed = JSON.parse(jsonStr);
    const validated = AuditReportSchema.safeParse(parsed);
    expect(validated.success).toBe(true);
    expect(parsed.summary.filesScanned).toBe(2);
  });

  it('generates a standalone HTML report that is itself 100% WCAG 2.1 AA compliant', () => {
    const html = formatHtmlReport(report);
    expect(html).toContain('<!DOCTYPE html>');
    expect(html).toContain('Relatório de Auditoria de Acessibilidade');
    expect(html).toContain('Como corrigir:');

    // Dogfooding: audit our own generated HTML report!
    const selfAudit = auditHtml(html, 'audit-report.html');
    expect(selfAudit.violations).toHaveLength(0);
  });
});
