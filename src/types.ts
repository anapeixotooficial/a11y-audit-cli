import { z } from 'zod';

export const SeveritySchema = z.enum(['critical', 'serious', 'moderate']);
export type Severity = z.infer<typeof SeveritySchema>;

export const FailOnSchema = z.enum(['critical', 'serious', 'moderate', 'none']);
export type FailOn = z.infer<typeof FailOnSchema>;

export const OutputFormatSchema = z.enum(['console', 'json', 'html']);
export type OutputFormat = z.infer<typeof OutputFormatSchema>;

export const ViolationSchema = z.object({
  ruleId: z.string(),
  criterion: z.string(),
  severity: SeveritySchema,
  message: z.string(),
  remediation: z.string(),
  line: z.number().int().positive(),
  snippet: z.string(),
  selector: z.string(),
  wcagUrl: z.string().url(),
});
export type Violation = z.infer<typeof ViolationSchema>;

export const FileSummarySchema = z.object({
  total: z.number().int().nonnegative(),
  critical: z.number().int().nonnegative(),
  serious: z.number().int().nonnegative(),
  moderate: z.number().int().nonnegative(),
});
export type FileSummary = z.infer<typeof FileSummarySchema>;

export const FileAuditResultSchema = z.object({
  filePath: z.string(),
  violations: z.array(ViolationSchema),
  passedRules: z.array(z.string()),
  summary: FileSummarySchema,
});
export type FileAuditResult = z.infer<typeof FileAuditResultSchema>;

export const ReportSummarySchema = z.object({
  filesScanned: z.number().int().nonnegative(),
  totalViolations: z.number().int().nonnegative(),
  critical: z.number().int().nonnegative(),
  serious: z.number().int().nonnegative(),
  moderate: z.number().int().nonnegative(),
  score: z.number().min(0).max(100),
});
export type ReportSummary = z.infer<typeof ReportSummarySchema>;

export const AuditReportSchema = z.object({
  tool: z.literal('a11y-audit-cli'),
  version: z.string(),
  timestamp: z.string(),
  files: z.array(FileAuditResultSchema),
  summary: ReportSummarySchema,
});
export type AuditReport = z.infer<typeof AuditReportSchema>;

export const CliOptionsSchema = z.object({
  target: z.string().min(1),
  failOn: FailOnSchema.default('serious'),
  format: OutputFormatSchema.default('console'),
  output: z.string().optional(),
});
export type CliOptions = z.infer<typeof CliOptionsSchema>;

export const ALL_WCAG_RULE_IDS = [
  'WCAG-1.1.1',
  'WCAG-1.3.1',
  'WCAG-1.4.3',
  'WCAG-2.4.1',
  'WCAG-2.4.2',
  'WCAG-2.4.6',
  'WCAG-3.1.1',
  'WCAG-4.1.2',
] as const;

export type WcagRuleId = (typeof ALL_WCAG_RULE_IDS)[number];
