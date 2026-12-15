import { RuleUserImpactProfile } from '../../types/audit';
import { makeImpact } from '../disability-impact-metadata';

/**
 * Mapeamento de impacto por deficiência (EN 301 549 Cláusula 4.2) para PDF/UA, Office OOXML,
 * E-mail HTML, linter estático de código-fonte, linguagem simples, Libras e idioma estrangeiro.
 */
export const DOCUMENTS_AND_LANGUAGE_IMPACT_MAP: Readonly<Record<string, RuleUserImpactProfile>> = {
  // --- PDF / PDF-UA ---
  'pdf-untagged-structure': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['low-vision', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'braille-display'],
    'Sem estrutura de tags, o leitor de tela lê o PDF fora de ordem, mistura colunas ou não identifica títulos, listas e tabelas.',
  ),
  'pdf-lang-missing': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Sem idioma declarado no PDF, o leitor de tela aplica pronúncia e tabela Braille erradas em todo o documento.',
  ),
  'pdf-title-missing': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'O leitor anuncia o nome técnico do arquivo (ex.: doc_final_v2.pdf) na janela em vez do título legível do documento.',
  ),
  'pdf-ua-identifier-missing': makeImpact(
    [['blind-screen-reader', 'inconveniences']],
    ['screen-reader', 'braille-display'],
    'Ferramentas assistivas e validadores não recebem confirmação formal de que o PDF segue o padrão acessível PDF/UA.',
  ),
  'pdf-figure-alt-missing': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['low-vision', 'hinders'],
    ],
    ['screen-reader', 'braille-display'],
    'Gráficos, fotos e diagramas no PDF são ignorados ou lidos como "figura vazia" sem descrição alternativa.',
  ),
  'pdf-scanned-no-text-layer': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['low-vision', 'blocks'],
      ['cognitive-dyslexia', 'blocks'],
    ],
    ['screen-reader', 'braille-display', 'screen-magnifier', 'reading-assistant'],
    'Um PDF composto apenas por imagem escaneada sem OCR é completamente mudo no leitor de tela e não permite seleção ou busca.',
  ),
  'pdf-bookmarks-missing': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
      ['keyboard-motor', 'inconveniences'],
    ],
    ['screen-reader', 'keyboard-only'],
    'Em PDFs longos sem marcadores, o usuário precisa percorrer página por página até achar a seção desejada.',
  ),
  'pdf-accessibility-permission-blocked': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'braille-display', 'reading-assistant'],
    'As restrições de segurança do PDF bloqueiam o acesso da API de acessibilidade, impedindo qualquer leitura pelo leitor de tela.',
  ),

  // --- Office OOXML (DOCX, XLSX, PPTX) ---
  'office-title-missing': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Sem título nos metadados, quem abre o documento ouve apenas o nome do arquivo sem contexto do conteúdo.',
  ),
  'office-lang-missing': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Sem idioma definido no documento Office, a leitura em voz alta usa pronúncia incorreta e dificulta a revisão ortográfica.',
  ),
  'office-image-alt-missing': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['low-vision', 'hinders'],
    ],
    ['screen-reader', 'braille-display'],
    'Imagens, gráficos ou formas sem Texto Alternativo no Word/PowerPoint/Excel ficam invisíveis para quem usa leitor de tela.',
  ),
  'office-docx-headings-missing': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'reading-assistant'],
    'Usar só negrito/fonte grande no lugar de Título 1–6 impede gerar sumário navegável e saltar entre capítulos no leitor de tela.',
  ),
  'office-docx-table-header-missing': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Sem linha de cabeçalho marcada no Word, o leitor de tela não associa as células aos nomes das colunas.',
  ),
  'office-generic-link-text': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'reading-assistant'],
    'Links com texto "clique aqui" em documentos não revelam o destino quando listados isoladamente.',
  ),
  'office-pptx-slide-title-missing': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'braille-display'],
    'Slides sem placeholder de título aparecem sem nome na estrutura de tópicos do PowerPoint, desorientando quem navega por slides.',
  ),
  'office-xlsx-generic-sheet-name': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Abas chamadas "Planilha1" não informam o conteúdo de cada guia ao alternar entre folhas no Excel.',
  ),
  'office-xlsx-merged-cells': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'braille-display'],
    'Células mescladas quebram as coordenadas de linha e coluna anunciadas por leitores de tela durante a navegação na planilha.',
  ),

  // --- E-mail HTML ---
  'email-lang-or-dir-missing': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Sem lang e dir no e-mail HTML, o leitor de tela lê o conteúdo no idioma padrão do cliente de e-mail em vez do idioma da mensagem.',
  ),
  'email-title-missing': makeImpact(
    [['blind-screen-reader', 'inconveniences']],
    ['screen-reader'],
    'Ao abrir o e-mail no navegador ou modo leitura, a ausência de <title> oculta a identificação rápida da mensagem.',
  ),
  'email-layout-table-missing-role': makeImpact(
    [['blind-screen-reader', 'blocks']],
    ['screen-reader', 'braille-display'],
    'Leitores de tela anunciam "tabela com 14 linhas e 3 colunas" a cada bloco visual do e-mail, poluindo totalmente a leitura.',
  ),
  'email-image-alt-or-dimensions-missing': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['low-vision', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Banners e botões em imagem sem alt no e-mail impedem o destinatário cego de saber o conteúdo da mensagem ou ação.',
  ),
  'email-image-only-low-text': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['low-vision', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'screen-magnifier', 'high-contrast-mode'],
    'E-mails feitos de uma única imagem não adaptam tamanho de fonte, não funcionam em Alto Contraste e bloqueiam leitura se imagens estiverem ocultas.',
  ),
  'email-small-font-or-tight-line-height': makeImpact(
    [
      ['low-vision', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-magnifier', 'reading-assistant'],
    'Letras menores que 14px ou linhas coladas dificultam a leitura para pessoas com baixa visão, presbiopia e dislexia.',
  ),
  'email-justified-text': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['low-vision', 'inconveniences'],
    ],
    ['reading-assistant', 'screen-magnifier'],
    'Texto justificado cria espaços irregulares ("rios em branco") que atrapalham o rastreamento visual na dislexia e na lupa.',
  ),

  // --- Linter Estático de Código-Fonte ---
  'src-img-missing-alt': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['low-vision', 'hinders'],
    ],
    ['screen-reader', 'braille-display'],
    'Imagens renderizadas sem atributo alt chegam à produção mudas para leitores de tela e linhas Braille.',
  ),
  'src-clickable-non-interactive': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['blind-screen-reader', 'blocks'],
      ['speech-voice-control', 'hinders'],
    ],
    ['keyboard-only', 'screen-reader', 'switch-control', 'voice-control'],
    'Elementos <div>/<span> com onClick sem role nem teclado impedem uso por Tab, Enter, leitor de tela e controle por voz.',
  ),
  'src-anchor-invalid-href': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['blind-screen-reader', 'blocks'],
    ],
    ['keyboard-only', 'screen-reader'],
    'Links com href="#" ou javascript: confundem o leitor de tela sobre ser link ou botão e causam saltos inesperados na página.',
  ),
  'src-positive-tabindex': makeImpact(
    [
      ['keyboard-motor', 'hinders'],
      ['blind-screen-reader', 'hinders'],
    ],
    ['keyboard-only', 'screen-reader'],
    'tabIndex maior que zero altera a sequência lógica do Tab e quebra a previsibilidade para quem não usa mouse.',
  ),
  'src-autofocus-used': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
      ['low-vision', 'inconveniences'],
    ],
    ['screen-reader', 'screen-magnifier'],
    'autoFocus puxa o cursor direto para o meio do formulário ao abrir a tela, fazendo o leitor pular o título e instruções iniciais.',
  ),
  'src-iframe-missing-title': makeImpact(
    [['blind-screen-reader', 'blocks']],
    ['screen-reader', 'braille-display'],
    'Sem title no <iframe>, o usuário de leitor de tela não consegue identificar qual conteúdo incorporado está dentro do quadro.',
  ),
  'src-empty-icon-button': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['speech-voice-control', 'blocks'],
    ],
    ['screen-reader', 'braille-display', 'voice-control'],
    'Botões só com ícone sem aria-label são anunciados apenas como "botão" e não têm comando falado no controle por voz.',
  ),
  'src-input-missing-label': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['speech-voice-control', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'voice-control', 'reading-assistant'],
    'Campos que dependem apenas de placeholder perdem o rótulo assim que a pessoa começa a digitar e ficam sem nome no leitor de tela.',
  ),
  'src-video-missing-track': makeImpact(
    [
      ['deaf-hard-of-hearing', 'blocks'],
      ['limited-hearing', 'blocks'],
    ],
    ['captions-transcript'],
    'Vídeos publicados sem <track kind="captions"> impedem pessoas surdas ou com perda auditiva de acompanhar o conteúdo.',
  ),
  'src-css-outline-none-no-fallback': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['low-vision', 'blocks'],
    ],
    ['keyboard-only', 'high-contrast-mode', 'screen-magnifier'],
    'Remover outline no CSS sem fallback transparente apaga o indicador de foco no teclado e no modo Alto Contraste (Forced Colors).',
  ),

  // --- Linguagem Simples, Clareza, Idioma e Libras ---
  'plain-language-complex-text': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['deaf-hard-of-hearing', 'hinders'],
      ['blind-screen-reader', 'inconveniences'],
    ],
    ['reading-assistant', 'screen-reader'],
    'Juridiquês, siglas e frases longas dificultam a compreensão para pessoas com dislexia, deficiência intelectual, TDAH ou surdos sinalizantes de Libras.',
  ),
  'gender-neutral-language': makeImpact(
    [['cognitive-dyslexia', 'inconveniences']],
    ['reading-assistant'],
    'Linguagem mais inclusiva e clara evita ambiguidade e torna a comunicação pública mais acolhedora e compreensível.',
  ),
  'ambiguous-text-clarity': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['blind-screen-reader', 'inconveniences'],
    ],
    ['reading-assistant', 'screen-reader'],
    'Duplas negações e prazos vagos geram dúvidas e erros para pessoas com deficiência cognitiva, TDAH ou ansiedade.',
  ),
  'sensory-characteristics-instruction': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['color-blind', 'blocks'],
      ['low-vision', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'screen-magnifier'],
    'Instruções como "clique no botão verde à direita" não fazem sentido para quem é cego, daltônico ou usa zoom ampliado.',
  ),
  'section-headings-missing-aaa': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['blind-screen-reader', 'hinders'],
    ],
    ['screen-reader', 'reading-assistant'],
    'Textos extensos sem subtítulos dificultam a leitura escaneada e a navegação rápida por cabeçalhos no leitor de tela.',
  ),
  'abbreviation-expansion-missing-aaa': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['blind-screen-reader', 'hinders'],
      ['deaf-hard-of-hearing', 'inconveniences'],
    ],
    ['screen-reader', 'reading-assistant'],
    'Siglas sem significado por extenso impedem entender termos técnicos e podem ser soletradas de forma confusa pelo leitor de tela.',
  ),
  'reading-level-complex-aaa': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['deaf-hard-of-hearing', 'hinders'],
    ],
    ['reading-assistant'],
    'Textos muito densos ou acadêmicos sem resumo dificultam a autonomia de leitores com dislexia, deficiência cognitiva ou escolaridade básica.',
  ),
  'purpose-not-programmatically-determinable-aaa': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['blind-screen-reader', 'inconveniences'],
      ['low-vision', 'inconveniences'],
    ],
    ['reading-assistant', 'screen-reader'],
    'Sem marcas semânticas/landmarks e tipos de entrada claros, ferramentas de simplificação e extensões cognitivas não conseguem adaptar a página.',
  ),
  'video-sign-language-missing-aaa': makeImpact(
    [
      ['deaf-hard-of-hearing', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['captions-transcript'],
    'Pessoas surdas usuárias de Libras como primeira língua dependem de janela de intérprete para compreensão plena de vídeos institucionais.',
  ),
  'inline-foreign-language-unmarked': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'braille-display'],
    'Trechos em outro idioma sem lang específico são lidos pelo sintetizador de voz com pronúncia do idioma principal, tornando a fala confusa.',
  ),
};
