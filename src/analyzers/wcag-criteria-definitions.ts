import { ReportLocale, WcagLevel } from '../types/audit';

export interface WcagCriterionDefinition {
  code: string;
  level: WcagLevel;
  names: Record<ReportLocale, string>;
}

/**
 * Definições oficiais dos critérios WCAG 2.0–2.2 Níveis A e AA (excluindo 4.1.1 obsoleto na WCAG 2.2).
 */
export const WCAG_CRITERIA_A_AA: ReadonlyArray<WcagCriterionDefinition> = [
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
    code: '1.2.4',
    level: 'AA',
    names: {
      'pt-BR': 'Legendas (Ao Vivo)',
      en: 'Captions (Live)',
      es: 'Subtítulos (En Directo)',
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
    code: '2.1.4',
    level: 'A',
    names: {
      'pt-BR': 'Atalhos de Tecla de Caractere',
      en: 'Character Key Shortcuts',
      es: 'Atajos de Teclas de Caracteres',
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
    code: '2.3.1',
    level: 'A',
    names: {
      'pt-BR': 'Três Flashes ou Abaixo do Limiar',
      en: 'Three Flashes or Below Threshold',
      es: 'Tres Destellos o Por Debajo del Umbral',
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
    code: '2.5.4',
    level: 'A',
    names: {
      'pt-BR': 'Acionamento por Movimento',
      en: 'Motion Actuation',
      es: 'Activación por Movimiento',
    },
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

/**
 * Critérios seletivos WCAG 2.2 Nível AAA cobertos pelo validador.
 */
export const WCAG_CRITERIA_AAA: ReadonlyArray<WcagCriterionDefinition> = [
  {
    code: '1.2.6',
    level: 'AAA',
    names: {
      'pt-BR': 'Língua de Sinais (Pré-gravado)',
      en: 'Sign Language (Prerecorded)',
      es: 'Lengua de Señas (Pregrabado)',
    },
  },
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
    code: '1.4.7',
    level: 'AAA',
    names: {
      'pt-BR': 'Áudio de Fundo Baixo ou Inexistente',
      en: 'Low or No Background Audio',
      es: 'Sonido de Fondo Bajo o Ausente',
    },
  },
  {
    code: '1.4.8',
    level: 'AAA',
    names: {
      'pt-BR': 'Apresentação Visual',
      en: 'Visual Presentation',
      es: 'Presentación Visual',
    },
  },
  {
    code: '2.2.4',
    level: 'AAA',
    names: {
      'pt-BR': 'Interrupções',
      en: 'Interruptions',
      es: 'Interrupciones',
    },
  },
  {
    code: '2.2.5',
    level: 'AAA',
    names: {
      'pt-BR': 'Reautenticação',
      en: 'Re-authenticating',
      es: 'Reautenticación',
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
    code: '2.4.8',
    level: 'AAA',
    names: {
      'pt-BR': 'Localização',
      en: 'Location',
      es: 'Ubicación',
    },
  },
  {
    code: '2.4.9',
    level: 'AAA',
    names: {
      'pt-BR': 'Finalidade do Link (Apenas Link)',
      en: 'Link Purpose (Link Only)',
      es: 'Propósito de los Enlaces (Solo Enlaces)',
    },
  },
  {
    code: '2.4.10',
    level: 'AAA',
    names: { 'pt-BR': 'Cabeçalhos de Seção', en: 'Section Headings', es: 'Encabezados de Sección' },
  },
  {
    code: '2.4.12',
    level: 'AAA',
    names: {
      'pt-BR': 'Foco Não Obscurecido (Aprimorado)',
      en: 'Focus Not Obscured (Enhanced)',
      es: 'Foco No Ocultado (Mejorado)',
    },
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
    code: '2.5.6',
    level: 'AAA',
    names: {
      'pt-BR': 'Mecanismos de Entrada Concorrentes',
      en: 'Concurrent Input Mechanisms',
      es: 'Mecanismos de Entrada Concurrentes',
    },
  },
  {
    code: '3.1.3',
    level: 'AAA',
    names: {
      'pt-BR': 'Palavras Incomuns',
      en: 'Unusual Words',
      es: 'Palabras Inusuales',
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
    code: '3.2.5',
    level: 'AAA',
    names: {
      'pt-BR': 'Alteração mediante Solicitação',
      en: 'Change on Request',
      es: 'Cambios a Petición',
    },
  },
  {
    code: '3.3.5',
    level: 'AAA',
    names: { 'pt-BR': 'Ajuda', en: 'Help', es: 'Ayuda' },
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
