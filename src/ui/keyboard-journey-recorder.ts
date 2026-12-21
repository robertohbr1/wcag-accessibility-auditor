import { computeAccessibleName, computeAccessibleRole } from '../dom/accessible-name';
import { buildUniqueSelector } from '../dom/element-inspector';

export interface RecordedKeyboardStep {
  index: number;
  key: string;
  targetSelector: string;
  tagName: string;
  role: string;
  accessibleName: string;
  ariaExpanded: string | null;
  ariaSelected: string | null;
  ariaModal: string | null;
  focusLostToBody: boolean;
  timestampMs: number;
}

const RECORDED_KEYS = new Set<string>([
  'Tab',
  'Enter',
  ' ',
  'Escape',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Home',
  'End',
]);

function normalizeRecordedKey(event: KeyboardEvent): string | null {
  if (!RECORDED_KEYS.has(event.key)) {
    return null;
  }
  if (event.key === 'Tab' && event.shiftKey) {
    return 'Shift+Tab';
  }
  if (event.key === ' ') {
    return 'Space';
  }
  return event.key;
}

function isInsideAuditorHost(node: EventTarget | null): boolean {
  if (!node || typeof (node as Element).closest !== 'function') {
    return false;
  }
  return Boolean((node as Element).closest('#wcag-auditor-host'));
}

function escapeSingleQuoted(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

/**
 * Grava a sequência real de teclas (`Tab`, `Shift+Tab`, `Enter`, `Space`, `Escape`, setas,
 * `Home`/`End`) e o elemento focado após cada navegação, permitindo exportar um spec Playwright.
 */
export class KeyboardJourneyRecorderController {
  private readonly doc: Document;
  private readonly win: Window;
  private readonly onUpdate?: (steps: RecordedKeyboardStep[]) => void;
  private recording = false;
  private steps: RecordedKeyboardStep[] = [];
  private readonly pendingTimers = new Set<ReturnType<typeof setTimeout>>();

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (!this.recording || isInsideAuditorHost(event.target)) {
      return;
    }
    const normalized = normalizeRecordedKey(event);
    if (!normalized) {
      return;
    }
    const timer = this.win.setTimeout(() => {
      this.pendingTimers.delete(timer);
      if (this.recording) {
        this.recordStepNow(normalized);
      }
    }, 0) as unknown as ReturnType<typeof setTimeout>;
    this.pendingTimers.add(timer);
  };

  constructor(doc: Document, win: Window, onUpdate?: (steps: RecordedKeyboardStep[]) => void) {
    this.doc = doc;
    this.win = win;
    this.onUpdate = onUpdate;
  }

  public recordStepNow(key: string): RecordedKeyboardStep {
    const active = this.doc.activeElement;
    const focusLostToBody =
      !active || active === this.doc.body || active === this.doc.documentElement;
    const step: RecordedKeyboardStep = {
      index: this.steps.length + 1,
      key,
      targetSelector: active ? buildUniqueSelector(active) : 'body',
      tagName: active ? active.tagName.toLowerCase() : 'body',
      role: active ? computeAccessibleRole(active) : 'document',
      accessibleName: active ? computeAccessibleName(active, this.doc) : '',
      ariaExpanded: active ? active.getAttribute('aria-expanded') : null,
      ariaSelected: active ? active.getAttribute('aria-selected') : null,
      ariaModal: active ? active.getAttribute('aria-modal') : null,
      focusLostToBody,
      timestampMs: Date.now(),
    };
    this.steps.push(step);
    this.onUpdate?.(this.getSteps());
    return step;
  }

  public start(): void {
    if (this.recording) {
      return;
    }
    this.recording = true;
    this.doc.addEventListener('keydown', this.onKeyDown, true);
    this.onUpdate?.(this.getSteps());
  }

  public stop(): void {
    if (!this.recording) {
      return;
    }
    this.recording = false;
    this.doc.removeEventListener('keydown', this.onKeyDown, true);
    for (const timer of Array.from(this.pendingTimers)) {
      this.win.clearTimeout(timer as unknown as number);
    }
    this.pendingTimers.clear();
    this.onUpdate?.(this.getSteps());
  }

  public clear(): void {
    this.steps = [];
    this.onUpdate?.([]);
  }

  public isRecording(): boolean {
    return this.recording;
  }

  public getSteps(): RecordedKeyboardStep[] {
    return this.steps.map((step) => ({ ...step }));
  }

  public dispose(): void {
    this.stop();
  }
}

/**
 * Gera um arquivo `*.spec.ts` do Playwright reproduzindo a jornada de teclado gravada,
 * com asserções de foco, estados ARIA e verificação opcional de acessibilidade.
 */
export function generatePlaywrightJourneySpec(
  steps: readonly RecordedKeyboardStep[],
  options: { url: string; testName?: string; includeA11yCheck?: boolean },
): string {
  const testName = options.testName?.trim() || 'jornada de teclado gravada';
  const safeUrl = escapeSingleQuoted(options.url || 'http://localhost:3000');
  const lines: string[] = [
    "import { test, expect } from '@playwright/test';",
    ...(options.includeA11yCheck
      ? ["// import { runPlaywrightPageA11yCheck } from 'wcag-accessibility-auditor';"]
      : []),
    '',
    `test('${escapeSingleQuoted(testName)}', async ({ page }) => {`,
    `  await page.goto('${safeUrl}');`,
    '',
  ];

  for (const step of steps) {
    const labelComment = step.accessibleName
      ? ` // ${step.role}: "${step.accessibleName.replace(/\r?\n/g, ' ').slice(0, 60)}"`
      : ` // ${step.role}`;
    lines.push(`  await page.keyboard.press('${escapeSingleQuoted(step.key)}');${labelComment}`);
    if (step.focusLostToBody) {
      lines.push(
        `  // ATENÇÃO: neste passo (${step.index}) o foco caiu no <body> — valide possível perda de foco.`,
      );
      continue;
    }
    const sel = escapeSingleQuoted(step.targetSelector);
    lines.push(`  await expect(page.locator('${sel}')).toBeFocused();`);
    if (step.ariaExpanded !== null) {
      lines.push(
        `  await expect(page.locator('${sel}')).toHaveAttribute('aria-expanded', '${escapeSingleQuoted(step.ariaExpanded)}');`,
      );
    }
    if (step.ariaSelected !== null) {
      lines.push(
        `  await expect(page.locator('${sel}')).toHaveAttribute('aria-selected', '${escapeSingleQuoted(step.ariaSelected)}');`,
      );
    }
    if (step.ariaModal !== null) {
      lines.push(
        `  await expect(page.locator('${sel}')).toHaveAttribute('aria-modal', '${escapeSingleQuoted(step.ariaModal)}');`,
      );
    }
  }

  if (options.includeA11yCheck) {
    lines.push('');
    lines.push('  // Opcional: execute a auditoria completa após a jornada:');
    lines.push('  // await runPlaywrightPageA11yCheck(page);');
  }

  lines.push('});', '');
  return lines.join('\n');
}
