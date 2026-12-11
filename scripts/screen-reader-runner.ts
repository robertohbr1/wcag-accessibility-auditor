import { JSDOM } from 'jsdom';
import {
  createDomScreenReaderDriver,
  createGuidepupAdapter,
  GuidepupLikeController,
  runScreenReaderJourney,
  ScreenReaderDriver,
} from '../src/analyzers/screen-reader-e2e';
import {
  ScreenReaderAssertion,
  ScreenReaderJourneyReport,
  ScreenReaderStepAction,
} from '../src/types/audit';

export type ScreenReaderEngineName = 'dom' | 'virtual' | 'nvda' | 'voiceover';

export interface ScreenReaderRunOptions {
  engine?: ScreenReaderEngineName;
  maxSteps?: number;
  url?: string;
  assertions?: ScreenReaderAssertion[];
}

const dynamicImport = async (specifier: string): Promise<Record<string, unknown>> =>
  (await import(specifier)) as Record<string, unknown>;

async function resolveOptionalGuidepupDriver(
  engine: ScreenReaderEngineName,
  html: string,
  url: string,
): Promise<{ driver: ScreenReaderDriver; cleanup?: () => void }> {
  if (engine === 'virtual') {
    let mod: Record<string, unknown>;
    try {
      mod = await dynamicImport('@guidepup/virtual-screen-reader');
    } catch {
      throw new Error(
        'Pacote "@guidepup/virtual-screen-reader" não instalado. Execute "npm i -D @guidepup/virtual-screen-reader" ou use "--engine dom".',
      );
    }
    const virtual = mod.virtual as GuidepupLikeController & {
      start: (opts: { container: Element }) => Promise<void>;
    };
    const dom = new JSDOM(html, { url });
    const driver = createGuidepupAdapter(
      {
        ...virtual,
        start: async () => {
          await virtual.start({ container: dom.window.document.body });
        },
      },
      'guidepup-virtual',
    );
    return { driver, cleanup: () => dom.window.close() };
  }

  let guidepup: Record<string, unknown>;
  try {
    guidepup = await dynamicImport('@guidepup/guidepup');
  } catch {
    throw new Error(
      'Pacote "@guidepup/guidepup" não instalado. Execute "npm i -D @guidepup/guidepup" ou use "--engine dom".',
    );
  }
  const controller = (
    engine === 'voiceover' ? guidepup.voiceOver : guidepup.nvda
  ) as GuidepupLikeController;
  return {
    driver: createGuidepupAdapter(controller, `guidepup-${engine}`),
  };
}

/**
 * Executa uma jornada automatizada de leitura de tela sobre um documento HTML usando o driver DOM nativo
 * ou integrações opcionais do Guidepup (`virtual`, `nvda`, `voiceover`).
 */
export async function runScreenReaderAuditOnHtml(
  html: string,
  options: ScreenReaderRunOptions = {},
): Promise<ScreenReaderJourneyReport> {
  const engine = options.engine ?? 'dom';
  const maxSteps = Math.max(1, options.maxSteps ?? 25);
  const url = options.url ?? 'https://local.audit/index.html';
  const steps: ScreenReaderStepAction[] = [{ type: 'next', count: maxSteps }];
  const assertions: ScreenReaderAssertion[] = options.assertions ?? [
    { kind: 'no-empty-announcements', description: 'Garantir que todos os anúncios tenham texto' },
  ];

  if (engine === 'dom') {
    const dom = new JSDOM(html, { url });
    try {
      const driver = createDomScreenReaderDriver(
        dom.window.document,
        dom.window as unknown as Window,
      );
      return await runScreenReaderJourney(driver, steps, assertions);
    } finally {
      dom.window.close();
    }
  }

  const resolved = await resolveOptionalGuidepupDriver(engine, html, url);
  try {
    return await runScreenReaderJourney(resolved.driver, steps, assertions);
  } finally {
    resolved.cleanup?.();
  }
}
