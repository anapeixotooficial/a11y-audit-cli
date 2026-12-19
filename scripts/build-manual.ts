import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { marked } from 'marked';

const EDGE_PATH = 'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe';
const ROOT = process.cwd();
const MANUAL_MD = path.join(ROOT, 'docs', 'manual', 'manual.md');
const OUTPUT_PDF = path.join(ROOT, 'docs', 'manual', 'Manual-de-Uso.pdf');

function countPdfPages(pdfBuffer: Buffer): number {
  const text = pdfBuffer.toString('latin1');
  const matches = text.match(/\/Type\s*\/Page\b/g);
  return matches ? matches.length : 0;
}

async function main(): Promise<void> {
  if (!fs.existsSync(MANUAL_MD)) {
    throw new Error(`Manual Markdown não encontrado: ${MANUAL_MD}`);
  }
  if (!fs.existsSync(EDGE_PATH)) {
    throw new Error(`Microsoft Edge não encontrado em: ${EDGE_PATH}`);
  }

  const mdContent = fs.readFileSync(MANUAL_MD, 'utf8');
  const htmlBody = await marked.parse(mdContent);

  const styledHtml = `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <title>Manual de Uso — A11y-Audit CLI</title>
  <style>
    @page {
      size: A4;
      margin: 22mm 18mm 22mm 18mm;
    }
    body {
      font-family: "Segoe UI", Arial, sans-serif;
      font-size: 11pt;
      line-height: 1.55;
      color: #111827;
      margin: 0;
    }
    .cover {
      background: linear-gradient(135deg, #0f172a 0%, #1e3a8a 100%);
      color: #ffffff;
      padding: 36px 32px;
      border-radius: 8px;
      border-bottom: 6px solid #d97706;
      margin-bottom: 24px;
    }
    .cover h1 {
      margin: 0 0 8px 0;
      font-size: 24pt;
      color: #ffffff;
      border: none;
    }
    .cover p {
      margin: 4px 0;
      color: #e2e8f0;
      font-size: 11.5pt;
    }
    h1 {
      font-size: 18pt;
      color: #0f172a;
      border-bottom: 2px solid #d97706;
      padding-bottom: 6px;
      margin-top: 24px;
    }
    h2 {
      font-size: 14pt;
      color: #1e3a8a;
      margin-top: 22px;
      page-break-after: avoid;
      border-bottom: 1px solid #cbd5e1;
      padding-bottom: 4px;
    }
    h3 {
      font-size: 11.5pt;
      color: #0f172a;
      margin-top: 16px;
      page-break-after: avoid;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin: 14px 0;
      font-size: 9.8pt;
      page-break-inside: avoid;
    }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 7px 9px;
      text-align: left;
      vertical-align: top;
    }
    th {
      background-color: #0f172a;
      color: #ffffff;
      font-weight: 600;
    }
    tr:nth-child(even) td {
      background-color: #f8fafc;
    }
    code {
      font-family: Consolas, "Courier New", monospace;
      background-color: #f1f5f9;
      padding: 1px 4px;
      border-radius: 3px;
      font-size: 9.5pt;
      color: #0f172a;
    }
    pre {
      background-color: #0f172a;
      color: #f8fafc;
      padding: 12px 14px;
      border-radius: 6px;
      overflow-x: auto;
      font-size: 9.2pt;
      line-height: 1.45;
      page-break-inside: avoid;
    }
    pre code {
      background: none;
      color: #f8fafc;
      padding: 0;
    }
    hr {
      border: none;
      border-top: 1px solid #cbd5e1;
      margin: 20px 0;
    }
    ul, ol {
      padding-left: 22px;
    }
    li {
      margin-bottom: 4px;
    }
  </style>
</head>
<body>
  <div class="cover">
    <h1>A11y-Audit CLI — Manual de Uso Oficial</h1>
    <p>Auditor Automático de Acessibilidade WCAG 2.1 (Nível AA) para CI/CD e Educação</p>
    <p>Versão 0.1.0 • Licença Apache-2.0 • Copyright © 2026 Ana Peixoto</p>
  </div>
  ${htmlBody}
</body>
</html>`;

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'a11y-manual-'));
  const tmpHtml = path.join(tmpDir, 'manual.html');
  fs.writeFileSync(tmpHtml, styledHtml, 'utf8');

  fs.mkdirSync(path.dirname(OUTPUT_PDF), { recursive: true });
  const fileUrl = pathToFileURL(tmpHtml).href;

  execFileSync(
    EDGE_PATH,
    [
      '--headless',
      '--disable-gpu',
      '--no-pdf-header-footer',
      `--print-to-pdf=${OUTPUT_PDF}`,
      fileUrl,
    ],
    { stdio: 'pipe' },
  );

  fs.rmSync(tmpDir, { recursive: true, force: true });

  const pdfBuffer = fs.readFileSync(OUTPUT_PDF);
  const header = pdfBuffer.subarray(0, 5).toString('ascii');
  if (header !== '%PDF-') {
    throw new Error(`Cabeçalho PDF inválido: ${header}`);
  }

  const pages = countPdfPages(pdfBuffer);
  if (pages < 4) {
    throw new Error(`PDF gerado com menos de 4 páginas (${pages} páginas).`);
  }

  console.log(`Manual PDF gerado com sucesso: ${OUTPUT_PDF} (${pdfBuffer.length} bytes, ${pages} páginas)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
