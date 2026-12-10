import { calculateAccessibilityScore } from '../analyzers/audit-score';
import { resolveEmagRecommendation } from '../analyzers/emag-mapping';
import { AuditReport, WcagLevel } from '../types/audit';

interface VpatCriterionDefinition {
  code: string;
  name: string;
  level: WcagLevel;
}

const VPAT_CRITERIA: ReadonlyArray<VpatCriterionDefinition> = [
  { code: '1.1.1', name: 'Conteúdo Não Textual', level: 'A' },
  { code: '1.2.1', name: 'Apenas Áudio e Apenas Vídeo', level: 'A' },
  { code: '1.2.2', name: 'Legendas (Pré-gravado)', level: 'A' },
  { code: '1.3.1', name: 'Informações e Relações', level: 'A' },
  { code: '1.3.2', name: 'Sequência Significativa', level: 'A' },
  { code: '1.3.3', name: 'Características Sensoriais', level: 'A' },
  { code: '1.3.4', name: 'Orientação', level: 'AA' },
  { code: '1.3.5', name: 'Identificar Propósito da Entrada', level: 'AA' },
  { code: '1.4.1', name: 'Uso da Cor', level: 'A' },
  { code: '1.4.2', name: 'Controle de Áudio', level: 'A' },
  { code: '1.4.3', name: 'Contraste (Mínimo)', level: 'AA' },
  { code: '1.4.4', name: 'Redimensionar Texto', level: 'AA' },
  { code: '1.4.5', name: 'Imagens de Texto', level: 'AA' },
  { code: '1.4.10', name: 'Refluxo', level: 'AA' },
  { code: '1.4.11', name: 'Contraste Não Textual', level: 'AA' },
  { code: '1.4.12', name: 'Espaçamento de Texto', level: 'AA' },
  { code: '1.4.13', name: 'Conteúdo em Hover ou Foco', level: 'AA' },
  { code: '2.1.1', name: 'Teclado', level: 'A' },
  { code: '2.1.2', name: 'Sem Armadilha de Teclado', level: 'A' },
  { code: '2.2.1', name: 'Tempo Ajustável', level: 'A' },
  { code: '2.2.2', name: 'Pausar, Parar, Ocultar', level: 'A' },
  { code: '2.3.3', name: 'Animação a partir de Interações', level: 'AA' },
  { code: '2.4.1', name: 'Ignorar Blocos', level: 'A' },
  { code: '2.4.2', name: 'Página com Título', level: 'A' },
  { code: '2.4.3', name: 'Ordem do Foco', level: 'A' },
  { code: '2.4.4', name: 'Finalidade do Link (Em Contexto)', level: 'A' },
  { code: '2.4.5', name: 'Várias Formas', level: 'AA' },
  { code: '2.4.6', name: 'Cabeçalhos e Rótulos', level: 'AA' },
  { code: '2.4.7', name: 'Foco Visível', level: 'AA' },
  { code: '2.4.11', name: 'Foco Não Obscurecido (Mínimo)', level: 'AA' },
  { code: '2.5.1', name: 'Gestos de Ponteiro', level: 'A' },
  { code: '2.5.2', name: 'Cancelamento de Ponteiro', level: 'A' },
  { code: '2.5.3', name: 'Rótulo no Nome', level: 'A' },
  { code: '2.5.7', name: 'Movimentos de Arrastar', level: 'AA' },
  { code: '2.5.8', name: 'Tamanho do Alvo (Mínimo)', level: 'AA' },
  { code: '3.1.1', name: 'Idioma da Página', level: 'A' },
  { code: '3.1.2', name: 'Idioma de Partes', level: 'AA' },
  { code: '3.2.1', name: 'Em Foco', level: 'A' },
  { code: '3.2.2', name: 'Em Entrada', level: 'A' },
  { code: '3.2.3', name: 'Navegação Consistente', level: 'AA' },
  { code: '3.2.4', name: 'Identificação Consistente', level: 'AA' },
  { code: '3.2.6', name: 'Ajuda Consistente', level: 'A' },
  { code: '3.3.1', name: 'Identificação de Erro', level: 'A' },
  { code: '3.3.2', name: 'Rótulos ou Instruções', level: 'A' },
  { code: '3.3.3', name: 'Sugestão de Erro', level: 'AA' },
  { code: '3.3.4', name: 'Prevenção de Erros (Legal, Financeiro, Dados)', level: 'AA' },
  { code: '3.3.7', name: 'Entrada Redundante', level: 'A' },
  { code: '3.3.8', name: 'Autenticação Acessível (Mínimo)', level: 'AA' },
  { code: '4.1.2', name: 'Nome, Função e Valor', level: 'A' },
  { code: '4.1.3', name: 'Mensagens de Status', level: 'AA' },
];

function sanitizeTableCell(text: string): string {
  return text.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').trim();
}

/**
 * Gera um Relatório de Conformidade de Acessibilidade (ACR / VPAT 2.5) em Markdown,
 * consolidando critérios WCAG 2.2 (A/AA), referências eMAG 3.1 e observações do checklist manual.
 */
export function serializeReportToVpatMarkdown(report: AuditReport, productName?: string): string {
  const scoreSummary =
    report.summary.accessibilityScore ?? calculateAccessibilityScore(report.issues);
  const title = productName?.trim() || report.pageTitle || 'Aplicação Web Auditada';
  const manualItems = report.manualChecklist || [];

  const lines: string[] = [
    `# Relatório de Conformidade de Acessibilidade (VPAT 2.5 / ACR) — ${title}`,
    '',
    `- **URL auditada:** ${report.url || '(não informada)'}`,
    `- **Data da auditoria:** ${report.auditedAtIso}`,
    `- **Idioma do documento:** ${report.documentLang}`,
    `- **Pontuação geral:** ${scoreSummary.score}/100 (Conceito ${scoreSummary.grade})`,
    `- **Resumo automatizado:** ${report.summary.errorCount} erro(s), ${report.summary.warningCount} aviso(s)`,
    '',
    '## Tabela de Conformidade WCAG 2.2 (Níveis A e AA) + eMAG 3.1',
    '',
    '| Critério WCAG | Nível | eMAG 3.1 | Nível de Suporte | Observações e Evidências |',
    '| --- | --- | --- | --- | --- |',
  ];

  for (const def of VPAT_CRITERIA) {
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
      supportLevel = 'Não Suporta';
    } else if (warningCount > 0) {
      supportLevel = 'Suporta Parcialmente';
    } else if (allManualNotApp) {
      supportLevel = 'Não Aplicável';
    } else if (hasManualPending) {
      supportLevel = 'Não Avaliado (Revisão Manual Pendente)';
    } else {
      supportLevel = 'Suporta';
    }

    const remarksParts: string[] = [];
    if (errorCount > 0 || warningCount > 0) {
      remarksParts.push(`Automatizado: ${errorCount} erro(s), ${warningCount} aviso(s).`);
    } else {
      remarksParts.push('Nenhuma falha automatizada detectada.');
    }

    for (const m of matchingManual) {
      const noteText = m.notes ? ` (${m.notes})` : '';
      remarksParts.push(`Checklist [${m.status}]${noteText}`);
    }

    const emag = resolveEmagRecommendation(def.code) || '-';
    lines.push(
      `| ${def.code} ${sanitizeTableCell(def.name)} | ${def.level} | ${sanitizeTableCell(emag)} | ${supportLevel} | ${sanitizeTableCell(remarksParts.join(' '))} |`,
    );
  }

  lines.push('');
  return lines.join('\n');
}
