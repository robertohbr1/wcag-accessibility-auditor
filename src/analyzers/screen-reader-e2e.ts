import { collectAuditableElements } from '../dom/dom-traverser';
import {
  ScreenReaderAssertion,
  ScreenReaderAssertionOutcome,
  ScreenReaderJourneyReport,
  ScreenReaderStepAction,
  ScreenReaderStepResult,
} from '../types/audit';
import { buildLinearReadingFlow } from './linear-reading-analyzer';
import { analyzeScreenReaderSupport } from './screen-reader-analyzer';

export interface ScreenReaderDriver {
  engineName: string;
  start: () => Promise<void>;
  stop: () => Promise<void>;
  next: () => Promise<string>;
  previous: () => Promise<string>;
  interact: () => Promise<string>;
  act: () => Promise<string>;
  type: (text: string) => Promise<void>;
  lastSpokenPhrase: () => Promise<string>;
  spokenPhraseLog: () => Promise<string[]>;
  itemText: () => Promise<string>;
}

export interface GuidepupLikeController {
  start?: () => Promise<void>;
  stop?: () => Promise<void>;
  next: () => Promise<unknown>;
  previous: () => Promise<unknown>;
  interact?: () => Promise<unknown>;
  act: () => Promise<unknown>;
  type?: (text: string) => Promise<unknown>;
  lastSpokenPhrase: () => Promise<string>;
  spokenPhraseLog: () => Promise<string[]>;
  itemText: () => Promise<string>;
}

/**
 * Adapta instâncias reais do Guidepup (`@guidepup/guidepup` NVDA/VoiceOver ou `@guidepup/virtual-screen-reader`)
 * para a interface unificada `ScreenReaderDriver`.
 */
export function createGuidepupAdapter(
  controller: GuidepupLikeController,
  engineName = 'guidepup',
): ScreenReaderDriver {
  return {
    engineName,
    start: async () => {
      if (controller.start) {
        await controller.start();
      }
    },
    stop: async () => {
      if (controller.stop) {
        await controller.stop();
      }
    },
    next: async () => {
      await controller.next();
      return controller.lastSpokenPhrase();
    },
    previous: async () => {
      await controller.previous();
      return controller.lastSpokenPhrase();
    },
    interact: async () => {
      if (controller.interact) {
        await controller.interact();
      }
      return controller.lastSpokenPhrase();
    },
    act: async () => {
      await controller.act();
      return controller.lastSpokenPhrase();
    },
    type: async (text) => {
      if (controller.type) {
        await controller.type(text);
      }
    },
    lastSpokenPhrase: () => controller.lastSpokenPhrase(),
    spokenPhraseLog: () => controller.spokenPhraseLog(),
    itemText: () => controller.itemText(),
  };
}

/**
 * Driver determinístico de leitor de tela baseado no fluxo linear e árvore semântica do DOM.
 * Permite validar jornadas de leitura e `aria-live` em qualquer plataforma/CI sem depender de NVDA/VoiceOver nativos.
 */
export function createDomScreenReaderDriver(doc: Document, win: Window): ScreenReaderDriver {
  let cursor = -1;
  let phrases: Array<{ text: string; phrase: string; element?: Element }> = [];
  const log: string[] = [];

  const collectEntries = (): Array<{ text: string; phrase: string; element?: Element }> => {
    const sr = analyzeScreenReaderSupport(doc, win);
    const linear = buildLinearReadingFlow(doc, win, collectAuditableElements(doc));
    const seen = new Set<Element>();
    const combined: Array<{ text: string; phrase: string; element?: Element }> = [];

    for (const item of sr.items) {
      if (item.elementRef) {
        seen.add(item.elementRef);
      }
      const label = item.accessibleName || item.announcementPreview;
      combined.push({
        text: label,
        phrase: item.announcementPreview,
        element: item.elementRef,
      });
    }

    for (const node of linear) {
      if (node.status === 'aria-hidden') {
        continue;
      }
      if (node.elementRef && seen.has(node.elementRef)) {
        continue;
      }
      combined.push({
        text: node.text,
        phrase: `${node.role}: ${node.text}`,
        element: node.elementRef,
      });
    }

    return combined;
  };

  const announceLiveRegions = (): void => {
    for (const liveEl of Array.from(
      doc.querySelectorAll('[role="alert"], [role="status"], [aria-live]'),
    )) {
      const txt = (liveEl.textContent || '').replace(/\s+/g, ' ').trim();
      if (!txt) {
        continue;
      }
      const phrase = `live: ${txt}`;
      if (!log.includes(phrase)) {
        log.push(phrase);
      }
    }
  };

  const currentPhrase = (): string => {
    if (cursor < 0 || cursor >= phrases.length) {
      return '';
    }
    return phrases[cursor].phrase;
  };

  return {
    engineName: 'dom-virtual',
    start: async () => {
      phrases = collectEntries();
      cursor = -1;
      log.length = 0;
    },
    stop: async () => {
      cursor = -1;
    },
    next: async () => {
      if (phrases.length === 0) {
        return '';
      }
      cursor = Math.min(phrases.length - 1, cursor + 1);
      const phrase = currentPhrase();
      log.push(phrase);
      announceLiveRegions();
      return phrase;
    },
    previous: async () => {
      if (phrases.length === 0) {
        return '';
      }
      cursor = Math.max(0, cursor - 1);
      const phrase = currentPhrase();
      log.push(phrase);
      return phrase;
    },
    interact: async () => currentPhrase(),
    act: async () => {
      const entry = phrases[cursor];
      if (entry?.element && typeof (entry.element as HTMLElement).click === 'function') {
        (entry.element as HTMLElement).click();
      }
      announceLiveRegions();
      return log[log.length - 1] || currentPhrase();
    },
    type: async (text) => {
      const entry = phrases[cursor];
      if (entry?.element && entry.element.tagName.toLowerCase() === 'input') {
        const inputEl = entry.element as HTMLInputElement;
        inputEl.value = text;
        const EventCtor = (win as unknown as { Event?: typeof Event }).Event ?? Event;
        inputEl.dispatchEvent(new EventCtor('input', { bubbles: true }));
      }
      announceLiveRegions();
    },
    lastSpokenPhrase: async () => log[log.length - 1] || '',
    spokenPhraseLog: async () => [...log],
    itemText: async () => (cursor >= 0 && cursor < phrases.length ? phrases[cursor].text : ''),
  };
}

function evaluateAssertion(
  assertion: ScreenReaderAssertion,
  log: string[],
): ScreenReaderAssertionOutcome {
  if (assertion.kind === 'contains') {
    const needle = assertion.text.toLowerCase();
    const matched = log.some((p) => p.toLowerCase().includes(needle));
    return {
      assertion,
      passed: matched,
      details: matched
        ? `Texto "${assertion.text}" anunciado no log.`
        : `Texto "${assertion.text}" não encontrado em ${log.length} falas.`,
    };
  }

  if (assertion.kind === 'matches') {
    const regex = new RegExp(assertion.pattern, assertion.flags ?? 'i');
    const matched = log.some((p) => regex.test(p));
    return {
      assertion,
      passed: matched,
      details: matched
        ? `Padrão /${assertion.pattern}/ anunciado.`
        : `Padrão /${assertion.pattern}/ não correspondeu a nenhuma fala.`,
    };
  }

  if (assertion.kind === 'role-announced') {
    const regex = new RegExp(`\\b${assertion.role}\\b`, 'i');
    const matched = log.some((p) => regex.test(p));
    return {
      assertion,
      passed: matched,
      details: matched
        ? `Função "${assertion.role}" anunciada.`
        : `Função "${assertion.role}" não apareceu nos anúncios.`,
    };
  }

  if (assertion.kind === 'landmark-present') {
    const regex = new RegExp(
      `(${assertion.landmark}|Regi[ãa]o|Conte[úu]do Principal|Navega[çc][ãa]o|Cabe[çc]alho|Rodap[ée]|Landmark)`,
      'i',
    );
    const matched = log.some((p) => regex.test(p));
    return {
      assertion,
      passed: matched,
      details: matched
        ? `Landmark "${assertion.landmark}" encontrado.`
        : `Landmark "${assertion.landmark}" não encontrado nas falas.`,
    };
  }

  if (assertion.kind === 'no-empty-announcements') {
    const emptyCount = log.filter((p) => !p.trim()).length;
    return {
      assertion,
      passed: log.length > 0 && emptyCount === 0,
      details:
        log.length === 0
          ? 'Nenhuma fala registrada.'
          : emptyCount === 0
            ? 'Todos os anúncios possuem texto não vazio.'
            : `${emptyCount} anúncio(s) vazio(s) detectado(s).`,
    };
  }

  const liveNeedle = (assertion.text || '').toLowerCase();
  const matchedLive = log.some(
    (p) =>
      p.toLowerCase().startsWith('live:') && (!liveNeedle || p.toLowerCase().includes(liveNeedle)),
  );
  return {
    assertion,
    passed: matchedLive,
    details: matchedLive
      ? 'Região viva anunciada dinamicamente.'
      : 'Nenhuma região viva correspondente foi anunciada.',
  };
}

/**
 * Executa uma jornada automatizada de navegação por leitor de tela e valida as asserções esperadas.
 */
export async function runScreenReaderJourney(
  driver: ScreenReaderDriver,
  steps: ScreenReaderStepAction[],
  assertions: ScreenReaderAssertion[],
): Promise<ScreenReaderJourneyReport> {
  await driver.start();
  const stepResults: ScreenReaderStepResult[] = [];

  try {
    for (let i = 0; i < steps.length; i += 1) {
      const action = steps[i];
      const spokenPhrases: string[] = [];

      if (action.type === 'next') {
        const count = Math.max(1, action.count ?? 1);
        for (let k = 0; k < count; k += 1) {
          spokenPhrases.push(await driver.next());
        }
      } else if (action.type === 'previous') {
        const count = Math.max(1, action.count ?? 1);
        for (let k = 0; k < count; k += 1) {
          spokenPhrases.push(await driver.previous());
        }
      } else if (action.type === 'interact') {
        spokenPhrases.push(await driver.interact());
      } else if (action.type === 'act') {
        spokenPhrases.push(await driver.act());
      } else {
        await driver.type(action.text);
      }

      stepResults.push({
        stepIndex: i + 1,
        action,
        spokenPhrases: spokenPhrases.filter(Boolean),
        activeItemText: await driver.itemText(),
      });
    }

    const spokenPhraseLog = await driver.spokenPhraseLog();
    const outcomes = assertions.map((a) => evaluateAssertion(a, spokenPhraseLog));
    const passed = outcomes.every((o) => o.passed);

    const stopsToMainIdx = spokenPhraseLog.findIndex((p) =>
      /\b(?:main|conte[uú]do\s+principal|regi[ãa]o\s+principal)\b/i.test(p),
    );
    const stopsToFormIdx = spokenPhraseLog.findIndex((p) =>
      /\b(?:campo|caixa\s+de\s+texto|input|textbox|combobox|listbox|sele[cç][aã]o|textarea)\b/i.test(
        p,
      ),
    );

    return {
      engine: driver.engineName,
      totalSteps: stepResults.length,
      spokenPhraseLog,
      steps: stepResults,
      assertions: outcomes,
      interactionCost: {
        totalNavigations: spokenPhraseLog.length,
        stopsToMain: stopsToMainIdx >= 0 ? stopsToMainIdx + 1 : null,
        stopsToFirstFormField: stopsToFormIdx >= 0 ? stopsToFormIdx + 1 : null,
      },
      passed,
    };
  } finally {
    await driver.stop();
  }
}
