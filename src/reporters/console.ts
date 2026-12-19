import { AuditReport, Severity } from '../types.js';

const ANSI = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  dim: '\x1b[2m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
};

function severityBadge(severity: Severity, useColor: boolean): string {
  const labels: Record<Severity, string> = {
    critical: 'CRÍTICO',
    serious: 'SÉRIO',
    moderate: 'MODERADO',
  };
  const label = `[${labels[severity]}]`;
  if (!useColor) return label;

  if (severity === 'critical') return `${ANSI.bold}${ANSI.red}${label}${ANSI.reset}`;
  if (severity === 'serious') return `${ANSI.bold}${ANSI.yellow}${label}${ANSI.reset}`;
  return `${ANSI.bold}${ANSI.cyan}${label}${ANSI.reset}`;
}

export function formatConsoleReport(report: AuditReport, useColor = true): string {
  const c = (code: string, text: string) => (useColor ? `${code}${text}${ANSI.reset}` : text);
  const lines: string[] = [];

  lines.push('');
  lines.push(c(ANSI.bold + ANSI.cyan, '=================================================================='));
  lines.push(c(ANSI.bold + ANSI.white, `  A11Y-AUDIT CLI v${report.version} — Auditoria WCAG 2.1 Nível AA`));
  lines.push(c(ANSI.bold + ANSI.cyan, '=================================================================='));
  lines.push('');

  if (report.files.length === 0) {
    lines.push(c(ANSI.yellow, 'Nenhum arquivo HTML encontrado no caminho informado.'));
    lines.push('');
    return lines.join('\n');
  }

  for (const file of report.files) {
    const statusIcon =
      file.summary.total === 0
        ? c(ANSI.bold + ANSI.green, '✔ APROVADO')
        : c(ANSI.bold + ANSI.red, `✖ ${file.summary.total} VIOLAÇÃO(ÕES)`);

    lines.push(`${c(ANSI.bold, 'Arquivo:')} ${c(ANSI.blue, file.filePath)}  ${statusIcon}`);
    lines.push(c(ANSI.dim, `Regras aprovadas (${file.passedRules.length}/8): ${file.passedRules.join(', ') || 'nenhuma'}`));

    if (file.violations.length === 0) {
      lines.push(c(ANSI.green, '  Nenhuma violação WCAG 2.1 AA detectada neste arquivo.'));
      lines.push('');
      continue;
    }

    for (const v of file.violations) {
      lines.push('');
      lines.push(
        `  ${severityBadge(v.severity, useColor)} ${c(ANSI.bold, v.ruleId)} — ${v.criterion} ${c(ANSI.dim, `(linha ${v.line})`)}`,
      );
      lines.push(`    ${c(ANSI.bold, 'Problema:')} ${v.message}`);
      lines.push(`    ${c(ANSI.dim, 'Trecho:')}   ${v.snippet}`);
      lines.push(`    ${c(ANSI.green, v.remediation)}`);
      lines.push(`    ${c(ANSI.dim, `Referência: ${v.wcagUrl}`)}`);
    }
    lines.push('');
  }

  const { filesScanned, totalViolations, critical, serious, moderate, score } = report.summary;
  const scoreColor = score >= 90 ? ANSI.green : score >= 70 ? ANSI.yellow : ANSI.red;

  lines.push(c(ANSI.bold + ANSI.cyan, '------------------------------------------------------------------'));
  lines.push(c(ANSI.bold, 'Resumo Geral da Auditoria'));
  lines.push(`  Arquivos analisados : ${filesScanned}`);
  lines.push(`  Total de violações  : ${totalViolations} (${c(ANSI.red, `Críticas: ${critical}`)}, ${c(ANSI.yellow, `Sérias: ${serious}`)}, ${c(ANSI.cyan, `Moderadas: ${moderate}`)})`);
  lines.push(`  Pontuação WCAG 2.1  : ${c(ANSI.bold + scoreColor, `${score}%`)}`);
  lines.push(c(ANSI.bold + ANSI.cyan, '------------------------------------------------------------------'));
  lines.push('');

  return lines.join('\n');
}
