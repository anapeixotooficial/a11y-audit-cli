#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { auditTarget, shouldFailAudit, TOOL_VERSION } from './auditor.js';
import { formatConsoleReport } from './reporters/console.js';
import { formatHtmlReport } from './reporters/html.js';
import { formatJsonReport } from './reporters/json.js';
import { CliOptions, CliOptionsSchema } from './types.js';

export interface CliRunResult {
  exitCode: number;
  stdout: string;
  stderr: string;
  writtenFile?: string;
}

const HELP_TEXT = `
A11y-Audit CLI v${TOOL_VERSION} — Auditor Automático de Acessibilidade WCAG 2.1 AA

Uso:
  a11y-audit <arquivo-ou-diretorio> [opções]
  npm run audit -- <arquivo-ou-diretorio> [opções]

Opções:
  --format <console|json|html>   Formato do relatório (padrão: console)
  --fail-on <critical|serious|moderate|none>
                                 Severidade mínima para falhar o processo (padrão: serious)
  --output, -o <caminho>         Arquivo de saída (padrão para html: audit-report.html)
  --version, -v                  Exibe a versão da ferramenta
  --help, -h                     Exibe esta mensagem de ajuda

Exemplos:
  npm run audit -- examples/bad-page.html
  npm run audit -- examples/good-page.html --fail-on serious
  npm run audit -- examples --format html --output audit-report.html
  npm run audit -- examples/bad-page.html --format json --fail-on critical
`.trim();

export function parseCliArgs(argv: string[]): {
  help?: boolean;
  version?: boolean;
  options?: CliOptions;
  error?: string;
} {
  let target: string | undefined;
  let format = 'console';
  let failOn = 'serious';
  let output: string | undefined;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === '--help' || arg === '-h') {
      return { help: true };
    }
    if (arg === '--version' || arg === '-v') {
      return { version: true };
    }
    if (arg === '--format') {
      format = argv[++i] ?? '';
      continue;
    }
    if (arg.startsWith('--format=')) {
      format = arg.slice('--format='.length);
      continue;
    }
    if (arg === '--fail-on') {
      failOn = argv[++i] ?? '';
      continue;
    }
    if (arg.startsWith('--fail-on=')) {
      failOn = arg.slice('--fail-on='.length);
      continue;
    }
    if (arg === '--output' || arg === '-o') {
      output = argv[++i] ?? '';
      continue;
    }
    if (arg.startsWith('--output=')) {
      output = arg.slice('--output='.length);
      continue;
    }
    if (arg.startsWith('-')) {
      return { error: `Opção desconhecida: ${arg}` };
    }
    if (!target) {
      target = arg;
    }
  }

  if (!target) {
    return { error: 'Informe um arquivo HTML ou diretório para auditar. Use --help para ver exemplos.' };
  }

  const parsed = CliOptionsSchema.safeParse({
    target,
    format,
    failOn,
    output: output || undefined,
  });

  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ');
    return { error: `Parâmetros inválidos (${details}).` };
  }

  return { options: parsed.data };
}

export function runCli(argv: string[], cwd = process.cwd()): CliRunResult {
  const parsed = parseCliArgs(argv);

  if (parsed.help) {
    return { exitCode: 0, stdout: `${HELP_TEXT}\n`, stderr: '' };
  }
  if (parsed.version) {
    return { exitCode: 0, stdout: `a11y-audit-cli v${TOOL_VERSION}\n`, stderr: '' };
  }
  if (parsed.error || !parsed.options) {
    return { exitCode: 2, stdout: '', stderr: `Erro: ${parsed.error}\n` };
  }

  const { target, format, failOn, output } = parsed.options;

  try {
    const resolvedTarget = path.isAbsolute(target) ? target : path.resolve(cwd, target);
    const report = auditTarget(resolvedTarget, cwd);

    let stdout = '';
    let writtenFile: string | undefined;

    if (format === 'json') {
      const jsonOutput = formatJsonReport(report);
      if (output) {
        const outPath = path.isAbsolute(output) ? output : path.resolve(cwd, output);
        fs.mkdirSync(path.dirname(outPath), { recursive: true });
        fs.writeFileSync(outPath, jsonOutput, 'utf8');
        writtenFile = outPath;
        stdout = `Relatório JSON salvo em: ${outPath}\n`;
      } else {
        stdout = `${jsonOutput}\n`;
      }
    } else if (format === 'html') {
      const htmlOutput = formatHtmlReport(report);
      const outPath = path.isAbsolute(output ?? 'audit-report.html')
        ? (output ?? 'audit-report.html')
        : path.resolve(cwd, output ?? 'audit-report.html');
      fs.mkdirSync(path.dirname(outPath), { recursive: true });
      fs.writeFileSync(outPath, htmlOutput, 'utf8');
      writtenFile = outPath;
      stdout = `${formatConsoleReport(report, true)}Relatório HTML acessível salvo em: ${outPath}\n`;
    } else {
      stdout = formatConsoleReport(report, Boolean(process.stdout.isTTY));
      if (output) {
        const outPath = path.isAbsolute(output) ? output : path.resolve(cwd, output);
        fs.mkdirSync(path.dirname(outPath), { recursive: true });
        fs.writeFileSync(outPath, formatConsoleReport(report, false), 'utf8');
        writtenFile = outPath;
      }
    }

    const failed = shouldFailAudit(report, failOn);
    return {
      exitCode: failed ? 1 : 0,
      stdout,
      stderr: '',
      writtenFile,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return { exitCode: 2, stdout: '', stderr: `Erro ao executar auditoria: ${msg}\n` };
  }
}

const isDirectExecution =
  process.argv[1] !== undefined &&
  (path.basename(process.argv[1]).startsWith('cli.') ||
    process.argv[1].endsWith('a11y-audit'));

if (isDirectExecution) {
  const result = runCli(process.argv.slice(2));
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  process.exit(result.exitCode);
}
