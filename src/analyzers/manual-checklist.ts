import { AuditIssue, ManualCheckItem, ManualCheckStatus } from '../types/audit';

const STORAGE_KEY_PREFIX = 'wcag-a11y-manual-checklist::';
const VALID_MANUAL_STATUSES = new Set<ManualCheckStatus>([
  'pending',
  'pass',
  'fail',
  'not-applicable',
]);

export interface ManualChecklistSummary {
  total: number;
  passed: number;
  failed: number;
  notApplicable: number;
  pending: number;
}

const DEFAULT_MANUAL_ITEMS: ReadonlyArray<Omit<ManualCheckItem, 'status' | 'notes'>> = [
  {
    id: 'manual-keyboard-flow',
    wcagCriterion: '2.1.1 / 2.1.2',
    wcagLevel: 'A',
    title: 'Navegação integral apenas pelo teclado',
    guidance:
      'Percorra toda a página usando Tab, Shift+Tab, Enter, Espaço, Setas e Esc sem depender do mouse e sem ficar preso em modais ou menus.',
    steps: [
      'Ative o modo "Só Teclado" no painel para ocultar o cursor.',
      'Percorra cabeçalho, menu, conteúdo e rodapé apenas com Tab/Shift+Tab.',
      'Abra e feche modais, menus e abas usando Enter, Espaço, Setas e Esc.',
    ],
  },
  {
    id: 'manual-focus-visible',
    wcagCriterion: '2.4.7',
    wcagLevel: 'AA',
    title: 'Foco visível nítido em todos os controles',
    guidance:
      'Confirme visualmente que cada botão, link, aba e campo exibe um anel de foco bem visível ao receber foco pelo teclado.',
  },
  {
    id: 'manual-screen-reader',
    wcagCriterion: '1.3.1 / 4.1.2',
    wcagLevel: 'A',
    title: 'Teste prático com leitor de tela (NVDA / VoiceOver)',
    guidance:
      'Valide se os anúncios são claros, sem repetição desnecessária de ícones decorativos ou leitura duplicada de títulos.',
  },
  {
    id: 'manual-reading-order',
    wcagCriterion: '1.3.2',
    wcagLevel: 'A',
    title: 'Ordem lógica de leitura e revisão de aria-hidden="true"',
    guidance:
      'Revise a sub-aba Fluxo Linear confirmando se a sequência falada faz sentido e se nada informativo foi marcado com aria-hidden="true".',
  },
  {
    id: 'manual-zoom-reflow',
    wcagCriterion: '1.4.4 / 1.4.10',
    wcagLevel: 'AA',
    title: 'Zoom 200% e Refluxo em 400% (320px)',
    guidance:
      'Amplie a tela para 200% e 400% verificando que não há textos cortados, botões sobrepostos ou barra de rolagem horizontal.',
  },
  {
    id: 'manual-dynamic-live',
    wcagCriterion: '4.1.3',
    wcagLevel: 'AA',
    title: 'Mensagens dinâmicas anunciadas automaticamente',
    guidance:
      'Ao enviar formulários ou disparar alertas/toasts, confirme se a atualização usa role="status", role="alert" ou aria-live.',
  },
  {
    id: 'manual-alt-quality',
    wcagCriterion: '1.1.1',
    wcagLevel: 'A',
    title: 'Qualidade semântica de textos alternativos',
    guidance:
      'Avalie se o atributo alt de imagens informativas, gráficos e banners descreve o propósito real (não apenas nomes genéricos).',
  },
  {
    id: 'manual-color-alone',
    wcagCriterion: '1.4.1',
    wcagLevel: 'A',
    title: 'Independência de cor com Simulador de Daltonismo',
    guidance:
      'Ative os modos Protanopia/Deuteranopia/Acromatopsia no painel e confirme que erros, gráficos e status continuam legíveis por texto ou ícone.',
  },
  {
    id: 'manual-multiple-ways',
    wcagCriterion: '2.4.5',
    wcagLevel: 'AA',
    title: 'Múltiplas formas de localizar páginas',
    guidance:
      'Confirme que há mais de um caminho para chegar às páginas do sistema (ex.: menu principal + busca interna ou mapa do site).',
  },
  {
    id: 'manual-consistent-nav',
    wcagCriterion: '3.2.3',
    wcagLevel: 'AA',
    title: 'Navegação consistente entre páginas',
    guidance:
      'Verifique se os links de menu, cabeçalho e rodapé mantêm a mesma ordem relativa nas diferentes telas do sistema.',
  },
  {
    id: 'manual-consistent-id',
    wcagCriterion: '3.2.4',
    wcagLevel: 'AA',
    title: 'Identificação consistente de componentes',
    guidance:
      'Confirme que botões, ícones e ações com a mesma função (ex.: Buscar, Imprimir, Salvar) usam rótulos consistentes em todo o fluxo.',
  },
  {
    id: 'manual-consistent-help',
    wcagCriterion: '3.2.6',
    wcagLevel: 'A',
    title: 'Ajuda disponível no mesmo local',
    guidance:
      'Quando houver suporte, FAQ ou chat, valide se o acesso permanece no mesmo posicionamento relativo entre telas.',
  },
  {
    id: 'manual-auth-redundant',
    wcagCriterion: '3.3.7 / 3.3.8',
    wcagLevel: 'AA',
    title: 'Entrada não redundante e autenticação sem barreira cognitiva',
    guidance:
      'Verifique se o fluxo reaproveita dados já digitados (3.3.7) e permite colar senhas, passkeys ou 2FA sem quebra-cabeças (3.3.8).',
  },
];

/**
 * Cria a lista padrão de verificações manuais guiadas para complementar a auditoria automatizada.
 */
export function createDefaultManualChecklist(): ManualCheckItem[] {
  return DEFAULT_MANUAL_ITEMS.map((item) => ({
    ...item,
    status: 'pending',
    notes: '',
  }));
}

/**
 * Consolida a contagem de itens aprovados, reprovados, não aplicáveis e pendentes do checklist manual.
 */
export function summarizeManualChecklist(items: ManualCheckItem[]): ManualChecklistSummary {
  let passed = 0;
  let failed = 0;
  let notApplicable = 0;
  let pending = 0;

  for (const item of items) {
    if (item.status === 'pass') {
      passed += 1;
    } else if (item.status === 'fail') {
      failed += 1;
    } else if (item.status === 'not-applicable') {
      notApplicable += 1;
    } else {
      pending += 1;
    }
  }

  return {
    total: items.length,
    passed,
    failed,
    notApplicable,
    pending,
  };
}

function resolveDefaultStorage(): Storage | undefined {
  try {
    return typeof globalThis !== 'undefined' && 'localStorage' in globalThis
      ? globalThis.localStorage
      : undefined;
  } catch {
    return undefined;
  }
}

/**
 * Gera uma chave de armazenamento estável por rota (`origin + pathname`) para o checklist manual.
 */
export function buildManualChecklistStorageKey(url: string): string {
  const trimmed = (url || '').trim();
  if (!trimmed) {
    return `${STORAGE_KEY_PREFIX}default`;
  }
  try {
    const parsed = new URL(trimmed);
    const origin = parsed.origin && parsed.origin !== 'null' ? parsed.origin : parsed.protocol;
    return `${STORAGE_KEY_PREFIX}${origin}${parsed.pathname}`;
  } catch {
    const withoutHashOrQuery = trimmed.split('#')[0]?.split('?')[0] || 'default';
    return `${STORAGE_KEY_PREFIX}${withoutHashOrQuery}`;
  }
}

/**
 * Carrega o estado salvo do checklist manual para a rota atual, mesclando com os itens padrão.
 */
export function loadPersistedManualChecklist(url: string, storage?: Storage): ManualCheckItem[] {
  const defaults = createDefaultManualChecklist();
  const targetStorage = storage ?? resolveDefaultStorage();
  if (!targetStorage) {
    return defaults;
  }

  let raw: string | null = null;
  try {
    raw = targetStorage.getItem(buildManualChecklistStorageKey(url));
  } catch {
    return defaults;
  }
  if (!raw) {
    return defaults;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return defaults;
  }
  if (!Array.isArray(parsed)) {
    return defaults;
  }

  const savedById = new Map<string, { status: ManualCheckStatus; notes: string }>();
  for (const entry of parsed) {
    if (typeof entry !== 'object' || entry === null) {
      continue;
    }
    const rec = entry as Record<string, unknown>;
    if (
      typeof rec.id === 'string' &&
      typeof rec.status === 'string' &&
      VALID_MANUAL_STATUSES.has(rec.status as ManualCheckStatus)
    ) {
      savedById.set(rec.id, {
        status: rec.status as ManualCheckStatus,
        notes: typeof rec.notes === 'string' ? rec.notes : '',
      });
    }
  }

  return defaults.map((item) => {
    const saved = savedById.get(item.id);
    return saved ? { ...item, status: saved.status, notes: saved.notes } : item;
  });
}

/**
 * Persiste status e observações do checklist manual no armazenamento local para a rota informada.
 */
export function savePersistedManualChecklist(
  url: string,
  items: ManualCheckItem[],
  storage?: Storage,
): void {
  const targetStorage = storage ?? resolveDefaultStorage();
  if (!targetStorage) {
    return;
  }
  const compactPayload = items.map(({ id, status, notes }) => ({ id, status, notes }));
  try {
    targetStorage.setItem(buildManualChecklistStorageKey(url), JSON.stringify(compactPayload));
  } catch {
    // Silencioso quando o navegador bloqueia ou esgota localStorage
  }
}

/**
 * Extrai os códigos de critérios WCAG (`X.Y.Z`) de uma string de referência.
 */
export function extractCriterionCodes(text: string): string[] {
  const matches = (text || '').match(/\b\d+\.\d+\.\d+\b/g);
  return matches ? Array.from(new Set(matches)) : [];
}

/**
 * Encontra os itens do checklist manual relacionados a um `AuditIssue` pelo critério WCAG.
 */
export function findManualItemsForIssue(
  issue: Pick<AuditIssue, 'wcagCriterion'>,
  checklist: ManualCheckItem[],
): ManualCheckItem[] {
  const issueCodes = new Set(extractCriterionCodes(issue.wcagCriterion));
  if (issueCodes.size === 0) {
    return [];
  }
  return checklist.filter((item) =>
    extractCriterionCodes(item.wcagCriterion).some((code) => issueCodes.has(code)),
  );
}

/**
 * Encontra os achados automatizados relacionados a um item do checklist manual pelo critério WCAG.
 */
export function findIssuesForManualItem(
  item: Pick<ManualCheckItem, 'wcagCriterion'>,
  issues: AuditIssue[],
): AuditIssue[] {
  const itemCodes = new Set(extractCriterionCodes(item.wcagCriterion));
  if (itemCodes.size === 0) {
    return [];
  }
  return issues.filter((issue) =>
    extractCriterionCodes(issue.wcagCriterion).some((code) => itemCodes.has(code)),
  );
}
