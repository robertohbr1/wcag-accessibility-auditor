import { fallbackSnippet, FixExampleBuilder } from './wcag-urls';

/**
 * Exemplos práticos Antes/Depois para contraste/layout CSS, mídia/legendas, PDF/Office/Email,
 * linter estático de código-fonte, visualização de dados, Web Components e widgets de portais.
 */
export const MEDIA_PORTAL_AND_DOCS_EXAMPLES: Readonly<Record<string, FixExampleBuilder>> = {
  // --- Contraste, Refluxo e Layout CSS ---
  'color-contrast-minimum': (issue) => ({
    before: fallbackSnippet(issue, '<p style="color: #94a3b8;">Texto</p>'),
    after: issue.suggestedColorHex
      ? `/* Ajuste o CSS de ${issue.selector}: */\ncolor: ${issue.suggestedColorHex};`
      : '/* Ajuste a cor do texto ou fundo para atingir >= 4.5:1 (3.0:1 se texto grande) */\ncolor: #334155;',
  }),
  'color-contrast-placeholder': (issue) => ({
    before: fallbackSnippet(issue, '<input type="text" placeholder="Digite aqui">'),
    after: `${issue.selector}::placeholder { color: ${issue.suggestedColorHex || '#595959'}; opacity: 1; }`,
  }),
  'color-contrast-image-manual': (issue) => ({
    before: fallbackSnippet(issue, '<div class="banner">Texto sobre imagem</div>'),
    after:
      '.banner { position: relative; }\n.banner::before { content: ""; background: rgba(15, 23, 42, 0.72); }\n.banner-texto { color: #ffffff; position: relative; }',
  }),
  'link-color-distinction': (issue) => ({
    before: fallbackSnippet(issue, '<a href="/normas" style="text-decoration: none;">link</a>'),
    after: 'a { text-decoration: underline; text-underline-offset: 2px; }',
  }),
  'non-text-contrast-border': (issue) => ({
    before: `${issue.selector} { border-color: #cbd5e1; }`,
    after: `${issue.selector} { border-color: ${issue.suggestedColorHex || '#767676'}; }`,
  }),
  'non-text-contrast-icon': (issue) => ({
    before: `${issue.selector} { fill: #cbd5e1; }`,
    after: `${issue.selector} { fill: ${issue.suggestedColorHex || '#767676'}; }`,
  }),
  'reflow-horizontal-overflow': () => ({
    before: '.container { width: 1280px; }',
    after: '.container { max-width: 100%; width: 100%; box-sizing: border-box; }',
  }),
  'text-overflow-clipped': (issue) => ({
    before: `${issue.selector} { height: 32px; overflow: hidden; }`,
    after: `${issue.selector} { min-height: 32px; overflow: visible; }`,
  }),
  'orientation-lock-detected': () => ({
    before: '@media (orientation: portrait) { main { display: none; } }',
    after: '/* Permita uso em retrato e paisagem usando layout responsivo */',
  }),
  'image-of-text-suspect': (issue) => ({
    before: fallbackSnippet(issue, '<img src="banner-texto.png" alt="Promoção válida até sexta">'),
    after: '<div class="banner"><h2>Promoção válida até sexta</h2></div>',
  }),
  'contrast-enhanced-aaa': (issue) => ({
    before: fallbackSnippet(issue, '<p style="color: #64748b;">Texto</p>'),
    after: issue.suggestedColorHex
      ? `color: ${issue.suggestedColorHex}; /* Contraste AAA >= 7.0:1 */`
      : 'color: #334155; /* Contraste AAA >= 7.0:1 (ou >= 4.5:1 em texto grande) */',
  }),
  'css-visual-order-mismatch': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<div style="display:flex;flex-direction:row-reverse"><button>Confirmar</button><button>Cancelar</button></div>',
    ),
    after:
      '<div style="display:flex;flex-direction:row"><button>Cancelar</button><button>Confirmar</button></div>',
  }),
  'css-generated-informative-content': (issue) => ({
    before: fallbackSnippet(issue, '.obrigatorio::after { content: " * obrigatório"; }'),
    after:
      '<label for="cpf">CPF <span aria-hidden="true">*</span><span class="sr-only"> (obrigatório)</span></label>',
  }),
  'font-size-fixed-px-root': (issue) => ({
    before: fallbackSnippet(issue, 'html { font-size: 14px; }'),
    after: 'html { font-size: 100%; } /* respeita o zoom e fonte padrão do usuário */',
  }),
  'web-visual-presentation-aaa': (issue) => ({
    before: fallbackSnippet(issue, 'p { text-align: justify; line-height: 1.2; max-width: none; }'),
    after: 'p { text-align: left; line-height: 1.6; max-width: 72ch; }',
  }),
  'chart-canvas-missing-alternative': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<canvas id="grafico-receita" width="400" height="220"></canvas>',
    ),
    after:
      '<canvas id="grafico-receita" role="img" aria-label="Receita mensal 2026" aria-describedby="tabela-receita"></canvas>\n<table id="tabela-receita"><caption>Receita mensal 2026</caption>...</table>',
  }),
  'chart-svg-missing-accessible-summary': (issue) => ({
    before: fallbackSnippet(issue, '<svg class="chart"><path d="..." />...</svg>'),
    after:
      '<svg class="chart" role="img" aria-labelledby="t1 d1"><title id="t1">Atendimentos por mês</title><desc id="d1">Alta de 22% entre janeiro e junho.</desc>...</svg>',
  }),
  'interactive-map-accessibility-barrier': (issue) => ({
    before: fallbackSnippet(issue, '<div class="leaflet-container"></div>'),
    after:
      '<div class="leaflet-container" role="region" aria-label="Mapa das unidades" aria-describedby="lista-unidades"></div>\n<ul id="lista-unidades"><li>Unidade Centro — Rua A, 100</li></ul>',
  }),
  'design-token-contrast-failure': (issue) => ({
    before: fallbackSnippet(issue, '--text-muted: #94a3b8; /* sobre --bg-page: #ffffff */'),
    after: `--text-muted: ${issue.suggestedColorHex || '#475569'}; /* >= 4.5:1 sobre --bg-page: #ffffff */`,
  }),
  'chart-series-colorblind-indistinguishable': (issue) => ({
    before: fallbackSnippet(issue, '<svg><rect fill="#e11d48" /><rect fill="#16a34a" /></svg>'),
    after:
      '<svg><rect fill="#e11d48" /><rect fill="url(#padrao-listras)" /><text>Série B</text></svg>',
  }),

  // --- Mídia, Legendas e Documentos Linkados ---
  'media-captions-missing': (issue) => ({
    before: fallbackSnippet(issue, '<video src="treinamento.mp4" controls></video>'),
    after:
      '<video src="treinamento.mp4" controls><track kind="captions" src="legendas.vtt" srclang="pt-BR" label="Português"></video>',
  }),
  'media-autoplay-without-control': (issue) => ({
    before: fallbackSnippet(issue, '<video src="promo.mp4" autoplay></video>'),
    after: '<video src="promo.mp4" controls></video> <!-- ou autoplay muted controls -->',
  }),
  'meta-refresh-or-obsolete-motion': (issue) => ({
    before: fallbackSnippet(issue, '<meta http-equiv="refresh" content="30">'),
    after: '<!-- Remova meta refresh; use atualização manual ou botão de estender sessão -->',
  }),
  'linked-document-missing-format-notice': (issue) => ({
    before: fallbackSnippet(issue, '<a href="/edital.pdf">Baixar edital</a>'),
    after: '<a href="/edital.pdf">Baixar edital (PDF, 850 KB)</a>',
  }),
  'media-audio-description-missing': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<video src="aula.mp4" controls><track kind="captions" src="cap.vtt" srclang="pt-BR" label="PT"></video>',
    ),
    after:
      '<video src="aula.mp4" controls><track kind="captions" src="cap.vtt" srclang="pt-BR" label="PT"><track kind="descriptions" src="ad.vtt" srclang="pt-BR" label="Audiodescrição"></video>',
  }),
  'media-track-invalid-or-empty': (issue) => ({
    before: fallbackSnippet(issue, '<track kind="captions">'),
    after: '<track kind="captions" src="legendas.vtt" srclang="pt-BR" label="Português">',
  }),
  'media-autoplay-extended-or-embed': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<iframe src="https://www.youtube.com/embed/abc?autoplay=1"></iframe>',
    ),
    after: '<iframe src="https://www.youtube.com/embed/abc" title="Vídeo institucional"></iframe>',
  }),
  'video-sign-language-missing-aaa': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<video controls src="institucional.mp4"><track kind="captions" src="leg.vtt" srclang="pt-BR" label="Português"></video>',
    ),
    after:
      '<video controls src="institucional-libras.mp4"><track kind="captions" src="leg.vtt" srclang="pt-BR" label="Português"></video>\n<a href="/video-libras">Versão com intérprete de Libras</a>',
  }),
  'caption-file-invalid-or-empty': (issue) => ({
    before: fallbackSnippet(issue, '00:00:05.000 --> 00:00:02.000\nTexto'),
    after: 'WEBVTT\n\n00:00:01.000 --> 00:00:04.500\nTexto da legenda sincronizado.',
  }),
  'caption-reading-speed-excessive': (issue) => ({
    before: fallbackSnippet(
      issue,
      '00:00:01.000 --> 00:00:02.000\nTexto muito longo para ser lido em apenas um segundo completo.',
    ),
    after:
      '00:00:01.000 --> 00:00:04.500\nTexto dividido em tempo confortável (até 18 caracteres/s).',
  }),
  'caption-cue-too-many-lines': (issue) => ({
    before: fallbackSnippet(issue, 'Linha 1 muito longa\nLinha 2\nLinha 3 extra'),
    after: 'Primeira linha curta (até 42 car.)\nSegunda linha equilibrada.',
  }),
  'caption-missing-non-speech-or-speaker': (issue) => ({
    before: fallbackSnippet(issue, '00:00:01.000 --> 00:00:03.000\nBom dia a todos.'),
    after: '00:00:01.000 --> 00:00:04.000\n[música de abertura]\nAPRESENTADORA: Bom dia a todos.',
  }),

  // --- PDF / Office / E-mail HTML / Linter Estático ---
  'pdf-untagged-structure': () => ({
    before: 'PDF sem árvore de tags (/StructTreeRoot ausente)',
    after: 'Exportar como PDF Marcado (Tagged PDF / PDF/UA) com tags H1, P, L e Table.',
  }),
  'pdf-lang-missing': () => ({
    before: 'Catálogo PDF sem /Lang',
    after: 'Definir /Lang (pt-BR) nas propriedades avançadas do documento PDF.',
  }),
  'pdf-title-missing': () => ({
    before: 'PDF sem /Title ou /DisplayDocTitle true',
    after:
      'Preencher Título nos metadados e ativar /ViewerPreferences << /DisplayDocTitle true >>.',
  }),
  'pdf-ua-identifier-missing': () => ({
    before: 'Metadados XMP sem pdfuaid:part',
    after: 'Incluir schema pdfuaid:part=1 no XMP após validação PDF/UA.',
  }),
  'pdf-figure-alt-missing': () => ({
    before: '<< /S /Figure >> sem /Alt',
    after: '<< /S /Figure /Alt (Descrição objetiva da figura) >>',
  }),
  'pdf-scanned-no-text-layer': () => ({
    before: 'PDF composto apenas por imagens escaneadas sem texto',
    after: 'Aplicar OCR com geração de tags semânticas ou publicar versão HTML acessível.',
  }),
  'pdf-bookmarks-missing': () => ({
    before: 'PDF longo (> 4 páginas) sem /Outlines',
    after: 'Exportar marcadores de navegação (/Outlines) a partir dos títulos de seção.',
  }),
  'pdf-accessibility-permission-blocked': () => ({
    before: '/Encrypt com permissão de acessibilidade bloqueada (/P bit 10 = 0)',
    after:
      'Habilitar extração de texto para dispositivos de leitura de tela nas permissões do PDF.',
  }),
  'office-title-missing': () => ({
    before: 'docProps/core.xml sem <dc:title>',
    after: '<dc:title>Relatório Anual de Acessibilidade</dc:title>',
  }),
  'office-lang-missing': () => ({
    before: 'Documento OOXML sem idioma declarado',
    after: '<w:lang w:val="pt-BR"/> (ou idioma do documento nas propriedades)',
  }),
  'office-image-alt-missing': () => ({
    before: '<wp:docPr id="1" name="Imagem 1"/>',
    after: '<wp:docPr id="1" name="Imagem 1" descr="Gráfico comparativo de acessibilidade 2026"/>',
  }),
  'office-docx-headings-missing': () => ({
    before: '<w:p><w:r><w:rPr><w:b/></w:rPr><w:t>Seção 1</w:t></w:r></w:p>',
    after: '<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Seção 1</w:t></w:r></w:p>',
  }),
  'office-docx-table-header-missing': () => ({
    before: '<w:tbl><w:tr><w:tc>...</w:tc></w:tr></w:tbl>',
    after: '<w:tbl><w:tr><w:trPr><w:tblHeader/></w:trPr><w:tc>...</w:tc></w:tr></w:tbl>',
  }),
  'office-generic-link-text': () => ({
    before: '<w:hyperlink><w:r><w:t>Clique aqui</w:t></w:r></w:hyperlink>',
    after: '<w:hyperlink><w:r><w:t>Acessar manual completo em PDF</w:t></w:r></w:hyperlink>',
  }),
  'office-pptx-slide-title-missing': () => ({
    before: 'Slide sem <p:ph type="title"/>',
    after: 'Usar layout com placeholder de título único em cada slide.',
  }),
  'office-xlsx-generic-sheet-name': () => ({
    before: '<sheet name="Planilha1" sheetId="1"/>',
    after: '<sheet name="Resumo Orçamentário 2026" sheetId="1"/>',
  }),
  'office-xlsx-merged-cells': () => ({
    before: '<mergeCells><mergeCell ref="A1:C1"/></mergeCells>',
    after: 'Remover células mescladas e estruturar cabeçalhos planos por coluna/linha.',
  }),
  'email-lang-or-dir-missing': () => ({
    before: '<html>',
    after: '<html lang="pt-BR" dir="ltr">',
  }),
  'email-title-missing': () => ({
    before: '<head><meta charset="UTF-8"></head>',
    after: '<head><meta charset="UTF-8"><title>Boletim Mensal</title></head>',
  }),
  'email-layout-table-missing-role': (issue) => ({
    before: fallbackSnippet(issue, '<table width="600"><tr><td>...</td></tr></table>'),
    after: '<table role="presentation" width="600"><tr><td>...</td></tr></table>',
  }),
  'email-image-alt-or-dimensions-missing': (issue) => ({
    before: fallbackSnippet(issue, '<img src="banner.png">'),
    after: '<img src="banner.png" alt="Campanha de inclusão digital" width="600" height="200">',
  }),
  'email-image-only-low-text': () => ({
    before: '<body><img src="convite.jpg" alt="Convite"></body>',
    after:
      '<body><h1>Convite</h1><p>Detalhes do evento em texto HTML...</p><img src="ilustracao.jpg" alt=""></body>',
  }),
  'email-small-font-or-tight-line-height': (issue) => ({
    before: fallbackSnippet(issue, '<p style="font-size: 11px; line-height: 1.1;">Texto</p>'),
    after: '<p style="font-size: 15px; line-height: 1.5;">Texto legível</p>',
  }),
  'email-justified-text': (issue) => ({
    before: fallbackSnippet(issue, '<p style="text-align: justify;">Texto</p>'),
    after: '<p style="text-align: left;">Texto alinhado à esquerda</p>',
  }),
  'src-img-missing-alt': (issue) => ({
    before: fallbackSnippet(issue, '<img src={logo} />'),
    after: '<img src={logo} alt="Logotipo da instituição" />',
  }),
  'src-clickable-non-interactive': (issue) => ({
    before: fallbackSnippet(issue, '<div onClick={handleSave}>Salvar</div>'),
    after: '<button type="button" onClick={handleSave}>Salvar</button>',
  }),
  'src-anchor-invalid-href': (issue) => ({
    before: fallbackSnippet(issue, '<a href="#" onClick={open}>Abrir</a>'),
    after: '<button type="button" onClick={open}>Abrir</button>',
  }),
  'src-positive-tabindex': (issue) => ({
    before: fallbackSnippet(issue, 'tabIndex={2}'),
    after: 'tabIndex={0}',
  }),
  'src-autofocus-used': (issue) => ({
    before: fallbackSnippet(issue, '<input autoFocus />'),
    after: '<input /> <!-- Mova foco apenas sob ação explícita -->',
  }),
  'src-iframe-missing-title': (issue) => ({
    before: fallbackSnippet(issue, '<iframe src="https://exemplo.com" />'),
    after: '<iframe src="https://exemplo.com" title="Mapa interativo" />',
  }),
  'src-empty-icon-button': (issue) => ({
    before: fallbackSnippet(issue, '<button><svg /></button>'),
    after: '<button aria-label="Fechar janela"><svg aria-hidden="true" /></button>',
  }),
  'src-input-missing-label': (issue) => ({
    before: fallbackSnippet(issue, '<input type="email" placeholder="E-mail" />'),
    after: '<label htmlFor="email">E-mail</label><input id="email" type="email" />',
  }),
  'src-video-missing-track': (issue) => ({
    before: fallbackSnippet(issue, '<video src="demo.mp4" controls></video>'),
    after:
      '<video src="demo.mp4" controls><track kind="captions" src="demo.vtt" srclang="pt-BR" label="Português" /></video>',
  }),
  'src-css-outline-none-no-fallback': (issue) => ({
    before: fallbackSnippet(issue, '.btn:focus { outline: none; box-shadow: 0 0 0 2px #1d4ed8; }'),
    after:
      '.btn:focus-visible { outline: 2px solid transparent; outline-offset: 2px; box-shadow: 0 0 0 2px #1d4ed8; }',
  }),

  // --- Portais, Datagrids, Web Components e Widgets ---
  'portal-accessibility-statement-missing': (issue) => ({
    before: fallbackSnippet(issue, '<footer><a href="/privacidade">Privacidade</a></footer>'),
    after:
      '<footer><a href="/privacidade">Privacidade</a> <a href="/acessibilidade">Acessibilidade (eMAG / Declaração)</a></footer>',
  }),
  'third-party-overlay-conflict': (issue) => ({
    before: fallbackSnippet(issue, '<div vw><button tabindex="5"></button></div>'),
    after:
      '<div vw><button type="button" tabindex="0" aria-label="Ativar tradução em Libras"></button></div>',
  }),
  'datagrid-sortable-header-missing-aria-sort': (issue) => ({
    before: fallbackSnippet(issue, '<th class="sortable"><button>Data</button></th>'),
    after: '<th aria-sort="descending"><button type="button">Data</button></th>',
  }),
  'pagination-missing-current-page': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<nav aria-label="Paginação"><a href="?p=1">1</a><a href="?p=2">2</a></nav>',
    ),
    after:
      '<nav aria-label="Paginação"><a href="?p=1" aria-current="page">1</a><a href="?p=2">2</a></nav>',
  }),
  'scrollable-table-not-keyboard-focusable': (issue) => ({
    before: fallbackSnippet(issue, '<div class="table-responsive"><table>...</table></div>'),
    after:
      '<div class="table-responsive" tabindex="0" role="region" aria-label="Tabela de dados"><table>...</table></div>',
  }),
  'virtualized-grid-missing-aria-counts': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<div role="grid" class="virtual-grid"><div role="row" aria-rowindex="1">...</div></div>',
    ),
    after:
      '<div role="grid" aria-rowcount="1500" aria-colcount="8"><div role="row" aria-rowindex="1">...</div></div>',
  }),
  'shadow-dom-cross-root-aria-broken': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<label for="campo-interno">Nome</label><meu-input></meu-input>',
    ),
    after:
      '<meu-input aria-label="Nome"></meu-input> <!-- ou mova <label> para dentro do mesmo ShadowRoot -->',
  }),
  'popover-trigger-missing-accessible-state': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<button popovertarget="menu-ajuda">Ajuda</button><div id="menu-ajuda">...</div>',
    ),
    after:
      '<button type="button" popovertarget="menu-ajuda">Ajuda</button><div id="menu-ajuda" popover aria-label="Menu de ajuda">...</div>',
  }),
  'custom-element-interactive-no-semantics': (issue) => ({
    before: fallbackSnippet(issue, '<portal-card-btn onclick="abrir()"></portal-card-btn>'),
    after:
      '<portal-card-btn role="button" tabindex="0" aria-label="Abrir serviço" onclick="abrir()"></portal-card-btn>',
  }),
  'mobile-input-missing-inputmode': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<input id="cpf" name="cpf" type="text" placeholder="000.000.000-00">',
    ),
    after:
      '<input id="cpf" name="cpf" type="text" inputmode="numeric" placeholder="000.000.000-00">',
  }),
  'breadcrumb-missing-current-page': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<nav aria-label="Breadcrumb"><a href="/">Início</a> / <span>Editais</span></nav>',
    ),
    after:
      '<nav aria-label="Breadcrumb"><a href="/">Início</a> / <a href="/editais" aria-current="page">Editais</a></nav>',
  }),
  'carousel-autoplay-missing-controls': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<div class="carousel" data-autoplay="true"><button>›</button></div>',
    ),
    after:
      '<section class="carousel" aria-roledescription="carrossel" aria-label="Destaques">\n  <button type="button" aria-label="Pausar carrossel">Pausar</button>\n  <button type="button" aria-label="Slide anterior">‹</button>\n  <button type="button" aria-label="Próximo slide">›</button>\n</section>',
  }),
  'cookie-consent-banner-inaccessible': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<div class="cookie-banner">Usamos cookies. <span onclick="aceitar()">Aceitar</span></div>',
    ),
    after:
      '<aside role="dialog" aria-label="Preferências de cookies" class="cookie-banner">\n  <p>Usamos cookies essenciais.</p>\n  <button type="button">Aceitar todos</button>\n  <button type="button">Recusar opcionais</button>\n</aside>',
  }),
  'file-upload-dropzone-inaccessible': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<div class="dropzone"><input type="file" style="display:none">Arraste seu PDF aqui</div>',
    ),
    after:
      '<div class="dropzone">\n  <input id="anexo" type="file" class="sr-only">\n  <button type="button" onclick="document.getElementById(\'anexo\').click()">Selecionar arquivo</button>\n  <span>ou arraste aqui</span>\n</div>',
  }),
  'rich-text-editor-missing-semantics': (issue) => ({
    before: fallbackSnippet(issue, '<div class="editor" contenteditable="true"><p></p></div>'),
    after:
      '<div class="editor" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Descrição do parecer"><p></p></div>',
  }),
  'loading-indicator-not-announced': (issue) => ({
    before: fallbackSnippet(issue, '<div class="spinner"></div>'),
    after:
      '<div role="status" aria-live="polite" aria-busy="true">\n  <span class="spinner" aria-hidden="true"></span>\n  <span class="sr-only">Carregando resultados...</span>\n</div>',
  }),
  'portal-search-missing-landmark': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<form action="/busca"><input type="search" placeholder="Buscar no portal"></form>',
    ),
    after:
      '<form role="search" aria-label="Buscar no portal" action="/busca"><input type="search" aria-label="Termo de busca" placeholder="Buscar no portal"></form>',
  }),
};
