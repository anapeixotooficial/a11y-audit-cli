import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_WCAG_RULE_IDS,
  AuditReport,
  FailOn,
  FileAuditResult,
} from './types.js';
import { auditHtml } from './rules/wcag.js';

export const TOOL_VERSION = '0.1.0';

const HTML_EXTENSIONS = new Set(['.html', '.htm']);
const IGNORED_DIRS = new Set(['node_modules', '.git', 'dist', 'coverage']);

/**
 * Recursively collects HTML files from a file path or directory.
 */
export function collectHtmlFiles(targetPath: string): string[] {
  const resolved = path.resolve(targetPath);
  if (!fs.existsSync(resolved)) {
    throw new Error(`Caminho não encontrado: ${targetPath}`);
  }

  const stat = fs.statSync(resolved);
  if (stat.isFile()) {
    return [resolved];
  }

  const results: string[] = [];
  const walk = (dir: string): void => {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (!IGNORED_DIRS.has(entry.name)) {
          walk(path.join(dir, entry.name));
        }
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (HTML_EXTENSIONS.has(ext)) {
          results.push(path.join(dir, entry.name));
        }
      }
    }
  };

  walk(resolved);
  return results.sort();
}

/**
 * Audits one HTML file or all HTML files inside a directory.
 */
export function auditTarget(targetPath: string, baseDir = process.cwd()): AuditReport {
  const files = collectHtmlFiles(targetPath);
  const fileResults: FileAuditResult[] = files.map((absFile) => {
    const html = fs.readFileSync(absFile, 'utf8');
    const relPath = path.relative(baseDir, absFile) || path.basename(absFile);
    return auditHtml(html, relPath.replace(/\\/g, '/'));
  });

  const critical = fileResults.reduce((acc, f) => acc + f.summary.critical, 0);
  const serious = fileResults.reduce((acc, f) => acc + f.summary.serious, 0);
  const moderate = fileResults.reduce((acc, f) => acc + f.summary.moderate, 0);
  const totalViolations = critical + serious + moderate;

  const totalChecks = Math.max(1, fileResults.length * ALL_WCAG_RULE_IDS.length);
  const totalPassedChecks = fileResults.reduce((acc, f) => acc + f.passedRules.length, 0);
  const score = fileResults.length === 0 ? 100 : Math.round((totalPassedChecks / totalChecks) * 100);

  return {
    tool: 'a11y-audit-cli',
    version: TOOL_VERSION,
    timestamp: new Date().toISOString(),
    files: fileResults,
    summary: {
      filesScanned: fileResults.length,
      totalViolations,
      critical,
      serious,
      moderate,
      score,
    },
  };
}

/**
 * Determines whether the CLI should exit with non-zero code based on `--fail-on`.
 */
export function shouldFailAudit(report: AuditReport, failOn: FailOn): boolean {
  if (failOn === 'none') return false;
  if (failOn === 'critical') return report.summary.critical > 0;
  if (failOn === 'serious') return report.summary.critical > 0 || report.summary.serious > 0;
  return report.summary.totalViolations > 0;
}
