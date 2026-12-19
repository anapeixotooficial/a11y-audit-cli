import { AuditReport, Severity } from '../types.js';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function severityLabel(severity: Severity): string {
  if (severity === 'critical') return 'Crítico';
  if (severity === 'serious') return 'Sério';
  return 'Moderado';
}

/**
 * Generates a standalone, WCAG 2.1 AA compliant HTML audit report in pt-BR.
 */
export function formatHtmlReport(report: AuditReport): string {
  const { filesScanned, totalViolations, critical, serious, moderate, score } = report.summary;
  const formattedDate = new Date(report.timestamp).toLocaleString('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'medium',
  });

  const fileSections = report.files
    .map((file, idx) => {
      const violationsHtml =
        file.violations.length === 0
          ? `<p class="status-ok">Nenhuma violação WCAG 2.1 AA encontrada neste arquivo.</p>`
          : `<ul class="violation-list">${file.violations
              .map(
                (v) => `
          <li class="violation-card severity-${v.severity}">
            <div class="violation-header">
              <span class="badge badge-${v.severity}">${escapeHtml(severityLabel(v.severity))}</span>
              <strong>${escapeHtml(v.ruleId)}</strong> — ${escapeHtml(v.criterion)}
              <span class="line-tag">Linha ${v.line}</span>
            </div>
            <p class="violation-msg"><strong>Problema:</strong> ${escapeHtml(v.message)}</p>
            <pre class="snippet"><code>${escapeHtml(v.snippet)}</code></pre>
            <p class="remediation">${escapeHtml(v.remediation)}</p>
            <p class="ref-link"><a href="${escapeHtml(v.wcagUrl)}" target="_blank" rel="noopener noreferrer">Documentação oficial W3C (${escapeHtml(v.ruleId)})</a></p>
          </li>`,
              )
              .join('')}</ul>`;

      return `
      <section class="file-section" aria-labelledby="file-heading-${idx}">
        <h2 id="file-heading-${idx}">${escapeHtml(file.filePath)}</h2>
        <p class="file-meta">
          Violações: <strong>${file.summary.total}</strong> |
          Regras aprovadas: <strong>${file.passedRules.length}/8</strong>
          (${escapeHtml(file.passedRules.join(', ') || 'nenhuma')})
        </p>
        ${violationsHtml}
      </section>`;
    })
    .join('\n');

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Relatório de Acessibilidade WCAG 2.1 AA — A11y-Audit CLI</title>
  <style>
    :root {
      color-scheme: light;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif;
      line-height: 1.6;
      color: #111827;
      background-color: #f8fafc;
    }
    .skip-link {
      position: absolute;
      left: -9999px;
      top: 0;
      background-color: #0f172a;
      color: #ffffff;
      padding: 0.75rem 1.25rem;
      font-weight: 700;
      text-decoration: none;
    }
    .skip-link:focus {
      left: 1rem;
      top: 1rem;
      z-index: 100;
    }
    header {
      background-color: #0f172a;
      color: #ffffff;
      padding: 2rem 1.5rem;
      border-bottom: 4px solid #d97706;
    }
    .container {
      max-width: 1040px;
      margin: 0 auto;
    }
    header h1 {
      margin: 0 0 0.5rem 0;
      font-size: 1.85rem;
      color: #ffffff;
    }
    header p {
      margin: 0;
      color: #e2e8f0;
    }
    main {
      padding: 2rem 1.5rem 3rem;
    }
    .summary-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
      gap: 1rem;
      margin-bottom: 2rem;
    }
    .kpi-card {
      background-color: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 1rem 1.25rem;
    }
    .kpi-label {
      font-size: 0.875rem;
      color: #334155;
      margin: 0;
    }
    .kpi-value {
      font-size: 1.75rem;
      font-weight: 700;
      color: #0f172a;
      margin: 0.25rem 0 0 0;
    }
    .file-section {
      background-color: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 1.5rem;
      margin-bottom: 1.5rem;
    }
    .file-section h2 {
      margin-top: 0;
      font-size: 1.3rem;
      color: #0f172a;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 0.5rem;
    }
    .file-meta {
      color: #334155;
      font-size: 0.95rem;
    }
    .status-ok {
      background-color: #ecfdf5;
      color: #065f46;
      border-left: 4px solid #059669;
      padding: 0.75rem 1rem;
      border-radius: 4px;
      font-weight: 600;
    }
    .violation-list {
      list-style: none;
      padding: 0;
      margin: 1rem 0 0 0;
      display: flex;
      flex-direction: column;
      gap: 1rem;
    }
    .violation-card {
      border: 1px solid #cbd5e1;
      border-left-width: 5px;
      border-radius: 6px;
      padding: 1rem 1.25rem;
      background-color: #ffffff;
    }
    .severity-critical { border-left-color: #b91c1c; }
    .severity-serious { border-left-color: #b45309; }
    .severity-moderate { border-left-color: #1d4ed8; }
    .violation-header {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.5rem;
      margin-bottom: 0.5rem;
    }
    .badge {
      display: inline-block;
      padding: 0.15rem 0.6rem;
      border-radius: 4px;
      font-size: 0.8rem;
      font-weight: 700;
      color: #ffffff;
    }
    .badge-critical { background-color: #b91c1c; }
    .badge-serious { background-color: #92400e; }
    .badge-moderate { background-color: #1e40af; }
    .line-tag {
      margin-left: auto;
      font-size: 0.85rem;
      color: #334155;
      font-weight: 600;
    }
    .snippet {
      background-color: #0f172a;
      color: #f8fafc;
      padding: 0.75rem 1rem;
      border-radius: 4px;
      overflow-x: auto;
      font-size: 0.875rem;
    }
    .remediation {
      background-color: #f0fdf4;
      color: #14532d;
      border-left: 4px solid #15803d;
      padding: 0.65rem 0.9rem;
      border-radius: 4px;
    }
    .ref-link a {
      color: #1d4ed8;
      font-weight: 600;
    }
    footer {
      text-align: center;
      padding: 1.5rem;
      color: #334155;
      font-size: 0.875rem;
      border-top: 1px solid #e2e8f0;
      background-color: #ffffff;
    }
  </style>
</head>
<body>
  <a href="#conteudo-principal" class="skip-link">Pular para o conteúdo principal</a>
  <header>
    <div class="container">
      <h1>Relatório de Auditoria de Acessibilidade (WCAG 2.1 AA)</h1>
      <p>Gerado por A11y-Audit CLI v${escapeHtml(report.version)} em ${escapeHtml(formattedDate)}</p>
    </div>
  </header>
  <main id="conteudo-principal" class="container">
    <section aria-label="Indicadores gerais da auditoria" class="summary-grid">
      <div class="kpi-card">
        <p class="kpi-label">Pontuação WCAG 2.1</p>
        <p class="kpi-value">${score}%</p>
      </div>
      <div class="kpi-card">
        <p class="kpi-label">Arquivos analisados</p>
        <p class="kpi-value">${filesScanned}</p>
      </div>
      <div class="kpi-card">
        <p class="kpi-label">Total de violações</p>
        <p class="kpi-value">${totalViolations}</p>
      </div>
      <div class="kpi-card">
        <p class="kpi-label">Críticas / Sérias / Moderadas</p>
        <p class="kpi-value">${critical} / ${serious} / ${moderate}</p>
      </div>
    </section>
    ${fileSections || '<p>Nenhum arquivo HTML encontrado para auditoria.</p>'}
  </main>
  <footer>
    <p>A11y-Audit CLI — Software Livre sob Licença Apache-2.0 — Copyright 2026 Ana Peixoto</p>
  </footer>
</body>
</html>
`;
}
