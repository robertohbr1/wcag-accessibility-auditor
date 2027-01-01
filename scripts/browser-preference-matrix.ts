import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  AuditIssue,
  AuditReport,
  BrowserMatrixEntry,
  BrowserMatrixPreset,
  BrowserPreferenceMatrixReport,
} from '../src/types/audit';
import { buildSimpleIssueKey } from '../src/utils/shared-helpers';
import {
  RealBrowserAuditOptions,
  resolveBrowserAdapter,
  resolveTargetUrl,
  serializeBrowserAuditOptions,
} from './browser-adapters';

export const DEFAULT_BROWSER_MATRIX_PRESETS: ReadonlyArray<BrowserMatrixPreset> = [
  {
    id: 'desktop-default',
    label: 'Desktop Padrão (1280×800)',
    viewport: { width: 1280, height: 800 },
    preferences: {
      colorScheme: 'light',
      reducedMotion: 'no-preference',
      forcedColors: 'none',
      contrast: 'no-preference',
    },
  },
  {
    id: 'dark-mode',
    label: 'Modo Escuro (prefers-color-scheme: dark)',
    viewport: { width: 1280, height: 800 },
    preferences: { colorScheme: 'dark' },
  },
  {
    id: 'forced-colors',
    label: 'Alto Contraste Forçado (forced-colors: active)',
    viewport: { width: 1280, height: 800 },
    preferences: { forcedColors: 'active' },
  },
  {
    id: 'reduced-motion',
    label: 'Redução de Movimento (prefers-reduced-motion: reduce)',
    viewport: { width: 1280, height: 800 },
    preferences: { reducedMotion: 'reduce' },
  },
  {
    id: 'high-contrast',
    label: 'Contraste Aumentado (prefers-contrast: more)',
    viewport: { width: 1280, height: 800 },
    preferences: { contrast: 'more' },
  },
  {
    id: 'mobile-320-reflow',
    label: 'Refluxo 320px (WCAG 1.4.10)',
    viewport: { width: 320, height: 640 },
    preferences: {},
  },
  {
    id: 'mobile-375-touch',
    label: 'Mobile 375px (Alvos e Refluxo)',
    viewport: { width: 375, height: 812 },
    preferences: {},
  },
];

function issueFingerprint(issue: AuditIssue): string {
  return buildSimpleIssueKey(issue);
}

/**
 * Executa a auditoria em navegador real através de uma matriz de preferências do usuário
 * (`dark-mode`, `forced-colors`, `reduced-motion`, `prefers-contrast: more`, `320px` e `375px`),
 * identificando problemas exclusivos de cada modo.
 */
export async function runBrowserPreferenceMatrix(
  targetUrlOrFile: string,
  options: Omit<RealBrowserAuditOptions, 'viewport' | 'captureStatesDir'> & {
    presets?: ReadonlyArray<BrowserMatrixPreset>;
  } = {},
): Promise<BrowserPreferenceMatrixReport> {
  const presets = options.presets ?? DEFAULT_BROWSER_MATRIX_PRESETS;
  const targetUrl = resolveTargetUrl(targetUrlOrFile);
  const bundlePath = resolve(options.bundlePath ?? 'dist/a11y-auditor.global.js');
  if (!existsSync(bundlePath)) {
    throw new Error(
      `Auditor bundle not found at "${bundlePath}". Run "npm run build" first to generate dist/a11y-auditor.global.js.`,
    );
  }
  const bundleCode = await readFile(bundlePath, 'utf8');
  const adapter = options.adapter ?? (await resolveBrowserAdapter(options.engine ?? 'playwright'));
  const serializedAuditOptions = serializeBrowserAuditOptions(options.auditOptions);

  const rawResults: Array<{ preset: BrowserMatrixPreset; report: AuditReport }> = [];
  const page = await adapter.openPage(presets[0]?.viewport ?? { width: 1280, height: 800 });

  try {
    await page.goto(targetUrl);
    await page.addScriptTag(bundleCode);

    for (const preset of presets) {
      await page.setViewportSize(preset.viewport.width, preset.viewport.height);
      if (page.emulateMedia) {
        await page.emulateMedia(preset.preferences);
      }
      const report = await page.evaluate<AuditReport>(
        `window.WcagAuditor.runAccessibilityAuditAsync(document, window, ${serializedAuditOptions})`,
      );
      rawResults.push({ preset, report });
    }
  } finally {
    await page.close();
  }

  const baselineEntry = rawResults[0];
  const baselinePresetId = baselineEntry?.preset.id ?? 'desktop-default';
  const baselineFingerprints = new Set((baselineEntry?.report.issues || []).map(issueFingerprint));
  const exclusiveFingerprints = new Set<string>();

  const entries: BrowserMatrixEntry[] = rawResults.map(({ preset, report }, idx) => {
    const onlyInPresetIssues =
      idx === 0
        ? []
        : report.issues.filter((issue) => !baselineFingerprints.has(issueFingerprint(issue)));
    for (const item of onlyInPresetIssues) {
      exclusiveFingerprints.add(issueFingerprint(item));
    }
    const scoreSummary = report.summary.accessibilityScore;
    return {
      presetId: preset.id,
      label: preset.label,
      viewport: preset.viewport,
      preferences: preset.preferences,
      score: scoreSummary?.score ?? 0,
      grade: scoreSummary?.grade ?? 'F',
      errorCount: report.summary.errorCount,
      warningCount: report.summary.warningCount,
      onlyInPresetIssues,
      report,
    };
  });

  const passed = entries.every((entry) => entry.errorCount === 0);

  return {
    targetUrl,
    auditedAtIso: new Date().toISOString(),
    entries,
    baselinePresetId,
    totalUniqueExclusiveIssues: exclusiveFingerprints.size,
    passed,
  };
}
