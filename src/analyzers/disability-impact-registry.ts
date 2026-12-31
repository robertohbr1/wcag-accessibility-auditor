import {
  AssistiveTechnologyId,
  AuditCategory,
  AuditIssue,
  DisabilityGroupImpactEntry,
  DisabilityImpactGroup,
  En301549ClauseSummary,
  RuleUserImpactProfile,
} from '../types/audit';
import {
  ALL_DISABILITY_GROUPS,
  DISABILITY_GROUP_METADATA,
  makeImpact,
} from './disability-impact-metadata';
import { KEYBOARD_INTERACTION_IMPACT_MAP } from './disability-impact/keyboard-and-interaction';
import { CONTRAST_VISUAL_IMPACT_MAP } from './disability-impact/contrast-and-visual';
import { SEMANTICS_FORMS_MEDIA_IMPACT_MAP } from './disability-impact/semantics-forms-and-media';
import { PORTAL_WIDGETS_DATAGRID_IMPACT_MAP } from './disability-impact/portal-widgets-and-datagrid';
import { DOCUMENTS_AND_LANGUAGE_IMPACT_MAP } from './disability-impact/documents-and-language';
import { USABILITY_AND_V9_IMPACT_MAP } from './disability-impact/usability-and-v9';
import { SECURITY_AND_V11_IMPACT_MAP } from './disability-impact/security-and-v11';
import { V12_IMPACT_MAP } from './disability-impact/v12-impact';
import { V13_IMPACT_MAP } from './disability-impact/v13-impact';
import { V14_IMPACT_MAP } from './disability-impact/v14-impact';
import { V15_IMPACT_MAP } from './disability-impact/v15-impact';
import { V16_IMPACT_MAP } from './disability-impact/v16-impact';
import { V17_IMPACT_MAP } from './disability-impact/v17-impact';

/**
 * Registro central unificado com o mapeamento explícito de deficiências (EN 301 549 4.2),
 * tecnologias assistivas e descrição de impacto humano para 100% das regras do catálogo.
 */
export const RULE_DISABILITY_IMPACT_MAP: Readonly<Record<string, RuleUserImpactProfile>> = {
  ...KEYBOARD_INTERACTION_IMPACT_MAP,
  ...CONTRAST_VISUAL_IMPACT_MAP,
  ...SEMANTICS_FORMS_MEDIA_IMPACT_MAP,
  ...PORTAL_WIDGETS_DATAGRID_IMPACT_MAP,
  ...DOCUMENTS_AND_LANGUAGE_IMPACT_MAP,
  ...USABILITY_AND_V9_IMPACT_MAP,
  ...SECURITY_AND_V11_IMPACT_MAP,
  ...V12_IMPACT_MAP,
  ...V13_IMPACT_MAP,
  ...V14_IMPACT_MAP,
  ...V15_IMPACT_MAP,
  ...V16_IMPACT_MAP,
  ...V17_IMPACT_MAP,
};

/**
 * Consulta estrita do mapeamento explícito de impacto por `ruleId` (sem fallback heurístico).
 * Útil para testes de proteção que garantem cobertura de 100% das regras do catálogo.
 */
export function getExplicitRuleImpact(ruleId: string): RuleUserImpactProfile | undefined {
  return RULE_DISABILITY_IMPACT_MAP[ruleId];
}

function resolveConservativeFallbackImpact(
  wcagCriterion = '',
  category: AuditCategory = 'screen-reader',
): RuleUserImpactProfile {
  const code = wcagCriterion.match(/\b(\d+\.\d+\.\d+)\b/)?.[1] || '';

  if (code === '2.3.1' || code === '2.3.3') {
    return makeImpact(
      [['photosensitive-vestibular', 'blocks']],
      ['reduced-motion-os'],
      'Estímulos visuais rápidos ou em movimento podem desencadear desconforto vestibular ou crises fotossensíveis.',
    );
  }
  if (code.startsWith('1.2.') || code === '1.4.2') {
    return makeImpact(
      [
        ['deaf-hard-of-hearing', 'blocks'],
        ['limited-hearing', 'hinders'],
      ],
      ['captions-transcript'],
      'Conteúdo de áudio ou vídeo sem alternativa textual/controle prejudica pessoas surdas ou com perda auditiva.',
    );
  }
  if (category === 'contrast' || code.startsWith('1.4.')) {
    return makeImpact(
      [
        ['low-vision', 'hinders'],
        ['color-blind', 'hinders'],
      ],
      ['screen-magnifier', 'high-contrast-mode'],
      'Barreiras visuais de contraste, cor ou ampliação dificultam a leitura para pessoas com baixa visão ou daltonismo.',
    );
  }
  if (category === 'keyboard' || code.startsWith('2.1.') || code.startsWith('2.5.')) {
    return makeImpact(
      [
        ['keyboard-motor', 'hinders'],
        ['limited-reach', 'inconveniences'],
      ],
      ['keyboard-only', 'switch-control'],
      'Interações dependentes de ponteiro ou foco inadequado dificultam o uso por teclado ou dispositivos adaptados.',
    );
  }
  if (category === 'plain-language' || code.startsWith('3.')) {
    return makeImpact(
      [
        ['cognitive-dyslexia', 'hinders'],
        ['blind-screen-reader', 'inconveniences'],
      ],
      ['reading-assistant', 'screen-reader'],
      'Falhas de clareza, previsibilidade ou ajuda aumentam a carga cognitiva e o risco de erros.',
    );
  }
  return makeImpact(
    [['blind-screen-reader', 'hinders']],
    ['screen-reader'],
    'A falha prejudica a exposição semântica correta para leitores de tela e tecnologias assistivas.',
  );
}

/**
 * Resolve o perfil de impacto humano de uma regra: sempre usa o mapa explícito do catálogo e
 * recorre ao fallback conservador apenas para regras externas (ex.: axe-core/customizadas).
 */
export function resolveRuleUserImpact(
  ruleId: string,
  wcagCriterion = '',
  category: AuditCategory = 'screen-reader',
): RuleUserImpactProfile {
  const explicit = RULE_DISABILITY_IMPACT_MAP[ruleId];
  if (explicit) {
    return explicit;
  }
  return resolveConservativeFallbackImpact(wcagCriterion, category);
}

/**
 * Enriquece um `AuditIssue` com os campos de impacto humano (`affectedDisabilities`,
 * `assistiveTechnologies`, `userImpactSummary`) preservando valores já definidos.
 */
export function enrichIssueWithDisabilityImpact(issue: AuditIssue): AuditIssue {
  const profile = resolveRuleUserImpact(issue.ruleId, issue.wcagCriterion, issue.category);
  return {
    ...issue,
    affectedDisabilities: issue.affectedDisabilities ?? profile.affectedUsers,
    assistiveTechnologies: issue.assistiveTechnologies ?? profile.assistiveTechnologies,
    userImpactSummary: issue.userImpactSummary ?? profile.howItAffects,
  };
}

/**
 * Consolida os problemas encontrados nas 11 categorias de desempenho funcional da norma
 * EN 301 549 Cláusula 4.2 (4.2.1 a 4.2.11), ordenadas por código da cláusula.
 */
export function summarizeImpactByEn301549Clause(issues: AuditIssue[]): En301549ClauseSummary[] {
  const accumulators = new Map<
    DisabilityImpactGroup,
    {
      blocksCount: number;
      hindersCount: number;
      inconveniencesCount: number;
      errorCount: number;
      warningCount: number;
      ruleCounts: Map<string, number>;
      techs: Set<AssistiveTechnologyId>;
    }
  >();

  for (const grp of ALL_DISABILITY_GROUPS) {
    accumulators.set(grp, {
      blocksCount: 0,
      hindersCount: 0,
      inconveniencesCount: 0,
      errorCount: 0,
      warningCount: 0,
      ruleCounts: new Map<string, number>(),
      techs: new Set<AssistiveTechnologyId>(),
    });
  }

  for (const issue of issues) {
    const resolved = resolveRuleUserImpact(issue.ruleId, issue.wcagCriterion, issue.category);
    const entries: DisabilityGroupImpactEntry[] =
      issue.affectedDisabilities ?? resolved.affectedUsers;
    const techs: AssistiveTechnologyId[] =
      issue.assistiveTechnologies ?? resolved.assistiveTechnologies;

    for (const entry of entries) {
      const acc = accumulators.get(entry.group);
      if (!acc) {
        continue;
      }
      if (entry.intensity === 'blocks') {
        acc.blocksCount += 1;
      } else if (entry.intensity === 'hinders') {
        acc.hindersCount += 1;
      } else {
        acc.inconveniencesCount += 1;
      }
      if (issue.severity === 'error') {
        acc.errorCount += 1;
      } else {
        acc.warningCount += 1;
      }
      acc.ruleCounts.set(issue.ruleId, (acc.ruleCounts.get(issue.ruleId) || 0) + 1);
      for (const tech of techs) {
        acc.techs.add(tech);
      }
    }
  }

  return ALL_DISABILITY_GROUPS.map((group) => {
    const acc = accumulators.get(group)!;
    const topRuleIds = Array.from(acc.ruleCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([ruleId]) => ruleId);

    return {
      clause: DISABILITY_GROUP_METADATA[group].en301549Code,
      group,
      blocksCount: acc.blocksCount,
      hindersCount: acc.hindersCount,
      inconveniencesCount: acc.inconveniencesCount,
      totalCount: acc.blocksCount + acc.hindersCount + acc.inconveniencesCount,
      errorCount: acc.errorCount,
      warningCount: acc.warningCount,
      topRuleIds,
      assistiveTechnologies: Array.from(acc.techs),
    };
  });
}
