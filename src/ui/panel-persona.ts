import type {
  ConfidenceFilter,
  IssueFilter,
  IssueViewMode,
  PriorityFocusFilter,
  SeverityFilter,
  WcagLevelFilter,
} from './panel-filter-engine';
import type { PanelPersonaId, PanelUiMode } from './panel-layout-preferences';

export interface PanelPersonaConfig {
  id: PanelPersonaId;
  label: string;
  shortLabel: string;
  description: string;
  uiMode: PanelUiMode;
  suggestedTab: 'issues' | 'coverage' | 'manual' | 'language';
  filters: {
    category: IssueFilter;
    severity: SeverityFilter;
    wcagLevel: WcagLevelFilter;
    confidence: ConfidenceFilter;
    priorityFocus: PriorityFocusFilter;
    contentEditorOnly: boolean;
    groupByRule: boolean;
    viewMode: IssueViewMode;
    query: string;
  };
}

export const PANEL_PERSONAS: ReadonlyArray<PanelPersonaConfig> = [
  {
    id: 'default',
    label: 'Padrão (Todos)',
    shortLabel: 'Padrão',
    description: 'Visão equilibrada com todos os achados e cards compactos.',
    uiMode: 'simple',
    suggestedTab: 'issues',
    filters: {
      category: 'all',
      severity: 'all',
      wcagLevel: 'all',
      confidence: 'all',
      priorityFocus: 'all',
      contentEditorOnly: false,
      groupByRule: false,
      viewMode: 'detailed',
      query: '',
    },
  },
  {
    id: 'dev',
    label: 'Dev (Código & Certeza)',
    shortLabel: 'Dev',
    description: 'Foca em violações determinísticas (Certeza), modo Avançado e correções rápidas.',
    uiMode: 'advanced',
    suggestedTab: 'issues',
    filters: {
      category: 'all',
      severity: 'all',
      wcagLevel: 'all',
      confidence: 'certain',
      priorityFocus: 'all',
      contentEditorOnly: false,
      groupByRule: true,
      viewMode: 'grouped',
      query: '',
    },
  },
  {
    id: 'qa',
    label: 'QA / Auditor',
    shortLabel: 'QA',
    description: 'Abre visão completa com checklist manual e matriz de cobertura WCAG acessível.',
    uiMode: 'advanced',
    suggestedTab: 'coverage',
    filters: {
      category: 'all',
      severity: 'all',
      wcagLevel: 'all',
      confidence: 'all',
      priorityFocus: 'all',
      contentEditorOnly: false,
      groupByRule: false,
      viewMode: 'detailed',
      query: '',
    },
  },
  {
    id: 'content',
    label: 'Editor de Conteúdo',
    shortLabel: 'Conteúdo',
    description:
      'Exibe apenas problemas corrigíveis no CMS (alt, títulos, links, tabelas e linguagem).',
    uiMode: 'simple',
    suggestedTab: 'issues',
    filters: {
      category: 'all',
      severity: 'all',
      wcagLevel: 'all',
      confidence: 'all',
      priorityFocus: 'all',
      contentEditorOnly: true,
      groupByRule: false,
      viewMode: 'detailed',
      query: '',
    },
  },
  {
    id: 'manager',
    label: 'Gestor (Visão de Negócio)',
    shortLabel: 'Gestor',
    description:
      'Visão executiva em linguagem de negócio: destaca impacto humano, enquadramento legal, esforço e ganho estimado, ocultando seletores e código técnico.',
    uiMode: 'simple',
    suggestedTab: 'issues',
    filters: {
      category: 'all',
      severity: 'all',
      wcagLevel: 'all',
      confidence: 'all',
      priorityFocus: 'urgent',
      contentEditorOnly: false,
      groupByRule: false,
      viewMode: 'action-plan',
      query: '',
    },
  },
];

/**
 * Resolve a configuração de filtros, modo e aba sugerida para a persona escolhida.
 */
export function applyPersonaPreset(personaId: PanelPersonaId): PanelPersonaConfig {
  return PANEL_PERSONAS.find((p) => p.id === personaId) ?? PANEL_PERSONAS[0];
}
