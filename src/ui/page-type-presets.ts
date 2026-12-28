import type { OverlayVisibilityState } from '../types/audit';

export type PageTypePresetId = 'form-login' | 'list-datagrid' | 'article-news' | 'home-portal';

export interface PageTypePresetDefinition {
  id: PageTypePresetId;
  label: string;
  shortDescription: string;
  filterQuery: string;
  category: 'all' | 'keyboard' | 'contrast' | 'screen-reader' | 'plain-language' | 'usability';
  overlays: Partial<OverlayVisibilityState>;
  suggestedAction: string;
}

/**
 * Pacotes de auditoria orientados ao tipo de tela (Formulário, Listagem, Artigo e Home/Portal),
 * complementando os pacotes existentes por tipo de deficiência.
 */
export const PAGE_TYPE_PRESETS: ReadonlyArray<PageTypePresetDefinition> = [
  {
    id: 'form-login',
    label: '📝 Formulário / Login',
    shortDescription: 'Labels, erros, autocomplete, maxlength, submit, reset e Tab.',
    filterQuery:
      'wcag:3.3|wcag:1.3.5|form|input|label|autocomplete|password|maxlength|submit|reset',
    category: 'all',
    overlays: { showKeyboardOrder: true },
    suggestedAction:
      'Execute também "🧪 Testar Form" e "🧪 Formatos" para validar submissão e máscaras.',
  },
  {
    id: 'list-datagrid',
    label: '📊 Listagem / DataGrid',
    shortDescription: 'Tabelas, cabeçalhos, botões repetidos, linhas clicáveis e estado vazio.',
    filterQuery: 'table|grid|row|sort|pagination|repeated|empty|scroll',
    category: 'all',
    overlays: { showTargetAreas: true },
    suggestedAction:
      'Revise cabeçalhos ordenáveis, rótulos de ações por linha e mensagem de lista vazia.',
  },
  {
    id: 'article-news',
    label: '📰 Artigo / Notícia',
    shortDescription: 'Títulos H1–H6, linguagem simples, imagens/alt, contraste e idioma.',
    filterQuery: 'heading|alt|contrast|lang|plain|link|selection|lorem',
    category: 'all',
    overlays: { showLandmarksAndHeadings: true },
    suggestedAction:
      'Abra a "🖼️ Galeria Alt" para revisar todas as imagens do artigo de uma só vez.',
  },
  {
    id: 'home-portal',
    label: '🏛️ Home / Portal',
    shortDescription: 'Landmarks, skip-link, menus, modais, cookies, refluxo e eMAG.',
    filterQuery: 'landmark|skip|nav|menu|hover|carousel|cookie|sticky|overflow|emag',
    category: 'all',
    overlays: { showLandmarksAndHeadings: true, showIssueHighlights: true },
    suggestedAction:
      'Execute "⏭ Skip-Link" e "🧪 Matriz Rápida" (320px, 200%, 1.4.12 e Alto Contraste).',
  },
];

export function findPageTypePreset(id: PageTypePresetId): PageTypePresetDefinition | undefined {
  return PAGE_TYPE_PRESETS.find((preset) => preset.id === id);
}
