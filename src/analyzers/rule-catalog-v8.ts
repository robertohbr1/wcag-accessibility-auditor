import { RuleCatalogEntry } from '../types/audit';

export type RawRuleCatalogV8Entry = Omit<
  RuleCatalogEntry,
  | 'wcagUrl'
  | 'emagRecommendation'
  | 'affectedUsers'
  | 'assistiveTechnologies'
  | 'howItAffects'
  | 'confidence'
>;

/**
 * Novas regras da v8.0 voltadas a componentes recorrentes em Portais Web e Intranets
 * (carrossel automático, banner LGPD/cookies, dropzone de upload, editor contenteditable,
 * indicadores de carregamento e landmark de busca).
 */
export const RAW_RULE_CATALOG_V8: ReadonlyArray<RawRuleCatalogV8Entry> = [
  {
    ruleId: 'carousel-autoplay-missing-controls',
    wcagCriterion: '2.2.2 Pausar, Parar, Ocultar',
    wcagLevel: 'A',
    category: 'keyboard',
    severity: 'warning',
    title: 'Carrossel automático sem controle acessível de pausa ou botões rotulados',
    recommendation:
      'Adicione botão <button type="button">Pausar carrossel</button> e aria-label nos controles anterior/próximo.',
  },
  {
    ruleId: 'cookie-consent-banner-inaccessible',
    wcagCriterion: '2.1.1 / 4.1.2 Banner LGPD/Cookies',
    wcagLevel: 'A',
    category: 'keyboard',
    severity: 'warning',
    title: 'Banner de cookies/LGPD sem região/diálogo rotulado ou botões acessíveis',
    recommendation:
      'Use <section role="dialog" aria-label="Preferências de cookies"> (ou <aside>) com <button type="button"> reais.',
  },
  {
    ruleId: 'file-upload-dropzone-inaccessible',
    wcagCriterion: '2.1.1 / 4.1.2 Upload de Arquivos',
    wcagLevel: 'A',
    category: 'keyboard',
    severity: 'error',
    title: 'Área de upload/dropzone sem acionador acessível por teclado',
    recommendation:
      'Inclua um <button type="button">Selecionar arquivo</button> ou <label for> visível e focável.',
  },
  {
    ruleId: 'rich-text-editor-missing-semantics',
    wcagCriterion: '4.1.2 / 1.3.1 Editor de Texto Rico',
    wcagLevel: 'A',
    category: 'screen-reader',
    severity: 'error',
    title: 'Editor contenteditable sem role="textbox", nome acessível ou aria-multiline',
    recommendation:
      'Defina role="textbox", aria-multiline="true" e aria-label/aria-labelledby no editor contenteditable.',
  },
  {
    ruleId: 'loading-indicator-not-announced',
    wcagCriterion: '4.1.3 Mensagens de Status',
    wcagLevel: 'AA',
    category: 'screen-reader',
    severity: 'warning',
    title: 'Indicador de carregamento (spinner/skeleton/progressbar) sem anúncio acessível',
    recommendation:
      'Adicione role="status" com texto acessível ("Carregando...") ou aria-busy="true" no container.',
  },
  {
    ruleId: 'portal-search-missing-landmark',
    wcagCriterion: '1.3.1 / 2.4.1 Região de Busca',
    wcagLevel: 'A',
    category: 'screen-reader',
    severity: 'warning',
    title: 'Busca do portal/intranet fora de landmark <search> ou role="search"',
    recommendation:
      'Envolva o formulário de busca em <search> ou defina role="search" com aria-label descritivo.',
  },
];
