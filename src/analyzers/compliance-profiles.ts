import { AuditIssue, ComplianceProfileId } from '../types/audit';

export const COMPLIANCE_PROFILE_LABELS: Readonly<Record<ComplianceProfileId, string>> = {
  'wcag22-aa': 'WCAG 2.2 (Níveis A e AA)',
  'wcag22-aaa': 'WCAG 2.2 (Níveis A, AA e AAA)',
  'emag-3.1': 'eMAG 3.1 (Governo Brasileiro)',
  'en-301-549': 'EN 301 549 v3.2.1 (União Europeia)',
  'rgaa-4.1': 'RGAA 4.1.2 (França)',
};

const WCAG_TO_EN301549_MAP: Readonly<Record<string, string>> = {
  '1.1.1': 'EN 301 549 9.1.1.1 Non-text content',
  '1.2.1': 'EN 301 549 9.1.2.1 Audio-only and video-only',
  '1.2.2': 'EN 301 549 9.1.2.2 Captions (prerecorded)',
  '1.2.3': 'EN 301 549 9.1.2.3 Audio description or media alternative',
  '1.2.4': 'EN 301 549 9.1.2.4 Captions (live)',
  '1.2.5': 'EN 301 549 9.1.2.5 Audio description (prerecorded)',
  '1.2.6': 'EN 301 549 9.1.2.6 Sign language (prerecorded - AAA)',
  '1.3.1': 'EN 301 549 9.1.3.1 Info and relationships',
  '1.3.2': 'EN 301 549 9.1.3.2 Meaningful sequence',
  '1.3.3': 'EN 301 549 9.1.3.3 Sensory characteristics',
  '1.3.4': 'EN 301 549 9.1.3.4 Orientation',
  '1.3.5': 'EN 301 549 9.1.3.5 Identify input purpose',
  '1.3.6': 'EN 301 549 9.1.3.6 Identify purpose (AAA)',
  '1.4.1': 'EN 301 549 9.1.4.1 Use of colour',
  '1.4.2': 'EN 301 549 9.1.4.2 Audio control',
  '1.4.3': 'EN 301 549 9.1.4.3 Contrast (minimum)',
  '1.4.4': 'EN 301 549 9.1.4.4 Resize text',
  '1.4.5': 'EN 301 549 9.1.4.5 Images of text',
  '1.4.6': 'EN 301 549 9.1.4.6 Contrast (enhanced - AAA)',
  '1.4.7': 'EN 301 549 9.1.4.7 Low or no background audio (AAA)',
  '1.4.8': 'EN 301 549 9.1.4.8 Visual presentation (AAA)',
  '1.4.10': 'EN 301 549 9.1.4.10 Reflow',
  '1.4.11': 'EN 301 549 9.1.4.11 Non-text contrast',
  '1.4.12': 'EN 301 549 9.1.4.12 Text spacing',
  '1.4.13': 'EN 301 549 9.1.4.13 Content on hover or focus',
  '2.1.1': 'EN 301 549 9.2.1.1 Keyboard',
  '2.1.2': 'EN 301 549 9.2.1.2 No keyboard trap',
  '2.1.4': 'EN 301 549 9.2.1.4 Character key shortcuts',
  '2.2.1': 'EN 301 549 9.2.2.1 Timing adjustable',
  '2.2.2': 'EN 301 549 9.2.2.2 Pause, stop, hide',
  '2.2.4': 'EN 301 549 9.2.2.4 Interruptions (AAA)',
  '2.2.5': 'EN 301 549 9.2.2.5 Re-authenticating (AAA)',
  '2.2.6': 'EN 301 549 9.2.2.6 Timeouts (AAA)',
  '2.3.1': 'EN 301 549 9.2.3.1 Three flashes or below threshold',
  '2.3.3': 'EN 301 549 9.2.3.3 Animation from interactions',
  '2.4.1': 'EN 301 549 9.2.4.1 Bypass blocks',
  '2.4.2': 'EN 301 549 9.2.4.2 Page titled',
  '2.4.3': 'EN 301 549 9.2.4.3 Focus order',
  '2.4.4': 'EN 301 549 9.2.4.4 Link purpose (in context)',
  '2.4.5': 'EN 301 549 9.2.4.5 Multiple ways',
  '2.4.6': 'EN 301 549 9.2.4.6 Headings and labels',
  '2.4.7': 'EN 301 549 9.2.4.7 Focus visible',
  '2.4.8': 'EN 301 549 9.2.4.8 Location (AAA)',
  '2.4.9': 'EN 301 549 9.2.4.9 Link purpose (link only - AAA)',
  '2.4.10': 'EN 301 549 9.2.4.10 Section headings (AAA)',
  '2.4.11': 'EN 301 549 9.2.4.11 Focus not obscured (WCAG 2.2)',
  '2.4.12': 'EN 301 549 9.2.4.12 Focus not obscured (enhanced - AAA)',
  '2.4.13': 'EN 301 549 9.2.4.13 Focus appearance (AAA)',
  '2.5.1': 'EN 301 549 9.2.5.1 Pointer gestures',
  '2.5.2': 'EN 301 549 9.2.5.2 Pointer cancellation',
  '2.5.3': 'EN 301 549 9.2.5.3 Label in name',
  '2.5.4': 'EN 301 549 9.2.5.4 Motion actuation',
  '2.5.5': 'EN 301 549 9.2.5.5 Target size (enhanced - AAA)',
  '2.5.6': 'EN 301 549 9.2.5.6 Concurrent input mechanisms (AAA)',
  '2.5.7': 'EN 301 549 9.2.5.7 Dragging movements (WCAG 2.2)',
  '2.5.8': 'EN 301 549 9.2.5.8 Target size (minimum - WCAG 2.2)',
  '3.1.1': 'EN 301 549 9.3.1.1 Language of page',
  '3.1.2': 'EN 301 549 9.3.1.2 Language of parts',
  '3.1.3': 'EN 301 549 9.3.1.3 Unusual words (AAA)',
  '3.1.4': 'EN 301 549 9.3.1.4 Abbreviations (AAA)',
  '3.1.5': 'EN 301 549 9.3.1.5 Reading level (AAA)',
  '3.2.1': 'EN 301 549 9.3.2.1 On focus',
  '3.2.2': 'EN 301 549 9.3.2.2 On input',
  '3.2.3': 'EN 301 549 9.3.2.3 Consistent navigation',
  '3.2.4': 'EN 301 549 9.3.2.4 Consistent identification',
  '3.2.5': 'EN 301 549 9.3.2.5 Change on request',
  '3.2.6': 'EN 301 549 9.3.2.6 Consistent help (WCAG 2.2)',
  '3.3.1': 'EN 301 549 9.3.3.1 Error identification',
  '3.3.2': 'EN 301 549 9.3.3.2 Labels or instructions',
  '3.3.3': 'EN 301 549 9.3.3.3 Error suggestion',
  '3.3.4': 'EN 301 549 9.3.3.4 Error prevention',
  '3.3.5': 'EN 301 549 9.3.3.5 Help (AAA)',
  '3.3.7': 'EN 301 549 9.3.3.7 Redundant entry (WCAG 2.2)',
  '3.3.8': 'EN 301 549 9.3.3.8 Accessible authentication (WCAG 2.2)',
  '3.3.9': 'EN 301 549 9.3.3.9 Accessible authentication (enhanced - AAA)',
  '4.1.2': 'EN 301 549 9.4.1.2 Name, role, value',
  '4.1.3': 'EN 301 549 9.4.1.3 Status messages',
};

const PDF_RULE_TO_EN301549: Readonly<Record<string, string>> = {
  'pdf-untagged-structure': 'EN 301 549 10.1.3.1 Info and relationships (Non-web docs)',
  'pdf-lang-missing': 'EN 301 549 10.3.1.1 Language of document (Non-web docs)',
  'pdf-title-missing': 'EN 301 549 10.2.4.2 Document titled (Non-web docs)',
  'pdf-ua-identifier-missing': 'EN 301 549 10.4.1.2 PDF/UA conformance',
  'pdf-figure-alt-missing': 'EN 301 549 10.1.1.1 Non-text content (Non-web docs)',
  'pdf-scanned-no-text-layer': 'EN 301 549 10.1.4.5 Images of text (Non-web docs)',
  'pdf-bookmarks-missing': 'EN 301 549 10.2.4.5 Multiple ways (Non-web docs)',
  'pdf-accessibility-permission-blocked': 'EN 301 549 10.4.1.2 Assistive access permissions',
  'office-title-missing': 'EN 301 549 10.2.4.2 Document titled (Non-web docs)',
  'office-lang-missing': 'EN 301 549 10.3.1.1 Language of document (Non-web docs)',
  'office-image-alt-missing': 'EN 301 549 10.1.1.1 Non-text content (Non-web docs)',
  'office-docx-headings-missing': 'EN 301 549 10.1.3.1 Info and relationships (Non-web docs)',
  'office-docx-table-header-missing': 'EN 301 549 10.1.3.1 Info and relationships (Non-web docs)',
  'office-generic-link-text': 'EN 301 549 10.2.4.4 Link purpose (Non-web docs)',
  'office-pptx-slide-title-missing': 'EN 301 549 10.2.4.2 Slide titled (Non-web docs)',
  'office-xlsx-generic-sheet-name': 'EN 301 549 10.2.4.2 Sheet titled (Non-web docs)',
  'office-xlsx-merged-cells': 'EN 301 549 10.1.3.1 Info and relationships (Non-web docs)',
};

const WCAG_TO_RGAA_MAP: Readonly<Record<string, string>> = {
  '1.1.1': 'RGAA 1.1 Alternative textuelle',
  '1.2.1': 'RGAA 4.1 Média temporel (transcription)',
  '1.2.2': 'RGAA 4.3 Sous-titres synchronisés',
  '1.2.3': 'RGAA 4.5 Audiodescription',
  '1.2.4': 'RGAA 4.3+ Sous-titres en direct',
  '1.2.5': 'RGAA 4.6 Audiodescription synchronisée',
  '1.2.6': 'RGAA 4.5+ Langue des signes (AAA)',
  '1.3.1': 'RGAA 9.1 / 5.1 / 11.1 Structuration et relations',
  '1.3.2': 'RGAA 10.3 Ordre de lecture cohérent',
  '1.3.3': 'RGAA 10.9 Information par forme/taille/position',
  '1.3.4': 'RGAA 13.9 Orientation portrait et paysage',
  '1.3.5': 'RGAA 11.13 Finalité de saisie (autocomplete)',
  '1.3.6': 'RGAA 9.1+ Identification de finalité (AAA)',
  '1.4.1': 'RGAA 3.1 Information par la couleur',
  '1.4.2': 'RGAA 4.10 Son déclenché automatiquement',
  '1.4.3': 'RGAA 3.2 Contraste des textes',
  '1.4.4': 'RGAA 10.4 Agrandissement des caractères',
  '1.4.5': 'RGAA 1.8 Image de texte',
  '1.4.6': 'RGAA 3.2+ Contraste renforcé (AAA)',
  '1.4.7': 'RGAA 4.10+ Son d’arrière-plan (AAA)',
  '1.4.8': 'RGAA 10.10 Présentation visuelle (AAA)',
  '1.4.10': 'RGAA 10.11 Reflow sans défilement horizontal',
  '1.4.11': 'RGAA 3.3 Contraste des composants graphiques',
  '1.4.12': 'RGAA 10.12 Espacement du texte',
  '1.4.13': 'RGAA 10.13 Contenus au survol ou au focus',
  '2.1.1': 'RGAA 7.3 Contrôle au clavier',
  '2.1.2': 'RGAA 7.3 Absence de piège au clavier',
  '2.1.4': 'RGAA 7.3+ Raccourcis clavier à une touche',
  '2.2.1': 'RGAA 13.1 Limite de temps contrôlable',
  '2.2.2': 'RGAA 13.8 Contenu en mouvement contrôlable',
  '2.2.4': 'RGAA 13.1+ Interruptions contrôlables (AAA)',
  '2.2.5': 'RGAA 13.1+ Ré-authentification (AAA)',
  '2.2.6': 'RGAA 13.1+ Avertissement d’expiration (AAA)',
  '2.3.1': 'RGAA 13.7 Flashs lumineux contrôlés',
  '2.3.3': 'RGAA 13.8+ Animation déclenchée par interaction',
  '2.4.1': 'RGAA 12.7 Liens d’évitement et zones repères',
  '2.4.2': 'RGAA 8.5 Titre de page pertinent',
  '2.4.3': 'RGAA 12.8 Ordre de tabulation cohérent',
  '2.4.4': 'RGAA 6.1 / 6.2 Intitulé de lien explicite',
  '2.4.5': 'RGAA 12.1 Systèmes de navigation multiples',
  '2.4.6': 'RGAA 9.1 / 11.2 Titres et étiquettes pertinents',
  '2.4.7': 'RGAA 10.7 Visibilité de la prise de focus',
  '2.4.8': 'RGAA 12.1+ Fil d’Ariane / Localisation (AAA)',
  '2.4.9': 'RGAA 6.1+ Intitulé de lien autonome (AAA)',
  '2.4.10': 'RGAA 9.1+ Titres de section (AAA)',
  '2.4.11': 'RGAA 10.7+ Focus non masqué (WCAG 2.2)',
  '2.4.12': 'RGAA 10.7+ Focus totalement visible (AAA)',
  '2.4.13': 'RGAA 10.7+ Apparence du focus (AAA)',
  '2.5.1': 'RGAA 13.11 Gestes complexes avec alternative',
  '2.5.2': 'RGAA 13.12 Annulation au relâchement du pointeur',
  '2.5.3': 'RGAA 11.1+ Étiquette visible dans le nom accessible',
  '2.5.4': 'RGAA 13.11+ Activation par mouvement avec alternative',
  '2.5.5': 'RGAA 13.13+ Taille de cible 44px (AAA)',
  '2.5.6': 'RGAA 13.11+ Modalités de saisie concurrentes (AAA)',
  '2.5.7': 'RGAA 13.11+ Alternative au glisser-déposer',
  '2.5.8': 'RGAA 13.13 Taille minimale de cible (WCAG 2.2)',
  '3.1.1': 'RGAA 8.3 Langue par défaut définie',
  '3.1.2': 'RGAA 8.7 Changement de langue signalé',
  '3.1.3': 'RGAA 13.6+ Mots inhabituels (AAA)',
  '3.1.4': 'RGAA 13.6+ Sigles et abréviations (AAA)',
  '3.1.5': 'RGAA 13.6+ Niveau de lecture (AAA)',
  '3.2.1': 'RGAA 7.4 Changement de contexte à la prise de focus',
  '3.2.2': 'RGAA 7.4 Changement de contexte à la saisie',
  '3.2.3': 'RGAA 12.2 Navigation cohérente',
  '3.2.4': 'RGAA 12.3 Identification cohérente',
  '3.2.5': 'RGAA 13.2 Ouverture de nouvelle fenêtre annoncée',
  '3.2.6': 'RGAA 12.11 Aide cohérente (WCAG 2.2)',
  '3.3.1': 'RGAA 11.10 Contrôle de saisie et erreurs identifiées',
  '3.3.2': 'RGAA 11.1 / 11.10 Étiquettes et aides à la saisie',
  '3.3.3': 'RGAA 11.11 Suggestion de correction d’erreur',
  '3.3.4': 'RGAA 11.12 Prévention des erreurs critiques',
  '3.3.5': 'RGAA 11.10+ Aide contextuelle (AAA)',
  '3.3.7': 'RGAA 11.14+ Saisie redondante évitée (WCAG 2.2)',
  '3.3.8': 'RGAA 11.15+ Authentification accessible (WCAG 2.2)',
  '3.3.9': 'RGAA 11.15+ Authentification sans test cognitif (AAA)',
  '4.1.2': 'RGAA 7.1 Compatibilité API d’accessibilité (Nom/Rôle/État)',
  '4.1.3': 'RGAA 7.5 Messages de statut restitués',
};

const RULE_ID_RGAA_OVERRIDES: Readonly<Record<string, string>> = {
  'linked-document-missing-format-notice': 'RGAA 13.3 Document bureautique en téléchargement',
  'pdf-untagged-structure': 'RGAA 13.3 Document PDF balisé (PDF/UA)',
  'pdf-lang-missing': 'RGAA 13.3 / 8.3 Langue du document PDF',
  'pdf-title-missing': 'RGAA 13.3 / 8.5 Titre du document PDF',
  'pdf-ua-identifier-missing': 'RGAA 13.3 Identifiant PDF/UA',
  'pdf-figure-alt-missing': 'RGAA 13.3 / 1.1 Alternative aux figures PDF',
  'pdf-scanned-no-text-layer': 'RGAA 13.3 PDF numérisé sans couche texte',
  'pdf-bookmarks-missing': 'RGAA 13.3 Signets de navigation PDF',
  'pdf-accessibility-permission-blocked': 'RGAA 13.3 Permissions d’accessibilité PDF',
  'table-missing-headers': 'RGAA 5.6 / 5.7 En-têtes de tableau de données',
  'table-complex-missing-scope': 'RGAA 5.7 Association cellules et en-têtes',
  'layout-table-semantic-conflict': 'RGAA 5.8 Tableau de mise en forme',
  'heading-empty': 'RGAA 9.1 Hiérarchie de titres',
  'heading-order-skip': 'RGAA 9.1 Hiérarchie de titres',
  'page-missing-h1': 'RGAA 9.1 Titre principal H1',
  'list-invalid-children': 'RGAA 9.3 Liste structurée correctement',
  'fake-list-detected': 'RGAA 9.3 Liste structurée',
  'duplicate-landmark-missing-label': 'RGAA 12.6 Zones de repère distinctes',
  'multiple-main-landmarks': 'RGAA 12.6 Zone principale unique',
};

function extractWcagCode(wcagCriterion: string): string | undefined {
  return wcagCriterion.match(/\b(\d+\.\d+\.\d+)\b/)?.[1];
}

/**
 * Resolve a cláusula europeia EN 301 549 v3.2.1 correspondente a um critério WCAG ou `ruleId`.
 */
export function resolveEn301549Clause(wcagCriterion: string, ruleId?: string): string | undefined {
  if (ruleId && PDF_RULE_TO_EN301549[ruleId]) {
    return PDF_RULE_TO_EN301549[ruleId];
  }
  const code = extractWcagCode(wcagCriterion);
  return code ? WCAG_TO_EN301549_MAP[code] : undefined;
}

/**
 * Resolve o critério francês RGAA 4.1.2 correspondente a um critério WCAG ou `ruleId`.
 */
export function resolveRgaaCriterion(wcagCriterion: string, ruleId?: string): string | undefined {
  if (ruleId && RULE_ID_RGAA_OVERRIDES[ruleId]) {
    return RULE_ID_RGAA_OVERRIDES[ruleId];
  }
  const code = extractWcagCode(wcagCriterion);
  return code ? WCAG_TO_RGAA_MAP[code] : undefined;
}

/**
 * Resolve simultaneamente as referências EN 301 549 e RGAA para um critério/regra.
 */
export function resolveComplianceReferences(
  wcagCriterion: string,
  ruleId?: string,
): { en301549Clause?: string; rgaaCriterion?: string } {
  const en301549Clause = resolveEn301549Clause(wcagCriterion, ruleId);
  const rgaaCriterion = resolveRgaaCriterion(wcagCriterion, ruleId);
  return {
    ...(en301549Clause ? { en301549Clause } : {}),
    ...(rgaaCriterion ? { rgaaCriterion } : {}),
  };
}

/**
 * Formata a referência secundária de conformidade de acordo com o perfil ativo.
 */
export function formatProfileReference(
  issue: Pick<AuditIssue, 'emagRecommendation' | 'en301549Clause' | 'rgaaCriterion'>,
  profile: ComplianceProfileId = 'emag-3.1',
): string | undefined {
  if (profile === 'en-301-549') {
    return issue.en301549Clause || issue.emagRecommendation;
  }
  if (profile === 'rgaa-4.1') {
    return issue.rgaaCriterion || issue.emagRecommendation;
  }
  return issue.emagRecommendation;
}
