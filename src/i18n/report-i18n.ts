import { ComplianceProfileId, ReportLocale } from '../types/audit';

export interface ReportI18nStrings {
  locale: ReportLocale;
  htmlTitlePrefix: string;
  htmlReportHeading: string;
  pageLabel: string;
  urlLabel: string;
  langLabel: string;
  dateLabel: string;
  profileLabel: string;
  statusPass: string;
  statusFail: (errors: number, warnings: number) => string;
  cardScore: string;
  cardErrors: string;
  cardWarnings: string;
  cardKeyboard: string;
  cardContrast: string;
  cardScreenReader: string;
  secIssues: (count: number) => string;
  filterSeverity: string;
  filterAll: string;
  filterErrors: string;
  filterWarnings: string;
  filterArea: string;
  filterAreaAll: string;
  catKeyboard: string;
  catContrast: string;
  catScreenReader: string;
  catPlainLanguage: string;
  groupByRule: string;
  colSeverity: string;
  colArea: string;
  colWcag: string;
  colIssue: string;
  colSolution: string;
  colSelector: string;
  colOccurrences: string;
  colRule: string;
  colRecommendation: string;
  colSelectors: string;
  noIssuesFound: string;
  sevError: string;
  sevWarning: string;
  secKeyboard: (count: number) => string;
  colOrder: string;
  colTabIndex: string;
  colRole: string;
  colAccessibleName: string;
  colDisposition: string;
  visualJump: string;
  sequenceOk: string;
  secContrast: (count: number) => string;
  filterStatus: string;
  filterAllFem: string;
  filterFail: string;
  filterManual: string;
  filterPass: string;
  noContrastRecorded: string;
  colStatus: string;
  colRatio: string;
  colFont: string;
  colColors: string;
  colSample: string;
  statusApproved: string;
  statusManual: string;
  statusFailed: string;
  largeText: string;
  normalText: string;
  suggestionLabel: string;
  suggestedColorLabel: string;
  beforeLabel: string;
  afterLabel: string;
  secScreenReader: (count: number) => string;
  colType: string;
  colExpectedAnnouncement: string;
  withFailure: string;
  okLabel: string;
  secLinearFlow: (count: number) => string;
  displayLabel: string;
  spokenLabel: string;
  hiddenLabel: string;
  colState: string;
  colContent: string;
  secManual: (passed: number, total: number) => string;
  colVerification: string;
  colNotes: string;
  noNotes: string;
  secLanguage: (count: number) => string;
  colReasons: string;
  colCurrentVersion: string;
  colSuggestedVersion: string;
  vpatTitlePrefix: string;
  vpatAuditedUrl: string;
  vpatAuditDate: string;
  vpatDocLang: string;
  vpatScore: string;
  vpatAutomatedSummary: string;
  vpatTableHeading: string;
  vpatAaaTableHeading: string;
  vpatColCriterion: string;
  vpatColLevel: string;
  vpatColSupport: string;
  vpatColRemarks: string;
  vpatSupportFull: string;
  vpatSupportPartial: string;
  vpatSupportNone: string;
  vpatSupportNa: string;
  vpatSupportPending: string;
  vpatNoAutomatedFail: string;
  vpatAutomatedPrefix: (errors: number, warnings: number) => string;
  ciErrors: string;
  ciWarnings: string;
  ciIgnored: string;
  ciNew: string;
  ciScore: string;
  ciReason: string;
  ciTopRules: string;
  prTitle: string;
  prStatusPassed: string;
  prStatusFailed: string;
  prMetric: string;
  prValue: string;
  prBaselineDiff: (newCount: number, resolvedCount: number) => string;
  catalogTitle: string;
  catalogSubtitle: (count: number) => string;
  colDisabilities: string;
  colAssistiveTech: string;
  colHowItAffects: string;
  filterDisability: string;
  filterDisabilityAll: string;
  secDisabilityImpact: string;
  disabilityChartSubtitle: string;
  vpatEnClause4Heading: string;
  vpatEnClause4ColStatement: string;
  vpatEnClause4ColImpact: string;
}

const PT_BR_STRINGS: ReportI18nStrings = {
  locale: 'pt-BR',
  htmlTitlePrefix: 'Relatório de Acessibilidade',
  htmlReportHeading: 'Relatório de Validação de Acessibilidade (WCAG 2.2 + eMAG 3.1)',
  pageLabel: 'Página',
  urlLabel: 'URL',
  langLabel: 'Idioma (<html lang>)',
  dateLabel: 'Data/Hora',
  profileLabel: 'Perfil de conformidade',
  statusPass: 'APROVADO (Sem erros críticos WCAG A + Contraste 1.4.3)',
  statusFail: (errors, warnings) => `REPROVADO (${errors} erro(s) e ${warnings} aviso(s))`,
  cardScore: 'Pontuação de Acessibilidade',
  cardErrors: 'Erros Críticos',
  cardWarnings: 'Avisos / Verificações',
  cardKeyboard: 'Paradas de Teclado (Tab)',
  cardContrast: 'Contrastes Aprovados',
  cardScreenReader: 'Itens de Leitor de Tela',
  secIssues: (count) => `1. Problemas Identificados (${count})`,
  filterSeverity: 'Severidade:',
  filterAll: 'Todos',
  filterErrors: 'Erros',
  filterWarnings: 'Avisos',
  filterArea: 'Área:',
  filterAreaAll: 'Todas',
  catKeyboard: 'Teclado',
  catContrast: 'Contraste',
  catScreenReader: 'Leitor',
  catPlainLanguage: 'Linguagem',
  groupByRule: 'Agrupar por regra',
  colSeverity: 'Severidade',
  colArea: 'Área',
  colWcag: 'Critério WCAG',
  colIssue: 'Problema',
  colSolution: 'Solução / Recomendação',
  colSelector: 'Seletor',
  colOccurrences: 'Ocorrências',
  colRule: 'Regra / Problema',
  colRecommendation: 'Recomendação',
  colSelectors: 'Seletores',
  noIssuesFound: 'Nenhum problema encontrado nos critérios avaliados.',
  sevError: 'Erro',
  sevWarning: 'Aviso',
  secKeyboard: (count) => `2. Sequência de Navegação por Teclado (${count})`,
  colOrder: 'Ordem',
  colTabIndex: 'TabIndex',
  colRole: 'Função',
  colAccessibleName: 'Nome Acessível',
  colDisposition: 'Disposição',
  visualJump: 'Salto visual',
  sequenceOk: 'Sequência OK',
  secContrast: (count) => `3. Medições de Contraste por Fonte (${count})`,
  filterStatus: 'Status:',
  filterAllFem: 'Todas',
  filterFail: 'Falhas',
  filterManual: 'Verificação manual',
  filterPass: 'Aprovadas',
  noContrastRecorded: 'Nenhuma medição de contraste registrada nesta página.',
  colStatus: 'Status',
  colRatio: 'Razão',
  colFont: 'Fonte',
  colColors: 'Cores (Texto / Fundo)',
  colSample: 'Amostra',
  statusApproved: 'Aprovado',
  statusManual: 'Verificação manual',
  statusFailed: 'Falha',
  largeText: 'Grande',
  normalText: 'Normal',
  suggestionLabel: 'Sugestão:',
  suggestedColorLabel: 'Cor sugerida:',
  beforeLabel: 'Antes:',
  afterLabel: 'Depois:',
  secScreenReader: (count) => `4. Prévia de Leitor de Tela (${count})`,
  colType: 'Tipo',
  colExpectedAnnouncement: 'Anúncio Esperado',
  withFailure: 'Com falha',
  okLabel: 'OK',
  secLinearFlow: (count) => `4.1 Fluxo Linear de Leitura (${count})`,
  displayLabel: 'Exibição:',
  spokenLabel: 'Falados',
  hiddenLabel: 'Silenciados (aria-hidden)',
  colState: 'Estado',
  colContent: 'Conteúdo',
  secManual: (passed, total) => `5. Checklist de Verificação Manual (${passed}/${total} OK)`,
  colVerification: 'Verificação',
  colNotes: 'Observações',
  noNotes: '(sem observações)',
  secLanguage: (count) => `6. Análise de Linguagem Simples, Sem Gênero e Clareza (${count})`,
  colReasons: 'Motivos',
  colCurrentVersion: 'Versão Atual',
  colSuggestedVersion: 'Versão Sugerida',
  vpatTitlePrefix: 'Relatório de Conformidade de Acessibilidade (VPAT 2.5 / ACR)',
  vpatAuditedUrl: 'URL auditada',
  vpatAuditDate: 'Data da auditoria',
  vpatDocLang: 'Idioma do documento',
  vpatScore: 'Pontuação geral',
  vpatAutomatedSummary: 'Resumo automatizado',
  vpatTableHeading: 'Tabela de Conformidade WCAG 2.2 (Níveis A e AA) + eMAG 3.1',
  vpatAaaTableHeading: 'Critérios Seletivos WCAG 2.2 Nível AAA',
  vpatColCriterion: 'Critério WCAG',
  vpatColLevel: 'Nível',
  vpatColSupport: 'Nível de Suporte',
  vpatColRemarks: 'Observações e Evidências',
  vpatSupportFull: 'Suporta',
  vpatSupportPartial: 'Suporta Parcialmente',
  vpatSupportNone: 'Não Suporta',
  vpatSupportNa: 'Não Aplicável',
  vpatSupportPending: 'Não Avaliado (Revisão Manual Pendente)',
  vpatNoAutomatedFail: 'Nenhuma falha automatizada detectada.',
  vpatAutomatedPrefix: (errors, warnings) =>
    `Automatizado: ${errors} erro(s), ${warnings} aviso(s).`,
  ciErrors: 'Erros',
  ciWarnings: 'Avisos',
  ciIgnored: 'Ignorados',
  ciNew: 'Novos',
  ciScore: 'Nota',
  ciReason: 'Motivo',
  ciTopRules: 'Principais regras encontradas:',
  prTitle: 'Auditoria Automatizada de Acessibilidade',
  prStatusPassed: 'APROVADO',
  prStatusFailed: 'REPROVADO',
  prMetric: 'Métrica',
  prValue: 'Valor',
  prBaselineDiff: (newCount, resolvedCount) =>
    `Comparação com baseline: ${newCount} novo(s), ${resolvedCount} resolvido(s).`,
  catalogTitle: 'Catálogo de Regras — Validador WCAG 2.2 + eMAG 3.1 + EN 301 549 + RGAA',
  catalogSubtitle: (count) => `Total de regras catalogadas: **${count}**`,
  colDisabilities: 'Deficiências (EN 301 549 4.2)',
  colAssistiveTech: 'Tecnologias Assistivas',
  colHowItAffects: 'Como isso afeta',
  filterDisability: 'Deficiência:',
  filterDisabilityAll: 'Todas deficiências',
  secDisabilityImpact: 'Impacto por Deficiência (EN 301 549 — Cláusula 4.2)',
  disabilityChartSubtitle:
    'Distribuição das ocorrências por categoria de pessoa usuária e intensidade (Bloqueia, Dificulta, Incomoda).',
  vpatEnClause4Heading:
    'EN 301 549 Cláusula 4 — Declarações de Desempenho Funcional (Categorias de Pessoas Afetadas)',
  vpatEnClause4ColStatement: 'Declaração Funcional (EN 301 549 4.2)',
  vpatEnClause4ColImpact: 'Resumo de Impacto e Tecnologias Assistivas',
};

const EN_STRINGS: ReportI18nStrings = {
  locale: 'en',
  htmlTitlePrefix: 'Accessibility Report',
  htmlReportHeading: 'Accessibility Validation Report (WCAG 2.2 + eMAG / EN 301 549 / RGAA)',
  pageLabel: 'Page',
  urlLabel: 'URL',
  langLabel: 'Language (<html lang>)',
  dateLabel: 'Timestamp',
  profileLabel: 'Compliance Profile',
  statusPass: 'PASSED (No critical WCAG A + Contrast 1.4.3 errors)',
  statusFail: (errors, warnings) => `FAILED (${errors} error(s) and ${warnings} warning(s))`,
  cardScore: 'Accessibility Score',
  cardErrors: 'Critical Errors',
  cardWarnings: 'Warnings / Checks',
  cardKeyboard: 'Keyboard Stops (Tab)',
  cardContrast: 'Passed Contrast Checks',
  cardScreenReader: 'Screen Reader Items',
  secIssues: (count) => `1. Identified Issues (${count})`,
  filterSeverity: 'Severity:',
  filterAll: 'All',
  filterErrors: 'Errors',
  filterWarnings: 'Warnings',
  filterArea: 'Area:',
  filterAreaAll: 'All',
  catKeyboard: 'Keyboard',
  catContrast: 'Contrast',
  catScreenReader: 'Screen Reader',
  catPlainLanguage: 'Plain Language',
  groupByRule: 'Group by rule',
  colSeverity: 'Severity',
  colArea: 'Area',
  colWcag: 'WCAG Criterion',
  colIssue: 'Issue',
  colSolution: 'Solution / Recommendation',
  colSelector: 'Selector',
  colOccurrences: 'Occurrences',
  colRule: 'Rule / Issue',
  colRecommendation: 'Recommendation',
  colSelectors: 'Selectors',
  noIssuesFound: 'No issues found in evaluated criteria.',
  sevError: 'Error',
  sevWarning: 'Warning',
  secKeyboard: (count) => `2. Keyboard Tab Sequence (${count})`,
  colOrder: 'Order',
  colTabIndex: 'TabIndex',
  colRole: 'Role',
  colAccessibleName: 'Accessible Name',
  colDisposition: 'Layout Flow',
  visualJump: 'Visual jump',
  sequenceOk: 'Sequence OK',
  secContrast: (count) => `3. Font Contrast Measurements (${count})`,
  filterStatus: 'Status:',
  filterAllFem: 'All',
  filterFail: 'Failed',
  filterManual: 'Manual review',
  filterPass: 'Passed',
  noContrastRecorded: 'No contrast measurements recorded on this page.',
  colStatus: 'Status',
  colRatio: 'Ratio',
  colFont: 'Font',
  colColors: 'Colors (Text / Background)',
  colSample: 'Sample',
  statusApproved: 'Passed',
  statusManual: 'Manual review',
  statusFailed: 'Failed',
  largeText: 'Large',
  normalText: 'Normal',
  suggestionLabel: 'Suggestion:',
  suggestedColorLabel: 'Suggested color:',
  beforeLabel: 'Before:',
  afterLabel: 'After:',
  secScreenReader: (count) => `4. Screen Reader Preview (${count})`,
  colType: 'Type',
  colExpectedAnnouncement: 'Expected Announcement',
  withFailure: 'Issue detected',
  okLabel: 'OK',
  secLinearFlow: (count) => `4.1 Linear Reading Flow (${count})`,
  displayLabel: 'Filter:',
  spokenLabel: 'Spoken',
  hiddenLabel: 'Hidden (aria-hidden)',
  colState: 'State',
  colContent: 'Content',
  secManual: (passed, total) => `5. Manual Verification Checklist (${passed}/${total} OK)`,
  colVerification: 'Check',
  colNotes: 'Notes',
  noNotes: '(no notes)',
  secLanguage: (count) => `6. Plain Language, Inclusive & Clarity Analysis (${count})`,
  colReasons: 'Reasons',
  colCurrentVersion: 'Current Version',
  colSuggestedVersion: 'Suggested Version',
  vpatTitlePrefix: 'Accessibility Conformance Report (VPAT 2.5 / ACR)',
  vpatAuditedUrl: 'Audited URL',
  vpatAuditDate: 'Audit Date',
  vpatDocLang: 'Document Language',
  vpatScore: 'Overall Score',
  vpatAutomatedSummary: 'Automated Summary',
  vpatTableHeading: 'WCAG 2.2 Conformance Table (Levels A and AA)',
  vpatAaaTableHeading: 'Selective WCAG 2.2 Level AAA Criteria',
  vpatColCriterion: 'WCAG Criterion',
  vpatColLevel: 'Level',
  vpatColSupport: 'Support Level',
  vpatColRemarks: 'Remarks and Explanations',
  vpatSupportFull: 'Supports',
  vpatSupportPartial: 'Partially Supports',
  vpatSupportNone: 'Does Not Support',
  vpatSupportNa: 'Not Applicable',
  vpatSupportPending: 'Not Evaluated (Manual Review Pending)',
  vpatNoAutomatedFail: 'No automated failures detected.',
  vpatAutomatedPrefix: (errors, warnings) =>
    `Automated: ${errors} error(s), ${warnings} warning(s).`,
  ciErrors: 'Errors',
  ciWarnings: 'Warnings',
  ciIgnored: 'Ignored',
  ciNew: 'New',
  ciScore: 'Score',
  ciReason: 'Reason',
  ciTopRules: 'Top rules triggered:',
  prTitle: 'Automated Accessibility Audit',
  prStatusPassed: 'PASSED',
  prStatusFailed: 'FAILED',
  prMetric: 'Metric',
  prValue: 'Value',
  prBaselineDiff: (newCount, resolvedCount) =>
    `Baseline comparison: ${newCount} new, ${resolvedCount} resolved.`,
  catalogTitle: 'Rule Catalog — WCAG 2.2 + eMAG 3.1 + EN 301 549 + RGAA Auditor',
  catalogSubtitle: (count) => `Total cataloged rules: **${count}**`,
  colDisabilities: 'Disabilities (EN 301 549 4.2)',
  colAssistiveTech: 'Assistive Technologies',
  colHowItAffects: 'How It Affects Users',
  filterDisability: 'Disability:',
  filterDisabilityAll: 'All disabilities',
  secDisabilityImpact: 'Impact by Disability (EN 301 549 — Clause 4.2)',
  disabilityChartSubtitle:
    'Occurrence breakdown by user group and severity (Blocks, Hinders, Inconveniences).',
  vpatEnClause4Heading:
    'EN 301 549 Clause 4 — Functional Performance Statements (Affected User Groups)',
  vpatEnClause4ColStatement: 'Functional Statement (EN 301 549 4.2)',
  vpatEnClause4ColImpact: 'Impact Summary & Assistive Technologies',
};

const ES_STRINGS: ReportI18nStrings = {
  locale: 'es',
  htmlTitlePrefix: 'Informe de Accesibilidad',
  htmlReportHeading: 'Informe de Validación de Accesibilidad (WCAG 2.2 + eMAG / EN 301 549 / RGAA)',
  pageLabel: 'Página',
  urlLabel: 'URL',
  langLabel: 'Idioma (<html lang>)',
  dateLabel: 'Fecha/Hora',
  profileLabel: 'Perfil de conformidad',
  statusPass: 'APROBADO (Sin errores críticos WCAG A + Contraste 1.4.3)',
  statusFail: (errors, warnings) => `REPROBADO (${errors} error(es) y ${warnings} advertencia(s))`,
  cardScore: 'Puntuación de Accesibilidad',
  cardErrors: 'Errores Críticos',
  cardWarnings: 'Advertencias / Revisiones',
  cardKeyboard: 'Paradas de Teclado (Tab)',
  cardContrast: 'Contrastes Aprobados',
  cardScreenReader: 'Elementos de Lector de Pantalla',
  secIssues: (count) => `1. Problemas Identificados (${count})`,
  filterSeverity: 'Severidad:',
  filterAll: 'Todos',
  filterErrors: 'Errores',
  filterWarnings: 'Advertencias',
  filterArea: 'Área:',
  filterAreaAll: 'Todas',
  catKeyboard: 'Teclado',
  catContrast: 'Contraste',
  catScreenReader: 'Lector',
  catPlainLanguage: 'Lenguaje',
  groupByRule: 'Agrupar por regla',
  colSeverity: 'Severidad',
  colArea: 'Área',
  colWcag: 'Criterio WCAG',
  colIssue: 'Problema',
  colSolution: 'Solución / Recomendación',
  colSelector: 'Selector',
  colOccurrences: 'Ocurrencias',
  colRule: 'Regla / Problema',
  colRecommendation: 'Recomendación',
  colSelectors: 'Selectores',
  noIssuesFound: 'No se encontraron problemas en los criterios evaluados.',
  sevError: 'Error',
  sevWarning: 'Advertencia',
  secKeyboard: (count) => `2. Secuencia de Navegación por Teclado (${count})`,
  colOrder: 'Orden',
  colTabIndex: 'TabIndex',
  colRole: 'Rol',
  colAccessibleName: 'Nombre Accesible',
  colDisposition: 'Disposición',
  visualJump: 'Salto visual',
  sequenceOk: 'Secuencia OK',
  secContrast: (count) => `3. Mediciones de Contraste por Fuente (${count})`,
  filterStatus: 'Estado:',
  filterAllFem: 'Todas',
  filterFail: 'Fallos',
  filterManual: 'Revisión manual',
  filterPass: 'Aprobadas',
  noContrastRecorded: 'No se registraron mediciones de contraste en esta página.',
  colStatus: 'Estado',
  colRatio: 'Razón',
  colFont: 'Fuente',
  colColors: 'Colores (Texto / Fondo)',
  colSample: 'Muestra',
  statusApproved: 'Aprobado',
  statusManual: 'Revisión manual',
  statusFailed: 'Fallo',
  largeText: 'Grande',
  normalText: 'Normal',
  suggestionLabel: 'Sugerencia:',
  suggestedColorLabel: 'Color sugerido:',
  beforeLabel: 'Antes:',
  afterLabel: 'Después:',
  secScreenReader: (count) => `4. Vista Previa de Lector de Pantalla (${count})`,
  colType: 'Tipo',
  colExpectedAnnouncement: 'Anuncio Esperado',
  withFailure: 'Con fallo',
  okLabel: 'OK',
  secLinearFlow: (count) => `4.1 Flujo Lineal de Lectura (${count})`,
  displayLabel: 'Vista:',
  spokenLabel: 'Leídos',
  hiddenLabel: 'Ocultos (aria-hidden)',
  colState: 'Estado',
  colContent: 'Contenido',
  secManual: (passed, total) => `5. Lista de Verificación Manual (${passed}/${total} OK)`,
  colVerification: 'Verificación',
  colNotes: 'Notas',
  noNotes: '(sin notas)',
  secLanguage: (count) => `6. Análisis de Lenguaje Claro e Inclusivo (${count})`,
  colReasons: 'Motivos',
  colCurrentVersion: 'Versión Actual',
  colSuggestedVersion: 'Versión Sugerida',
  vpatTitlePrefix: 'Informe de Conformidad de Accesibilidad (VPAT 2.5 / ACR)',
  vpatAuditedUrl: 'URL auditada',
  vpatAuditDate: 'Fecha de auditoría',
  vpatDocLang: 'Idioma del documento',
  vpatScore: 'Puntuación general',
  vpatAutomatedSummary: 'Resumen automatizado',
  vpatTableHeading: 'Tabla de Conformidad WCAG 2.2 (Niveles A y AA)',
  vpatAaaTableHeading: 'Criterios Selectivos WCAG 2.2 Nivel AAA',
  vpatColCriterion: 'Criterio WCAG',
  vpatColLevel: 'Nivel',
  vpatColSupport: 'Nivel de Soporte',
  vpatColRemarks: 'Observaciones y Evidencias',
  vpatSupportFull: 'Soporta',
  vpatSupportPartial: 'Soporta Parcialmente',
  vpatSupportNone: 'No Soporta',
  vpatSupportNa: 'No Aplicable',
  vpatSupportPending: 'No Evaluado (Revisión Manual Pendiente)',
  vpatNoAutomatedFail: 'No se detectaron fallos automatizados.',
  vpatAutomatedPrefix: (errors, warnings) =>
    `Automatizado: ${errors} error(es), ${warnings} advertencia(s).`,
  ciErrors: 'Errores',
  ciWarnings: 'Advertencias',
  ciIgnored: 'Ignorados',
  ciNew: 'Nuevos',
  ciScore: 'Puntuación',
  ciReason: 'Motivo',
  ciTopRules: 'Principales reglas detectadas:',
  prTitle: 'Auditoría Automatizada de Accesibilidad',
  prStatusPassed: 'APROBADO',
  prStatusFailed: 'REPROBADO',
  prMetric: 'Métrica',
  prValue: 'Valor',
  prBaselineDiff: (newCount, resolvedCount) =>
    `Comparación con baseline: ${newCount} nuevo(s), ${resolvedCount} resuelto(s).`,
  catalogTitle: 'Catálogo de Reglas — Validador WCAG 2.2 + eMAG 3.1 + EN 301 549 + RGAA',
  catalogSubtitle: (count) => `Total de reglas catalogadas: **${count}**`,
  colDisabilities: 'Discapacidades (EN 301 549 4.2)',
  colAssistiveTech: 'Tecnologías de Apoyo',
  colHowItAffects: 'Cómo Afecta',
  filterDisability: 'Discapacidad:',
  filterDisabilityAll: 'Todas las discapacidades',
  secDisabilityImpact: 'Impacto por Discapacidad (EN 301 549 — Cláusula 4.2)',
  disabilityChartSubtitle:
    'Distribución de incidencias por grupo de usuarios e intensidad (Bloquea, Dificulta, Incomoda).',
  vpatEnClause4Heading:
    'EN 301 549 Cláusula 4 — Declaraciones de Desempeño Funcional (Personas Afectadas)',
  vpatEnClause4ColStatement: 'Declaración Funcional (EN 301 549 4.2)',
  vpatEnClause4ColImpact: 'Resumen de Impacto y Tecnologías de Apoyo',
};

const DICTIONARY_BY_LOCALE: Readonly<Record<ReportLocale, ReportI18nStrings>> = {
  'pt-BR': PT_BR_STRINGS,
  en: EN_STRINGS,
  es: ES_STRINGS,
};

/**
 * Normaliza uma string de idioma (`pt`, `pt-br`, `en`, `en-us`, `es`, `es-es`) para `ReportLocale`.
 */
export function normalizeLocale(raw?: string): ReportLocale {
  const cleaned = (raw || '').trim().toLowerCase();
  if (cleaned === 'en' || cleaned.startsWith('en-')) {
    return 'en';
  }
  if (cleaned === 'es' || cleaned.startsWith('es-')) {
    return 'es';
  }
  return 'pt-BR';
}

/**
 * Retorna o dicionário de mensagens localizadas para exportação de relatórios e logs de CI.
 */
export function getReportI18n(locale?: ReportLocale): ReportI18nStrings {
  return DICTIONARY_BY_LOCALE[locale ?? 'pt-BR'] ?? PT_BR_STRINGS;
}

/**
 * Retorna o cabeçalho de coluna do perfil secundário para tabelas VPAT/HTML.
 */
export function getProfileColumnHeading(
  profile: ComplianceProfileId = 'emag-3.1',
  locale: ReportLocale = 'pt-BR',
): string {
  if (profile === 'en-301-549') {
    return 'EN 301 549';
  }
  if (profile === 'rgaa-4.1') {
    return 'RGAA 4.1';
  }
  if (profile === 'wcag22-aaa') {
    return locale === 'en'
      ? 'Profile (AAA / eMAG)'
      : locale === 'es'
        ? 'Perfil (AAA / eMAG)'
        : 'eMAG 3.1';
  }
  return 'eMAG 3.1';
}
