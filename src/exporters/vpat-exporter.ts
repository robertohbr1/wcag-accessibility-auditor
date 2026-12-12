import { calculateAccessibilityScore } from '../analyzers/audit-score';
import { resolveEn301549Clause, resolveRgaaCriterion } from '../analyzers/compliance-profiles';
import {
  DISABILITY_GROUP_METADATA,
  formatAssistiveTechLabel,
  formatIntensityLabel,
} from '../analyzers/disability-impact-metadata';
import { summarizeImpactByEn301549Clause } from '../analyzers/disability-impact-registry';
import { resolveEmagRecommendation } from '../analyzers/emag-mapping';
import { getProfileColumnHeading, getReportI18n, ReportI18nStrings } from '../i18n/report-i18n';
import {
  AuditReport,
  ComplianceProfileId,
  ReportExportOptions,
  ReportLocale,
  WcagLevel,
} from '../types/audit';

interface VpatCriterionDefinition {
  code: string;
  names: Record<ReportLocale, string>;
  level: WcagLevel;
}

const VPAT_CRITERIA: ReadonlyArray<VpatCriterionDefinition> = [
  {
    code: '1.1.1',
    level: 'A',
    names: { 'pt-BR': 'Conteúdo Não Textual', en: 'Non-text Content', es: 'Contenido No Textual' },
  },
  {
    code: '1.2.1',
    level: 'A',
    names: {
      'pt-BR': 'Apenas Áudio e Apenas Vídeo',
      en: 'Audio-only and Video-only',
      es: 'Solo Audio y Solo Video',
    },
  },
  {
    code: '1.2.2',
    level: 'A',
    names: {
      'pt-BR': 'Legendas (Pré-gravado)',
      en: 'Captions (Prerecorded)',
      es: 'Subtítulos (Pregrabado)',
    },
  },
  {
    code: '1.2.3',
    level: 'A',
    names: {
      'pt-BR': 'Audiodescrição ou Alternativa de Mídia',
      en: 'Audio Description or Media Alternative',
      es: 'Audiodescripción o Alternativa de Medios',
    },
  },
  {
    code: '1.2.5',
    level: 'AA',
    names: {
      'pt-BR': 'Audiodescrição (Pré-gravado)',
      en: 'Audio Description (Prerecorded)',
      es: 'Audiodescripción (Pregrabado)',
    },
  },
  {
    code: '1.3.1',
    level: 'A',
    names: {
      'pt-BR': 'Informações e Relações',
      en: 'Info and Relationships',
      es: 'Información y Relaciones',
    },
  },
  {
    code: '1.3.2',
    level: 'A',
    names: {
      'pt-BR': 'Sequência Significativa',
      en: 'Meaningful Sequence',
      es: 'Secuencia Significativa',
    },
  },
  {
    code: '1.3.3',
    level: 'A',
    names: {
      'pt-BR': 'Características Sensoriais',
      en: 'Sensory Characteristics',
      es: 'Características Sensoriales',
    },
  },
  {
    code: '1.3.4',
    level: 'AA',
    names: { 'pt-BR': 'Orientação', en: 'Orientation', es: 'Orientación' },
  },
  {
    code: '1.3.5',
    level: 'AA',
    names: {
      'pt-BR': 'Identificar Propósito da Entrada',
      en: 'Identify Input Purpose',
      es: 'Identificar el Propósito de Entrada',
    },
  },
  {
    code: '1.4.1',
    level: 'A',
    names: { 'pt-BR': 'Uso da Cor', en: 'Use of Color', es: 'Uso del Color' },
  },
  {
    code: '1.4.2',
    level: 'A',
    names: { 'pt-BR': 'Controle de Áudio', en: 'Audio Control', es: 'Control de Audio' },
  },
  {
    code: '1.4.3',
    level: 'AA',
    names: { 'pt-BR': 'Contraste (Mínimo)', en: 'Contrast (Minimum)', es: 'Contraste (Mínimo)' },
  },
  {
    code: '1.4.4',
    level: 'AA',
    names: { 'pt-BR': 'Redimensionar Texto', en: 'Resize Text', es: 'Cambiar el Tamaño del Texto' },
  },
  {
    code: '1.4.5',
    level: 'AA',
    names: { 'pt-BR': 'Imagens de Texto', en: 'Images of Text', es: 'Imágenes de Texto' },
  },
  {
    code: '1.4.10',
    level: 'AA',
    names: { 'pt-BR': 'Refluxo', en: 'Reflow', es: 'Reajuste (Reflow)' },
  },
  {
    code: '1.4.11',
    level: 'AA',
    names: {
      'pt-BR': 'Contraste Não Textual',
      en: 'Non-text Contrast',
      es: 'Contraste No Textual',
    },
  },
  {
    code: '1.4.12',
    level: 'AA',
    names: { 'pt-BR': 'Espaçamento de Texto', en: 'Text Spacing', es: 'Espaciado del Texto' },
  },
  {
    code: '1.4.13',
    level: 'AA',
    names: {
      'pt-BR': 'Conteúdo em Hover ou Foco',
      en: 'Content on Hover or Focus',
      es: 'Contenido al Pasar el Puntero o Enfocar',
    },
  },
  { code: '2.1.1', level: 'A', names: { 'pt-BR': 'Teclado', en: 'Keyboard', es: 'Teclado' } },
  {
    code: '2.1.2',
    level: 'A',
    names: {
      'pt-BR': 'Sem Armadilha de Teclado',
      en: 'No Keyboard Trap',
      es: 'Sin Trampa para el Foco del Teclado',
    },
  },
  {
    code: '2.2.1',
    level: 'A',
    names: { 'pt-BR': 'Tempo Ajustável', en: 'Timing Adjustable', es: 'Tiempo Ajustable' },
  },
  {
    code: '2.2.2',
    level: 'A',
    names: {
      'pt-BR': 'Pausar, Parar, Ocultar',
      en: 'Pause, Stop, Hide',
      es: 'Pausar, Detener, Ocultar',
    },
  },
  {
    code: '2.3.3',
    level: 'AA',
    names: {
      'pt-BR': 'Animação a partir de Interações',
      en: 'Animation from Interactions',
      es: 'Animación a partir de Interacciones',
    },
  },
  {
    code: '2.4.1',
    level: 'A',
    names: { 'pt-BR': 'Ignorar Blocos', en: 'Bypass Blocks', es: 'Evitar Bloques' },
  },
  {
    code: '2.4.2',
    level: 'A',
    names: { 'pt-BR': 'Página com Título', en: 'Page Titled', es: 'Página Titulada' },
  },
  {
    code: '2.4.3',
    level: 'A',
    names: { 'pt-BR': 'Ordem do Foco', en: 'Focus Order', es: 'Orden del Foco' },
  },
  {
    code: '2.4.4',
    level: 'A',
    names: {
      'pt-BR': 'Finalidade do Link (Em Contexto)',
      en: 'Link Purpose (In Context)',
      es: 'Propósito de los Enlaces (En Contexto)',
    },
  },
  {
    code: '2.4.5',
    level: 'AA',
    names: { 'pt-BR': 'Várias Formas', en: 'Multiple Ways', es: 'Múltiples Vías' },
  },
  {
    code: '2.4.6',
    level: 'AA',
    names: {
      'pt-BR': 'Cabeçalhos e Rótulos',
      en: 'Headings and Labels',
      es: 'Encabezados y Etiquetas',
    },
  },
  {
    code: '2.4.7',
    level: 'AA',
    names: { 'pt-BR': 'Foco Visível', en: 'Focus Visible', es: 'Foco Visible' },
  },
  {
    code: '2.4.11',
    level: 'AA',
    names: {
      'pt-BR': 'Foco Não Obscurecido (Mínimo)',
      en: 'Focus Not Obscured (Minimum)',
      es: 'Foco No Ocultado (Mínimo)',
    },
  },
  {
    code: '2.5.1',
    level: 'A',
    names: { 'pt-BR': 'Gestos de Ponteiro', en: 'Pointer Gestures', es: 'Gestos del Puntero' },
  },
  {
    code: '2.5.2',
    level: 'A',
    names: {
      'pt-BR': 'Cancelamento de Ponteiro',
      en: 'Pointer Cancellation',
      es: 'Cancelación del Puntero',
    },
  },
  {
    code: '2.5.3',
    level: 'A',
    names: { 'pt-BR': 'Rótulo no Nome', en: 'Label in Name', es: 'Etiqueta en el Nombre' },
  },
  {
    code: '2.5.7',
    level: 'AA',
    names: {
      'pt-BR': 'Movimentos de Arrastar',
      en: 'Dragging Movements',
      es: 'Movimientos de Arrastre',
    },
  },
  {
    code: '2.5.8',
    level: 'AA',
    names: {
      'pt-BR': 'Tamanho do Alvo (Mínimo)',
      en: 'Target Size (Minimum)',
      es: 'Tamaño del Objetivo (Mínimo)',
    },
  },
  {
    code: '3.1.1',
    level: 'A',
    names: { 'pt-BR': 'Idioma da Página', en: 'Language of Page', es: 'Idioma de la Página' },
  },
  {
    code: '3.1.2',
    level: 'AA',
    names: { 'pt-BR': 'Idioma de Partes', en: 'Language of Parts', es: 'Idioma de las Partes' },
  },
  {
    code: '3.2.1',
    level: 'A',
    names: { 'pt-BR': 'Em Foco', en: 'On Focus', es: 'Al Recibir el Foco' },
  },
  {
    code: '3.2.2',
    level: 'A',
    names: { 'pt-BR': 'Em Entrada', en: 'On Input', es: 'Al Recibir Entradas' },
  },
  {
    code: '3.2.3',
    level: 'AA',
    names: {
      'pt-BR': 'Navegação Consistente',
      en: 'Consistent Navigation',
      es: 'Navegación Coherente',
    },
  },
  {
    code: '3.2.4',
    level: 'AA',
    names: {
      'pt-BR': 'Identificação Consistente',
      en: 'Consistent Identification',
      es: 'Identificación Coherente',
    },
  },
  {
    code: '3.2.6',
    level: 'A',
    names: { 'pt-BR': 'Ajuda Consistente', en: 'Consistent Help', es: 'Ayuda Coherente' },
  },
  {
    code: '3.3.1',
    level: 'A',
    names: {
      'pt-BR': 'Identificação de Erro',
      en: 'Error Identification',
      es: 'Identificación de Errores',
    },
  },
  {
    code: '3.3.2',
    level: 'A',
    names: {
      'pt-BR': 'Rótulos ou Instruções',
      en: 'Labels or Instructions',
      es: 'Etiquetas o Instrucciones',
    },
  },
  {
    code: '3.3.3',
    level: 'AA',
    names: { 'pt-BR': 'Sugestão de Erro', en: 'Error Suggestion', es: 'Sugerencias ante Errores' },
  },
  {
    code: '3.3.4',
    level: 'AA',
    names: {
      'pt-BR': 'Prevenção de Erros (Legal, Financeiro, Dados)',
      en: 'Error Prevention (Legal, Financial, Data)',
      es: 'Prevención de Errores (Legales, Financieros, Datos)',
    },
  },
  {
    code: '3.3.7',
    level: 'A',
    names: { 'pt-BR': 'Entrada Redundante', en: 'Redundant Entry', es: 'Entrada Redundante' },
  },
  {
    code: '3.3.8',
    level: 'AA',
    names: {
      'pt-BR': 'Autenticação Acessível (Mínimo)',
      en: 'Accessible Authentication (Minimum)',
      es: 'Autenticación Accesible (Mínimo)',
    },
  },
  {
    code: '4.1.2',
    level: 'A',
    names: {
      'pt-BR': 'Nome, Função e Valor',
      en: 'Name, Role, Value',
      es: 'Nombre, Función, Valor',
    },
  },
  {
    code: '4.1.3',
    level: 'AA',
    names: { 'pt-BR': 'Mensagens de Status', en: 'Status Messages', es: 'Mensajes de Estado' },
  },
];

const VPAT_AAA_CRITERIA: ReadonlyArray<VpatCriterionDefinition> = [
  {
    code: '1.3.6',
    level: 'AAA',
    names: {
      'pt-BR': 'Identificar Propósito',
      en: 'Identify Purpose',
      es: 'Identificar el Propósito',
    },
  },
  {
    code: '1.4.6',
    level: 'AAA',
    names: {
      'pt-BR': 'Contraste (Aprimorado)',
      en: 'Contrast (Enhanced)',
      es: 'Contraste (Mejorado)',
    },
  },
  {
    code: '2.2.6',
    level: 'AAA',
    names: {
      'pt-BR': 'Tempos Limite',
      en: 'Timeouts',
      es: 'Tiempos de Espera',
    },
  },
  {
    code: '2.4.10',
    level: 'AAA',
    names: { 'pt-BR': 'Cabeçalhos de Seção', en: 'Section Headings', es: 'Encabezados de Sección' },
  },
  {
    code: '2.4.13',
    level: 'AAA',
    names: {
      'pt-BR': 'Aparência do Foco',
      en: 'Focus Appearance',
      es: 'Apariencia del Foco',
    },
  },
  {
    code: '2.5.5',
    level: 'AAA',
    names: {
      'pt-BR': 'Tamanho do Alvo (Aprimorado)',
      en: 'Target Size (Enhanced)',
      es: 'Tamaño del Objetivo (Mejorado)',
    },
  },
  {
    code: '3.1.4',
    level: 'AAA',
    names: { 'pt-BR': 'Abreviações', en: 'Abbreviations', es: 'Abreviaturas' },
  },
  {
    code: '3.1.5',
    level: 'AAA',
    names: { 'pt-BR': 'Nível de Leitura', en: 'Reading Level', es: 'Nivel de Lectura' },
  },
  {
    code: '3.3.9',
    level: 'AAA',
    names: {
      'pt-BR': 'Autenticação Acessível (Aprimorado)',
      en: 'Accessible Authentication (Enhanced)',
      es: 'Autenticación Accesible (Mejorado)',
    },
  },
];

function sanitizeTableCell(text: string): string {
  return text.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim();
}

function resolveProfileCodeForCriterion(code: string, profile: ComplianceProfileId): string {
  if (profile === 'en-301-549') {
    return resolveEn301549Clause(code) || '-';
  }
  if (profile === 'rgaa-4.1') {
    return resolveRgaaCriterion(code) || '-';
  }
  return resolveEmagRecommendation(code) || '-';
}

function renderVpatCriteriaRows(
  report: AuditReport,
  criteria: ReadonlyArray<VpatCriterionDefinition>,
  strings: ReportI18nStrings,
  profile: ComplianceProfileId,
): string[] {
  const manualItems = report.manualChecklist || [];
  const rows: string[] = [];

  for (const def of criteria) {
    const matchingIssues = report.issues.filter((issue) => issue.wcagCriterion.includes(def.code));
    const errorCount = matchingIssues.filter((i) => i.severity === 'error').length;
    const warningCount = matchingIssues.filter((i) => i.severity === 'warning').length;
    const matchingManual = manualItems.filter((item) => item.wcagCriterion.includes(def.code));

    const hasManualFail = matchingManual.some((m) => m.status === 'fail');
    const hasManualPending = matchingManual.some((m) => m.status === 'pending');
    const allManualNotApp =
      matchingManual.length > 0 && matchingManual.every((m) => m.status === 'not-applicable');

    let supportLevel: string;
    if (errorCount > 0 || hasManualFail) {
      supportLevel = strings.vpatSupportNone;
    } else if (warningCount > 0) {
      supportLevel = strings.vpatSupportPartial;
    } else if (allManualNotApp) {
      supportLevel = strings.vpatSupportNa;
    } else if (hasManualPending) {
      supportLevel = strings.vpatSupportPending;
    } else {
      supportLevel = strings.vpatSupportFull;
    }

    const remarksParts: string[] = [];
    if (errorCount > 0 || warningCount > 0) {
      remarksParts.push(strings.vpatAutomatedPrefix(errorCount, warningCount));
    } else {
      remarksParts.push(strings.vpatNoAutomatedFail);
    }

    for (const m of matchingManual) {
      const noteText = m.notes ? ` (${m.notes})` : '';
      remarksParts.push(`Checklist [${m.status}]${noteText}`);
    }

    const profileRef = resolveProfileCodeForCriterion(def.code, profile);
    const localizedName = def.names[strings.locale] || def.names['pt-BR'];
    rows.push(
      `| ${def.code} ${sanitizeTableCell(localizedName)} | ${def.level} | ${sanitizeTableCell(profileRef)} | ${supportLevel} | ${sanitizeTableCell(remarksParts.join(' '))} |`,
    );
  }

  return rows;
}

function renderEn301549FunctionalPerformanceSection(
  report: AuditReport,
  strings: ReportI18nStrings,
): string[] {
  const summaries = summarizeImpactByEn301549Clause(report.issues);
  const locale = strings.locale;
  const rows = summaries.map((item) => {
    const meta = DISABILITY_GROUP_METADATA[item.group];
    const statement = `${meta.icon} ${meta.en301549Names[locale] || meta.en301549Names['pt-BR']}`;
    let supportLevel: string;
    if (item.blocksCount > 0 && item.errorCount > 0) {
      supportLevel = strings.vpatSupportNone;
    } else if (item.totalCount > 0) {
      supportLevel = strings.vpatSupportPartial;
    } else {
      supportLevel = strings.vpatSupportFull;
    }

    let remarks: string;
    if (item.totalCount === 0) {
      remarks = strings.vpatNoAutomatedFail;
    } else {
      const breakdown =
        `${formatIntensityLabel('blocks', locale)}: ${item.blocksCount}, ` +
        `${formatIntensityLabel('hinders', locale)}: ${item.hindersCount}, ` +
        `${formatIntensityLabel('inconveniences', locale)}: ${item.inconveniencesCount}`;
      const techs = item.assistiveTechnologies
        .map((t) => formatAssistiveTechLabel(t, locale))
        .join(', ');
      const rules = item.topRuleIds.map((r) => `\`${r}\``).join(', ');
      remarks = `${breakdown}. Rules: ${rules}.${techs ? ` AT: ${techs}.` : ''}`;
    }

    return `| ${sanitizeTableCell(statement)} | ${supportLevel} | ${sanitizeTableCell(remarks)} |`;
  });

  return [
    '',
    `## ${strings.vpatEnClause4Heading}`,
    '',
    `| ${strings.vpatEnClause4ColStatement} | ${strings.vpatColSupport} | ${strings.vpatEnClause4ColImpact} |`,
    '| --- | --- | --- |',
    ...rows,
  ];
}

/**
 * Gera um Relatório de Conformidade de Acessibilidade (ACR / VPAT 2.5) em Markdown,
 * com suporte multilíngue (`pt-BR`, `en`, `es`), perfis (`eMAG 3.1`, `EN 301 549`, `RGAA 4.1`),
 * Declarações de Desempenho Funcional EN 301 549 Cláusula 4 (4.2.1–4.2.11) e seção AAA seletiva.
 */
export function serializeReportToVpatMarkdown(
  report: AuditReport,
  productName?: string,
  options: ReportExportOptions = {},
): string {
  const strings = getReportI18n(options.locale);
  const profile: ComplianceProfileId = options.profile ?? 'emag-3.1';
  const profileCol = getProfileColumnHeading(profile, strings.locale);
  const scoreSummary =
    report.summary.accessibilityScore ?? calculateAccessibilityScore(report.issues);
  const title = productName?.trim() || report.pageTitle || 'Aplicação Web Auditada';
  const gradeLabel =
    strings.locale === 'pt-BR' ? `Conceito ${scoreSummary.grade}` : `Grade ${scoreSummary.grade}`;

  const lines: string[] = [
    `# ${strings.vpatTitlePrefix} — ${title}`,
    '',
    `- **${strings.vpatAuditedUrl}:** ${report.url || '(n/a)'}`,
    `- **${strings.vpatAuditDate}:** ${report.auditedAtIso}`,
    `- **${strings.vpatDocLang}:** ${report.documentLang}`,
    `- **${strings.vpatScore}:** ${scoreSummary.score}/100 (${gradeLabel})`,
    `- **${strings.vpatAutomatedSummary}:** ${report.summary.errorCount} ${strings.sevError.toLowerCase()}(s), ${report.summary.warningCount} ${strings.sevWarning.toLowerCase()}(s)`,
    '',
    `## ${strings.vpatTableHeading}`,
    '',
    `| ${strings.vpatColCriterion} | ${strings.vpatColLevel} | ${profileCol} | ${strings.vpatColSupport} | ${strings.vpatColRemarks} |`,
    '| --- | --- | --- | --- | --- |',
    ...renderVpatCriteriaRows(report, VPAT_CRITERIA, strings, profile),
  ];

  const hasAaaIssues = report.issues.some((i) => i.wcagLevel === 'AAA');
  if (options.includeAAA || profile === 'wcag22-aaa' || hasAaaIssues) {
    lines.push(
      '',
      `## ${strings.vpatAaaTableHeading}`,
      '',
      `| ${strings.vpatColCriterion} | ${strings.vpatColLevel} | ${profileCol} | ${strings.vpatColSupport} | ${strings.vpatColRemarks} |`,
      '| --- | --- | --- | --- | --- |',
      ...renderVpatCriteriaRows(report, VPAT_AAA_CRITERIA, strings, profile),
    );
  }

  lines.push(...renderEn301549FunctionalPerformanceSection(report, strings));
  lines.push('');
  return lines.join('\n');
}
