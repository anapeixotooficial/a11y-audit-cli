import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { runCli } from '../src/cli.js';

describe('CLI Execution & Exit Codes', () => {
  it('prints help and version cleanly with exitCode 0', () => {
    const helpRes = runCli(['--help']);
    expect(helpRes.exitCode).toBe(0);
    expect(helpRes.stdout).toContain('A11y-Audit CLI');

    const verRes = runCli(['--version']);
    expect(verRes.exitCode).toBe(0);
    expect(verRes.stdout).toContain('a11y-audit-cli v');
  });

  it('returns exitCode 2 on invalid arguments or missing target', () => {
    expect(runCli([]).exitCode).toBe(2);
    expect(runCli(['--unknown-flag']).exitCode).toBe(2);
    expect(runCli(['nao-existe.html']).exitCode).toBe(2);
  });

  it('returns exitCode 0 on examples/good-page.html and exitCode 1 on examples/bad-page.html', () => {
    const goodRes = runCli(['examples/good-page.html', '--fail-on', 'moderate']);
    expect(goodRes.exitCode).toBe(0);
    expect(goodRes.stdout).toContain('APROVADO');

    const badSerious = runCli(['examples/bad-page.html', '--fail-on', 'serious']);
    expect(badSerious.exitCode).toBe(1);

    const badCritical = runCli(['examples/bad-page.html', '--fail-on', 'critical']);
    expect(badCritical.exitCode).toBe(1);

    const badNone = runCli(['examples/bad-page.html', '--fail-on', 'none']);
    expect(badNone.exitCode).toBe(0);
  });

  it('writes JSON and HTML report files when --format json|html and --output are provided', () => {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'a11y-cli-test-'));
    const htmlOut = path.join(tmpDir, 'report.html');
    const jsonOut = path.join(tmpDir, 'report.json');

    const htmlRes = runCli([
      'examples/bad-page.html',
      '--format',
      'html',
      '--output',
      htmlOut,
      '--fail-on',
      'none',
    ]);
    expect(htmlRes.exitCode).toBe(0);
    expect(fs.existsSync(htmlOut)).toBe(true);
    expect(fs.readFileSync(htmlOut, 'utf8')).toContain('WCAG-1.4.3');

    const jsonRes = runCli([
      'examples/good-page.html',
      '--format',
      'json',
      '--output',
      jsonOut,
      '--fail-on',
      'serious',
    ]);
    expect(jsonRes.exitCode).toBe(0);
    expect(fs.existsSync(jsonOut)).toBe(true);
    const parsed = JSON.parse(fs.readFileSync(jsonOut, 'utf8'));
    expect(parsed.summary.totalViolations).toBe(0);

    fs.rmSync(tmpDir, { recursive: true, force: true });
  });
});
