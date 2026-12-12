import {
  AssistiveTechnologyId,
  DisabilityGroupImpactEntry,
  DisabilityGroupMetadata,
  DisabilityImpactGroup,
  DisabilityImpactSeverity,
  ReportLocale,
  RuleUserImpactProfile,
} from '../types/audit';

export const ALL_DISABILITY_GROUPS: ReadonlyArray<DisabilityImpactGroup> = [
  'blind-screen-reader',
  'low-vision',
  'color-blind',
  'deaf-hard-of-hearing',
  'limited-hearing',
  'speech-voice-control',
  'keyboard-motor',
  'limited-reach',
  'photosensitive-vestibular',
  'cognitive-dyslexia',
  'privacy-assistive',
];

export const DISABILITY_GROUP_METADATA: Readonly<
  Record<DisabilityImpactGroup, DisabilityGroupMetadata>
> = {
  'blind-screen-reader': {
    id: 'blind-screen-reader',
    en301549Code: '4.2.1',
    icon: '🦯',
    labels: {
      'pt-BR': 'Pessoas cegas (leitor de tela / braille)',
      en: 'Blind users (screen reader / braille)',
      es: 'Personas ciegas (lector de pantalla / braille)',
    },
    shortLabels: {
      'pt-BR': 'Cegueira',
      en: 'Blind',
      es: 'Ceguera',
    },
    en301549Names: {
      'pt-BR': '4.2.1 Uso sem visão',
      en: '4.2.1 Usage without vision',
      es: '4.2.1 Uso sin visión',
    },
  },
  'low-vision': {
    id: 'low-vision',
    en301549Code: '4.2.2',
    icon: '🔍',
    labels: {
      'pt-BR': 'Pessoas com baixa visão (lupa / alto contraste)',
      en: 'Low vision users (magnifier / high contrast)',
      es: 'Baja visión (lupa / alto contraste)',
    },
    shortLabels: {
      'pt-BR': 'Baixa Visão',
      en: 'Low Vision',
      es: 'Baja Visión',
    },
    en301549Names: {
      'pt-BR': '4.2.2 Uso com visão limitada',
      en: '4.2.2 Usage with limited vision',
      es: '4.2.2 Uso con visión limitada',
    },
  },
  'color-blind': {
    id: 'color-blind',
    en301549Code: '4.2.3',
    icon: '🎨',
    labels: {
      'pt-BR': 'Pessoas com daltonismo (sem percepção de cor)',
      en: 'Color-blind users (without perception of colour)',
      es: 'Daltonismo (sin percepción de color)',
    },
    shortLabels: {
      'pt-BR': 'Daltonismo',
      en: 'Colour Blind',
      es: 'Daltonismo',
    },
    en301549Names: {
      'pt-BR': '4.2.3 Uso sem percepção de cor',
      en: '4.2.3 Usage without perception of colour',
      es: '4.2.3 Uso sin percepción de color',
    },
  },
  'deaf-hard-of-hearing': {
    id: 'deaf-hard-of-hearing',
    en301549Code: '4.2.4',
    icon: '🧏',
    labels: {
      'pt-BR': 'Pessoas surdas (sem audição)',
      en: 'Deaf users (without hearing)',
      es: 'Personas sordas (sin audición)',
    },
    shortLabels: {
      'pt-BR': 'Surdez',
      en: 'Deaf',
      es: 'Sordera',
    },
    en301549Names: {
      'pt-BR': '4.2.4 Uso sem audição',
      en: '4.2.4 Usage without hearing',
      es: '4.2.4 Uso sin audición',
    },
  },
  'limited-hearing': {
    id: 'limited-hearing',
    en301549Code: '4.2.5',
    icon: '🦻',
    labels: {
      'pt-BR': 'Pessoas com deficiência auditiva (audição limitada)',
      en: 'Hard-of-hearing users (limited hearing)',
      es: 'Deficiencia auditiva (audición limitada)',
    },
    shortLabels: {
      'pt-BR': 'Audição Limitada',
      en: 'Limited Hearing',
      es: 'Audición Limitada',
    },
    en301549Names: {
      'pt-BR': '4.2.5 Uso com audição limitada',
      en: '4.2.5 Usage with limited hearing',
      es: '4.2.5 Uso con audición limitada',
    },
  },
  'speech-voice-control': {
    id: 'speech-voice-control',
    en301549Code: '4.2.6',
    icon: '🎙️',
    labels: {
      'pt-BR': 'Pessoas sem fala ou usuárias de controle por voz',
      en: 'Speech-disabled or voice-control users',
      es: 'Sin habla o usuarios de control por voz',
    },
    shortLabels: {
      'pt-BR': 'Voz / Fala',
      en: 'Voice / Speech',
      es: 'Voz / Habla',
    },
    en301549Names: {
      'pt-BR': '4.2.6 Uso sem capacidade vocal / comando por voz',
      en: '4.2.6 Usage with no or limited vocal capability',
      es: '4.2.6 Uso sin capacidad vocal',
    },
  },
  'keyboard-motor': {
    id: 'keyboard-motor',
    en301549Code: '4.2.7',
    icon: '⌨️',
    labels: {
      'pt-BR': 'Deficiência motora / manipulação limitada (só teclado / acionador)',
      en: 'Motor impairment / limited manipulation (keyboard / switch)',
      es: 'Discapacidad motora / manipulación limitada (teclado / pulsador)',
    },
    shortLabels: {
      'pt-BR': 'Motora / Teclado',
      en: 'Motor / Keyboard',
      es: 'Motora / Teclado',
    },
    en301549Names: {
      'pt-BR': '4.2.7 Uso com manipulação ou força limitada',
      en: '4.2.7 Usage with limited manipulation or strength',
      es: '4.2.7 Uso con manipulación o fuerza limitada',
    },
  },
  'limited-reach': {
    id: 'limited-reach',
    en301549Code: '4.2.8',
    icon: '🖐️',
    labels: {
      'pt-BR': 'Pessoas com alcance limitado (toque / tremor / suporte fixo)',
      en: 'Users with limited reach (touch / tremor / mounted device)',
      es: 'Alcance limitado (táctil / temblor / soporte fijo)',
    },
    shortLabels: {
      'pt-BR': 'Alcance Limitado',
      en: 'Limited Reach',
      es: 'Alcance Limitado',
    },
    en301549Names: {
      'pt-BR': '4.2.8 Uso com alcance limitado',
      en: '4.2.8 Usage with limited reach',
      es: '4.2.8 Uso con alcance limitado',
    },
  },
  'photosensitive-vestibular': {
    id: 'photosensitive-vestibular',
    en301549Code: '4.2.9',
    icon: '⚡',
    labels: {
      'pt-BR': 'Epilepsia fotossensível e distúrbios vestibulares',
      en: 'Photosensitive epilepsy and vestibular disorders',
      es: 'Epilepsia fotosensible y trastornos vestibulares',
    },
    shortLabels: {
      'pt-BR': 'Fotossensível',
      en: 'Photosensitive',
      es: 'Fotosensible',
    },
    en301549Names: {
      'pt-BR': '4.2.9 Minimizar gatilhos de convulsão fotossensível',
      en: '4.2.9 Minimize photosensitive seizure triggers',
      es: '4.2.9 Minimizar desencadenantes fotosensibles',
    },
  },
  'cognitive-dyslexia': {
    id: 'cognitive-dyslexia',
    en301549Code: '4.2.10',
    icon: '🧠',
    labels: {
      'pt-BR': 'Deficiência cognitiva, TDAH, dislexia ou aprendizagem',
      en: 'Cognitive, ADHD, dyslexia, or learning disabilities',
      es: 'Discapacidad cognitiva, TDAH, dislexia o aprendizaje',
    },
    shortLabels: {
      'pt-BR': 'Cognitiva / Dislexia',
      en: 'Cognitive',
      es: 'Cognitiva',
    },
    en301549Names: {
      'pt-BR': '4.2.10 Uso com cognição, linguagem ou aprendizagem limitada',
      en: '4.2.10 Usage with limited cognition, language or learning',
      es: '4.2.10 Uso con cognición, lenguaje o aprendizaje limitado',
    },
  },
  'privacy-assistive': {
    id: 'privacy-assistive',
    en301549Code: '4.2.11',
    icon: '🔒',
    labels: {
      'pt-BR': 'Privacidade para pessoas usuárias de tecnologias assistivas',
      en: 'Privacy for assistive technology users',
      es: 'Privacidad para usuarios de tecnologías de apoyo',
    },
    shortLabels: {
      'pt-BR': 'Privacidade (TA)',
      en: 'Privacy (AT)',
      es: 'Privacidad (TA)',
    },
    en301549Names: {
      'pt-BR': '4.2.11 Privacidade com recursos de acessibilidade',
      en: '4.2.11 Privacy',
      es: '4.2.11 Privacidad',
    },
  },
};

export const INTENSITY_LABELS: Readonly<
  Record<DisabilityImpactSeverity, Record<ReportLocale, string>>
> = {
  blocks: { 'pt-BR': 'Bloqueia', en: 'Blocks', es: 'Bloquea' },
  hinders: { 'pt-BR': 'Dificulta', en: 'Hinders', es: 'Dificulta' },
  inconveniences: { 'pt-BR': 'Incomoda', en: 'Inconveniences', es: 'Incomoda' },
};

export const ASSISTIVE_TECH_LABELS: Readonly<
  Record<AssistiveTechnologyId, Record<ReportLocale, string>>
> = {
  'screen-reader': {
    'pt-BR': 'Leitor de tela (NVDA/JAWS/VoiceOver)',
    en: 'Screen reader (NVDA/JAWS/VoiceOver)',
    es: 'Lector de pantalla (NVDA/JAWS/VoiceOver)',
  },
  'braille-display': {
    'pt-BR': 'Linha Braille',
    en: 'Braille display',
    es: 'Línea Braille',
  },
  'screen-magnifier': {
    'pt-BR': 'Lupa / Zoom de tela',
    en: 'Screen magnifier / Zoom',
    es: 'Lupa / Zoom de pantalla',
  },
  'keyboard-only': {
    'pt-BR': 'Navegação só por teclado',
    en: 'Keyboard-only navigation',
    es: 'Navegación solo por teclado',
  },
  'voice-control': {
    'pt-BR': 'Controle por voz (Voice Access)',
    en: 'Voice control (Voice Access)',
    es: 'Control por voz (Voice Access)',
  },
  'switch-control': {
    'pt-BR': 'Acionador / Ponteiro adaptado',
    en: 'Switch / Adaptive pointer',
    es: 'Pulsador / Puntero adaptado',
  },
  'captions-transcript': {
    'pt-BR': 'Legendas e transcrição',
    en: 'Captions & transcript',
    es: 'Subtítulos y transcripción',
  },
  'high-contrast-mode': {
    'pt-BR': 'Modo Alto Contraste (Forced Colors)',
    en: 'High Contrast Mode (Forced Colors)',
    es: 'Modo Alto Contraste (Forced Colors)',
  },
  'reduced-motion-os': {
    'pt-BR': 'Preferência Reduzir Movimento',
    en: 'Reduced Motion preference',
    es: 'Preferencia Reducir Movimiento',
  },
  'reading-assistant': {
    'pt-BR': 'Auxiliar de leitura / Gerenciador',
    en: 'Reading assistant / Password manager',
    es: 'Asistente de lectura / Gestor',
  },
};

/**
 * Constrói um perfil de impacto humano preenchendo automaticamente os códigos EN 301 549 4.2.
 */
export function makeImpact(
  entries: ReadonlyArray<[DisabilityImpactGroup, DisabilityImpactSeverity]>,
  assistiveTechnologies: AssistiveTechnologyId[],
  howItAffects: string,
): RuleUserImpactProfile {
  const affectedUsers: DisabilityGroupImpactEntry[] = entries.map(([group, intensity]) => ({
    group,
    intensity,
    en301549Clause: DISABILITY_GROUP_METADATA[group].en301549Code,
  }));
  return {
    affectedUsers,
    assistiveTechnologies,
    howItAffects,
  };
}

/**
 * Retorna o rótulo traduzido de um grupo de deficiência (completo ou curto).
 */
export function formatDisabilityGroupLabel(
  group: DisabilityImpactGroup,
  locale: ReportLocale = 'pt-BR',
  short = false,
): string {
  const meta = DISABILITY_GROUP_METADATA[group];
  if (!meta) {
    return group;
  }
  return short ? meta.shortLabels[locale] || meta.shortLabels['pt-BR'] : meta.labels[locale];
}

/**
 * Retorna o rótulo traduzido da intensidade do impacto (`blocks` / `hinders` / `inconveniences`).
 */
export function formatIntensityLabel(
  intensity: DisabilityImpactSeverity,
  locale: ReportLocale = 'pt-BR',
): string {
  return (
    INTENSITY_LABELS[intensity]?.[locale] || INTENSITY_LABELS[intensity]?.['pt-BR'] || intensity
  );
}

/**
 * Retorna o rótulo traduzido de uma tecnologia assistiva.
 */
export function formatAssistiveTechLabel(
  tech: AssistiveTechnologyId,
  locale: ReportLocale = 'pt-BR',
): string {
  return ASSISTIVE_TECH_LABELS[tech]?.[locale] || ASSISTIVE_TECH_LABELS[tech]?.['pt-BR'] || tech;
}

/**
 * Formata uma pílula compacta com ícone, grupo e intensidade para interface e relatórios.
 */
export function formatDisabilityImpactBadgeText(
  entry: DisabilityGroupImpactEntry,
  locale: ReportLocale = 'pt-BR',
): string {
  const meta = DISABILITY_GROUP_METADATA[entry.group];
  const icon = meta?.icon || '';
  const name = formatDisabilityGroupLabel(entry.group, locale, true);
  const level = formatIntensityLabel(entry.intensity, locale);
  return `${icon} ${name} (${level})`.trim();
}
