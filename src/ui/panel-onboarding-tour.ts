import { createUiElement } from './panel-filter-bar';

export const ONBOARDING_STORAGE_KEY = 'wcag-auditor-onboarding-done';

export interface OnboardingTourStep {
  title: string;
  description: string;
  tip: string;
}

export const ONBOARDING_TOUR_STEPS: ReadonlyArray<OnboardingTourStep> = [
  {
    title: '1/5 · Semáforo e Notas',
    description:
      'A faixa superior mostra o veredito imediato (Bloqueada, Com ressalvas ou Pronta), as notas WCAG e UX e o delta em relação à auditoria anterior.',
    tip: 'Passe o mouse ou foque nos badges para ver a justificativa e a evolução da rota.',
  },
  {
    title: '2/5 · Pacotes por Deficiência e por Tipo de Página',
    description:
      'Em "⚡ Pacotes ▾", ative presets de Teclado, Baixa Visão ou Leitor de Tela — ou escolha o tipo de tela (Formulário, Listagem, Artigo ou Home/Portal).',
    tip: 'A opção "Auditoria Guiada (4 etapas)" conduz a validação completa passo a passo.',
  },
  {
    title: '3/5 · Busca Inteligente e Modo Foco',
    description:
      'Combine termos sem acentos e prefixos (wcag:, regra:, regiao:, autofix:). No Modo Foco, revise 1 card por vez usando J/K, H (destacar), F (corrigir), X (suprimir) e C (prompt IA).',
    tip: 'Cada card traz "Como reproduzir (30s)" para validação rápida por QA e negócio.',
  },
  {
    title: '4/5 · Paleta Rápida (Ctrl+K)',
    description:
      'Pressione Ctrl+K para buscar qualquer comando, simulador, modal (Galeria Alt, Matriz de Cores, Calibração) ou exportação sem tirar a mão do teclado.',
    tip: 'Pressione "?" a qualquer momento para abrir o guia completo de atalhos.',
  },
  {
    title: '5/5 · Exportar, Mapa Anotado e Preset da Equipe',
    description:
      'Em "⬇ Exportar ▾", baixe HTML, ZIP de Evidências, VPAT, Mapa Anotado (PNG/SVG) ou compartilhe um único JSON de preset com toda a equipe.',
    tip: 'Use "Calibrar falsos positivos" para gerar seu .a11yrc.json a partir dos descartes.',
  },
];

export function isOnboardingCompleted(storage?: Storage): boolean {
  try {
    const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    return target?.getItem(ONBOARDING_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function markOnboardingCompleted(storage?: Storage): void {
  try {
    const target = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    target?.setItem(ONBOARDING_STORAGE_KEY, 'true');
  } catch {
    // Ambiente sem localStorage
  }
}

export interface OnboardingTourCallbacks {
  onPrev: () => void;
  onNext: () => void;
  onFinish: () => void;
}

/**
 * Renderiza o banner interativo do Tour de Primeiro Uso (5 passos) da interface do auditor.
 */
export function buildOnboardingTourBanner(
  doc: Document,
  rawStepIndex: number,
  callbacks: OnboardingTourCallbacks,
): HTMLElement {
  const total = ONBOARDING_TOUR_STEPS.length;
  const idx = Math.min(Math.max(0, rawStepIndex), total - 1);
  const step = ONBOARDING_TOUR_STEPS[idx];

  const banner = createUiElement(doc, 'section', 'onboarding-tour-banner');
  banner.setAttribute('aria-label', 'Tour de primeiro uso da interface');

  const header = createUiElement(doc, 'div', 'comparison-header');
  header.appendChild(createUiElement(doc, 'strong', '', `🎓 ${step.title}`));
  const closeBtn = createUiElement(doc, 'button', 'copy-btn', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('aria-label', 'Fechar tour de primeiro uso');
  closeBtn.addEventListener('click', callbacks.onFinish);
  header.appendChild(closeBtn);
  banner.appendChild(header);

  banner.appendChild(createUiElement(doc, 'div', 'card-desc', step.description));
  banner.appendChild(createUiElement(doc, 'div', 'onboarding-tour-tip', `💡 ${step.tip}`));

  const footer = createUiElement(doc, 'div', 'onboarding-tour-actions');
  const prevBtn = createUiElement(doc, 'button', 'copy-btn', '← Anterior');
  prevBtn.type = 'button';
  prevBtn.disabled = idx === 0;
  prevBtn.addEventListener('click', callbacks.onPrev);

  if (idx < total - 1) {
    const nextBtn = createUiElement(doc, 'button', 'action-btn', 'Próximo →');
    nextBtn.type = 'button';
    nextBtn.addEventListener('click', callbacks.onNext);
    footer.append(prevBtn, nextBtn);
  } else {
    const doneBtn = createUiElement(doc, 'button', 'action-btn', 'Concluir tour ✓');
    doneBtn.type = 'button';
    doneBtn.addEventListener('click', callbacks.onFinish);
    footer.append(prevBtn, doneBtn);
  }

  banner.appendChild(footer);
  return banner;
}
