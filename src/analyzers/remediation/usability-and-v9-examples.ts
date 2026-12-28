import { fallbackSnippet, FixExampleBuilder } from './wcag-urls';

/**
 * Exemplos práticos Antes/Depois para as 22 regras adicionadas na v9.0.0.
 */
export const USABILITY_AND_V9_EXAMPLES: Readonly<Record<string, FixExampleBuilder>> = {
  'text-spacing-content-clipped': (issue) => ({
    before: `${issue.selector} { height: 22px; overflow: hidden; }`,
    after: `${issue.selector} { min-height: 22px; overflow: visible; line-height: 1.5; }`,
  }),
  'live-media-missing-captions': (issue) => ({
    before: fallbackSnippet(issue, '<video src="live.m3u8" controls></video>'),
    after:
      '<video src="live.m3u8" controls>\n  <track kind="captions" src="live-pt.vtt" srclang="pt-BR" label="Português (ao vivo)" default>\n</video>',
  }),
  'emag-access-bar-missing': () => ({
    before: '<header><nav>...</nav></header>',
    after:
      '<header>\n  <ul class="barra-emag">\n    <li><a href="#conteudo" accesskey="1">Ir para o conteúdo [1]</a></li>\n    <li><a href="#menu" accesskey="2">Ir para o menu [2]</a></li>\n    <li><a href="#busca" accesskey="3">Ir para a busca [3]</a></li>\n    <li><a href="#rodape" accesskey="4">Ir para o rodapé [4]</a></li>\n    <li><a href="/acessibilidade">Acessibilidade</a></li>\n    <li><button type="button" id="alto-contraste">Alto Contraste</button></li>\n  </ul>\n</header>',
  }),
  'emag-accesskey-target-missing': (issue) => ({
    before: fallbackSnippet(issue, '<a href="#conteudo" accesskey="1">Ir para o conteúdo</a>'),
    after:
      '<a href="#conteudo" accesskey="1">Ir para o conteúdo</a>\n<!-- Adicione o destino visível: -->\n<main id="conteudo" tabindex="-1">...</main>',
  }),
  'usability-generic-error-message': (issue) => ({
    before: fallbackSnippet(issue, '<span class="error" role="alert">Inválido</span>'),
    after:
      '<span class="error" role="alert">CPF inválido. Informe os 11 dígitos numéricos (ex.: 123.456.789-00).</span>',
  }),
  'usability-form-missing-error-summary': () => ({
    before: '<form>\n  <input aria-invalid="true">\n  <input aria-invalid="true">\n</form>',
    after:
      '<form>\n  <div class="error-summary" role="alert" tabindex="-1">\n    <h2>Corrija os erros abaixo:</h2>\n    <ul>\n      <li><a href="#cpf">Informe um CPF válido</a></li>\n      <li><a href="#email">Informe um e-mail válido</a></li>\n    </ul>\n  </div>\n  ...\n</form>',
  }),
  'usability-long-form-without-steps': () => ({
    before: '<form>\n  <!-- 15 campos soltos em bloco único -->\n</form>',
    after:
      '<form>\n  <p class="stepper" aria-current="step">Etapa 1 de 3: Dados pessoais</p>\n  <fieldset><legend>Identificação</legend>...</fieldset>\n</form>',
  }),
  'usability-formatted-input-missing-hint': (issue) => ({
    before: fallbackSnippet(issue, '<label for="cpf">CPF</label><input id="cpf" type="text">'),
    after:
      '<label for="cpf">CPF</label>\n<small id="cpf-hint">Formato: 000.000.000-00</small>\n<input id="cpf" type="text" inputmode="numeric" aria-describedby="cpf-hint">',
  }),
  'usability-competing-primary-actions': () => ({
    before:
      '<button class="btn-primary">Salvar</button>\n<button class="btn-primary">Exportar</button>\n<button class="btn-primary">Enviar</button>',
    after:
      '<button class="btn-primary">Enviar</button>\n<button class="btn-secondary">Salvar rascunho</button>\n<button class="btn-link">Exportar</button>',
  }),
  'usability-unhelpful-empty-search': () => ({
    before: '<div class="results">Nenhum resultado encontrado.</div>',
    after:
      '<div class="results">Nenhum resultado para o termo pesquisado. <button type="button">Limpar filtros</button> ou tente termos mais amplos.</div>',
  }),
  'usability-long-table-missing-controls': () => ({
    before: '<table><tbody><!-- 30 linhas --></tbody></table>',
    after:
      '<input type="search" aria-label="Filtrar tabela" placeholder="Filtrar...">\n<table><thead><tr><th aria-sort="ascending"><button>Nome</button></th></tr></thead><tbody>...</tbody></table>\n<nav aria-label="Paginação"><a href="?p=1" aria-current="page">1</a></nav>',
  }),
  'usability-broken-internal-anchor': (issue) => ({
    before: fallbackSnippet(issue, '<a href="#secao-antiga">Ver detalhes</a>'),
    after: '<a href="#secao-detalhes">Ver detalhes</a>\n<section id="secao-detalhes">...</section>',
  }),
  'usability-icon-only-navigation': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<nav><a href="/servicos"><svg aria-hidden="true"></svg></a></nav>',
    ),
    after: '<nav><a href="/servicos"><svg aria-hidden="true"></svg><span>Serviços</span></a></nav>',
  }),
  'usability-overloaded-navigation-menu': () => ({
    before: '<nav><ul><!-- 14 itens no topo ou 5 níveis --></ul></nav>',
    after:
      '<nav aria-label="Principal"><ul><!-- 5 a 9 categorias principais, até 3 níveis --></ul></nav>',
  }),
  'usability-broken-link-http': (issue) => ({
    before: fallbackSnippet(issue, '<a href="/pagina-removida">Manual</a>'),
    after: '<a href="/documentos/manual-atual">Manual atualizado</a>',
  }),
  'usability-inconsistent-action-terminology': () => ({
    before: 'Página A: <button>Enviar</button> | Página B: <button>Submeter</button>',
    after: 'Página A: <button>Enviar</button> | Página B: <button>Enviar</button>',
  }),
  'context-change-on-request-aaa': (issue) => ({
    before: fallbackSnippet(issue, '<a href="/guia" target="_blank">Guia</a>'),
    after: '<a href="/guia">Guia do usuário</a> <!-- ou avise "(abre em nova aba)" -->',
  }),
  'unusual-words-without-glossary-aaa': () => ({
    before: '<p>Indeferimos o pleito em razão de petição intempestiva.</p>',
    after:
      '<p>Negamos o pedido porque ele foi enviado fora do prazo. <a href="/glossario">Glossário de termos</a></p>',
  }),
  'contextual-help-missing-aaa': (issue) => ({
    before: fallbackSnippet(issue, '<label for="nit">NIT</label><input id="nit">'),
    after:
      '<label for="nit">NIT</label>\n<small id="nit-help">Número de Identificação do Trabalhador (11 dígitos, encontrado no CNIS).</small>\n<input id="nit" aria-describedby="nit-help">',
  }),
  'link-purpose-link-only-aaa': (issue) => ({
    before: fallbackSnippet(issue, '<a href="/relatorio-2026">Saiba mais</a>'),
    after: '<a href="/relatorio-2026">Ler relatório anual de acessibilidade 2026</a>',
  }),
  'reauthentication-data-loss-aaa': () => ({
    before: '<div role="alert">Sua sessão expirou. Faça login novamente.</div>',
    after:
      '<div role="alert">Sua sessão expirou. Seus dados foram salvos automaticamente e serão restaurados após novo login.</div>',
  }),
  'background-audio-not-controllable-aaa': (issue) => ({
    before: fallbackSnippet(issue, '<audio src="ambiente.mp3" autoplay loop></audio>'),
    after: '<audio src="ambiente.mp3" controls muted></audio>',
  }),
  'usability-interactive-control-obscured': (issue) => ({
    before: fallbackSnippet(issue, '<button style="pointer-events:none">Enviar</button>'),
    after:
      '<button type="button">Enviar</button>\n<!-- No overlay decorativo: pointer-events: none; -->',
  }),
  'usability-button-missing-type-in-form': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<form><button>Cancelar</button><button type="submit">Salvar</button></form>',
    ),
    after:
      '<form><button type="button">Cancelar</button><button type="submit">Salvar</button></form>',
  }),
  'usability-dead-hash-link': (issue) => ({
    before: fallbackSnippet(issue, '<a href="#">Abrir filtro</a>'),
    after: '<button type="button">Abrir filtro</button>',
  }),
  'usability-truncated-text-no-tooltip': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<span class="truncate" style="overflow:hidden;text-overflow:ellipsis">Texto longo...</span>',
    ),
    after: '<span class="truncate" title="Texto longo completo">Texto longo completo</span>',
  }),
  'usability-broken-or-distorted-image': (issue) => ({
    before: fallbackSnippet(issue, '<img src="/erro.png" width="300" height="80" alt="Banner">'),
    after:
      '<img src="/banner.png" style="width:300px;height:auto;object-fit:contain" alt="Banner">',
  }),
  'usability-disabled-submit-without-explanation': (issue) => ({
    before: fallbackSnippet(issue, '<button type="submit" disabled>Continuar</button>'),
    after:
      '<p id="submit-hint">Preencha os campos obrigatórios para continuar.</p>\n<button type="submit" disabled aria-describedby="submit-hint">Continuar</button>',
  }),
  'usability-sibling-visual-overlap': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<div style="height:20px"><p>Linha 1</p><p style="margin-top:-18px">Linha 2</p></div>',
    ),
    after:
      '<div style="display:flex;flex-direction:column;gap:8px"><p>Linha 1</p><p>Linha 2</p></div>',
  }),
  'usability-label-for-broken': (issue) => ({
    before: fallbackSnippet(issue, '<label for="email-antigo">E-mail</label><input id="email">'),
    after: '<label for="email">E-mail</label><input id="email" type="email">',
  }),
  'usability-nested-or-broken-form': (issue) => ({
    before: fallbackSnippet(issue, '<form action="/a"><form action="/b"><input></form></form>'),
    after:
      '<form action="/a"><input name="campoA"></form>\n<form action="/b"><input name="campoB"></form>',
  }),
  'usability-broken-select-or-datalist': (issue) => ({
    before: fallbackSnippet(issue, '<select id="uf"></select>'),
    after:
      '<select id="uf"><option value="">Selecione</option><option value="SP">SP</option></select>',
  }),
  'usability-mask-maxlength-conflict': (issue) => ({
    before: fallbackSnippet(issue, '<input placeholder="000.000.000-00" maxlength="11">'),
    after: '<input placeholder="000.000.000-00" maxlength="14" inputmode="numeric">',
  }),
  'usability-false-affordance-pointer': (issue) => ({
    before: fallbackSnippet(issue, '<div style="cursor:pointer">Abrir detalhes</div>'),
    after: '<button type="button">Abrir detalhes</button>',
  }),
  'usability-icon-font-unloaded-tofu': (issue) => ({
    before: fallbackSnippet(issue, '<span style="font-family: sans-serif">\uE001</span>'),
    after:
      '<svg aria-hidden="true" width="16" height="16">...</svg><span class="sr-only">Ação</span>',
  }),
  'usability-sticky-header-excessive-height': (issue) => ({
    before: fallbackSnippet(issue, '<header style="position:fixed;height:280px">...</header>'),
    after: '<header style="position:sticky;max-height:72px">...</header>',
  }),
  'usability-horizontal-overflow-culprits': (issue) => ({
    before: fallbackSnippet(issue, '<div style="width:1800px">Conteúdo largo</div>'),
    after: '<div style="max-width:100%;overflow-x:auto">Conteúdo responsivo</div>',
  }),
  'usability-unsafe-blank-or-mixed-content': (issue) => ({
    before: fallbackSnippet(issue, '<a href="https://externo.org" target="_blank">Site</a>'),
    after:
      '<a href="https://externo.org" target="_blank" rel="noopener noreferrer">Site (nova aba)</a>',
  }),
  'usability-dropdown-or-modal-clipped': (issue) => ({
    before: fallbackSnippet(issue, '<div style="overflow:hidden"><ul role="menu">...</ul></div>'),
    after: '<div style="overflow:visible"><ul role="menu">...</ul></div>',
  }),
  'src-button-missing-type-in-form': (issue) => ({
    before: fallbackSnippet(issue, '<form><button>Cancelar</button></form>'),
    after: '<form><button type="button">Cancelar</button></form>',
  }),
  'src-nested-form': (issue) => ({
    before: fallbackSnippet(issue, '<form><form>...</form></form>'),
    after: '<form id="principal">...</form>\n<form id="secundario">...</form>',
  }),
  'src-dead-hash-link': (issue) => ({
    before: fallbackSnippet(issue, '<a href="#">Executar ação</a>'),
    after: '<button type="button">Executar ação</button>',
  }),
  'src-label-for-missing-target': (issue) => ({
    before: fallbackSnippet(issue, '<label htmlFor="nome">Nome</label><input id="name" />'),
    after: '<label htmlFor="nome">Nome</label><input id="nome" />',
  }),
  'usability-duplicate-form-field-name': (issue) => ({
    before: fallbackSnippet(issue, '<form><input name="tel"><input name="tel"></form>'),
    after: '<form><input name="tel_principal"><input name="tel_secundario"></form>',
  }),
  'usability-broken-svg-zero-size': (issue) => ({
    before: fallbackSnippet(issue, '<button aria-label="Buscar"><svg></svg></button>'),
    after:
      '<button aria-label="Buscar"><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">...</svg></button>',
  }),
  'usability-password-no-visibility-toggle': (issue) => ({
    before: fallbackSnippet(issue, '<input type="password" id="senha">'),
    after:
      '<input type="password" id="senha"><button type="button" aria-label="Mostrar senha" aria-pressed="false">Mostrar</button>',
  }),
  'usability-input-generic-text-type': (issue) => ({
    before: fallbackSnippet(issue, '<input type="text" name="email" placeholder="seu@email.com">'),
    after: '<input type="email" name="email" autocomplete="email" placeholder="seu@email.com">',
  }),
  'usability-tiny-font-size': (issue) => ({
    before: fallbackSnippet(issue, '<p style="font-size:10px">Nota importante</p>'),
    after: '<p style="font-size:14px">Nota importante</p>',
  }),
  'usability-long-all-caps-text': (issue) => ({
    before: fallbackSnippet(issue, '<p style="text-transform:uppercase">Texto longo...</p>'),
    after: '<p style="text-transform:none">Texto longo em caixa de sentença normal...</p>',
  }),
  'usability-infinite-css-animation': (issue) => ({
    before: fallbackSnippet(issue, '<div style="animation: pulse 1s infinite">Aviso</div>'),
    after: '<div style="animation: pulse 1s 2">Aviso</div>',
  }),
  'usability-modal-missing-background-inert': (issue) => ({
    before: fallbackSnippet(issue, '<main>...</main><div role="dialog">Modal</div>'),
    after:
      '<main inert aria-hidden="true">...</main><div role="dialog" aria-modal="true">Modal</div>',
  }),
  'usability-dead-button-no-listener': (issue) => ({
    before: fallbackSnippet(issue, '<button type="button">Salvar rascunho</button>'),
    after: '<button type="button" onclick="salvarRascunho()">Salvar rascunho</button>',
  }),
  'usability-unrendered-template-or-i18n-key': (issue) => ({
    before: fallbackSnippet(issue, '<p>Olá, {{usuario.nome}} — common.buttons.save</p>'),
    after: '<p>Olá, Maria — Salvar</p>',
  }),
  'usability-hidden-required-blocks-submit': (issue) => ({
    before: fallbackSnippet(issue, '<input name="doc" required style="display:none">'),
    after: '<input name="doc" required disabled style="display:none">',
  }),
  'usability-orphan-submit-or-broken-form-attr': (issue) => ({
    before: fallbackSnippet(issue, '<button type="submit" form="inexistente">Enviar</button>'),
    after: '<button type="submit" form="form-principal">Enviar</button>',
  }),
  'usability-body-scroll-locked-no-modal': (issue) => ({
    before: fallbackSnippet(issue, '<body style="overflow:hidden">...</body>'),
    after: 'body {\n  overflow: auto;\n  position: static;\n}',
  }),
  'usability-number-input-for-identifier': (issue) => ({
    before: fallbackSnippet(issue, '<input type="number" name="cpf" placeholder="000.000.000-00">'),
    after: '<input type="text" inputmode="numeric" name="cpf" placeholder="000.000.000-00">',
  }),
  'usability-malformed-link-href': (issue) => ({
    before: fallbackSnippet(issue, '<a href="/processo/undefined">Abrir processo</a>'),
    after: '<a href="/processo/12345">Abrir processo</a>',
  }),
  'usability-placeholder-as-only-label': (issue) => ({
    before: fallbackSnippet(issue, '<input id="email" placeholder="Digite seu e-mail">'),
    after:
      '<label for="email">Digite seu e-mail</label><input id="email" placeholder="nome@exemplo.gov.br">',
  }),
  'usability-unbreakable-text-overflow': (issue) => ({
    before: fallbackSnippet(issue, '<td>https://portal.gov.br/protocolo/0000111122223333</td>'),
    after: 'overflow-wrap: anywhere;\nword-break: break-word;',
  }),
  'usability-clipped-scrollable-container': (issue) => ({
    before: fallbackSnippet(issue, '<div style="height:80px;overflow:hidden">...</div>'),
    after: 'overflow-y: auto;\nmax-height: none;',
  }),
  'usability-broken-css-or-font-asset': (issue) => ({
    before: fallbackSnippet(issue, '<link rel="stylesheet" href="/css/tema-404.css">'),
    after: '<link rel="stylesheet" href="/css/tema.css">',
  }),
  'usability-serialization-glitch-value': (issue) => ({
    before: fallbackSnippet(issue, '<td>Invalid Date</td>'),
    after: '<td>Data não informada</td>',
  }),
  'usability-invalid-input-constraints': (issue) => ({
    before: fallbackSnippet(issue, '<input type="number" min="10" max="5">'),
    after: '<input type="number" min="5" max="10">',
  }),
  'usability-invisible-click-blocker-overlay': (issue) => ({
    before: fallbackSnippet(issue, '<div class="backdrop" style="opacity:0"></div>'),
    after: 'pointer-events: none;\ndisplay: none;',
  }),
  'usability-hidden-internal-anchor-target': (issue) => ({
    before: fallbackSnippet(issue, '<a href="#detalhes-ocultos">Ver detalhes</a>'),
    after:
      '<button type="button" aria-expanded="false" aria-controls="detalhes-ocultos">Ver detalhes</button>',
  }),
  'usability-crowded-interactive-targets': (issue) => ({
    before: fallbackSnippet(issue, '<button>Editar</button><button>Excluir</button>'),
    after: 'margin: 4px;\nmin-width: 24px;\nmin-height: 24px;',
  }),
  'usability-autocomplete-off-blocks-autofill': (issue) => ({
    before: fallbackSnippet(issue, '<input type="email" autocomplete="off">'),
    after: '<input type="email" autocomplete="email">',
  }),
  'usability-fixed-width-unresponsive-embed': (issue) => ({
    before: fallbackSnippet(issue, '<iframe width="800" height="450" src="..."></iframe>'),
    after: 'max-width: 100%;\nheight: auto;',
  }),
  'usability-download-link-missing-hint': (issue) => ({
    before: fallbackSnippet(issue, '<a href="/relatorio.pdf" download>Relatório</a>'),
    after: '<a href="/relatorio.pdf" download>Baixar relatório (PDF)</a>',
  }),
  'usability-duplicate-interactive-id': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<button id="acao">Salvar</button><button id="acao">Enviar</button>',
    ),
    after: '<button id="acao">Salvar</button><button id="acao-2">Enviar</button>',
  }),
  'usability-clickable-table-row-no-keyboard': (issue) => ({
    before: fallbackSnippet(issue, '<tr onclick="abrir(1)"><td>Processo 001</td></tr>'),
    after: '<tr><td><a href="/processo/1">Processo 001</a></td></tr>',
  }),
  'usability-reset-button-near-submit': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<button type="reset">Limpar</button><button type="submit">Enviar</button>',
    ),
    after:
      '<button type="button" data-confirm="Deseja limpar os campos?">Limpar</button>\n<button type="submit">Enviar</button>',
  }),
  'usability-negative-tabindex-on-visible-cta': (issue) => ({
    before: fallbackSnippet(issue, '<button tabindex="-1">Confirmar</button>'),
    after: '<button>Confirmar</button>',
  }),
  'usability-empty-or-self-reload-link': (issue) => ({
    before: fallbackSnippet(issue, '<a href="">Início</a>'),
    after: '<a href="/" aria-current="page">Início</a>',
  }),
  'usability-readonly-styled-as-editable': (issue) => ({
    before: fallbackSnippet(issue, '<input type="text" readonly value="ABC-123">'),
    after:
      '<input type="text" readonly aria-readonly="true" title="Somente leitura" value="ABC-123" style="background:#f3f4f6;cursor:default">',
  }),
  'usability-select-single-or-huge-unsearchable': (issue) => ({
    before: fallbackSnippet(issue, '<select><option>Brasil</option></select>'),
    after: '<p><strong>País:</strong> Brasil</p>',
  }),
  'usability-form-missing-submit-control': (issue) => ({
    before: fallbackSnippet(issue, '<form><input name="a"><input name="b"></form>'),
    after: '<form><input name="a"><input name="b"><button type="submit">Enviar</button></form>',
  }),
  'usability-modal-behind-fixed-header': (issue) => ({
    before: fallbackSnippet(issue, '<div role="dialog" style="z-index:10">...</div>'),
    after: '<div role="dialog" style="z-index:1000">...</div>',
  }),
  'usability-sticky-footer-obscures-controls': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<div class="cookie-bar" style="position:fixed;bottom:0">...</div>',
    ),
    after: 'body { padding-bottom: 80px; scroll-padding-bottom: 80px; }',
  }),
  'ui-state-color-only-distinction': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<button role="tab" aria-selected="true" style="color:blue">Aba 1</button>',
    ),
    after:
      '<button role="tab" aria-selected="true" style="color:blue;font-weight:700;border-bottom:3px solid currentColor">Aba 1</button>',
  }),
  'src-autocomplete-off': (issue) => ({
    before: fallbackSnippet(issue, '<input type="email" autocomplete="off" />'),
    after: '<input type="email" autocomplete="email" />',
  }),
  'src-number-input-identifier': (issue) => ({
    before: fallbackSnippet(issue, '<input type="number" name="cpf" />'),
    after: '<input type="text" inputmode="numeric" name="cpf" />',
  }),
  'src-malformed-href': (issue) => ({
    before: fallbackSnippet(issue, '<a href="www.gov.br">Portal</a>'),
    after: '<a href="https://www.gov.br">Portal</a>',
  }),
  'src-invalid-input-constraints': (issue) => ({
    before: fallbackSnippet(issue, '<input type="number" min="10" max="2" />'),
    after: '<input type="number" min="2" max="10" />',
  }),
  'src-unsafe-target-blank': (issue) => ({
    before: fallbackSnippet(issue, '<a href="https://exemplo.gov.br" target="_blank">Externo</a>'),
    after: '<a href="https://exemplo.gov.br" target="_blank" rel="noopener noreferrer">Externo</a>',
  }),
  'src-fixed-width-embed': (issue) => ({
    before: fallbackSnippet(issue, '<iframe width="800" src="https://exemplo.com"></iframe>'),
    after: '<iframe width="800" style="max-width:100%" src="https://exemplo.com"></iframe>',
  }),
  'usability-ambiguous-repeated-button-names': (issue) => ({
    before: fallbackSnippet(issue, '<button>Editar</button>'),
    after: '<button aria-label="Editar processo 001/2026">Editar</button>',
  }),
  'css-hover-only-reveal-no-focus': (issue) => ({
    before: fallbackSnippet(issue, '.menu:hover .submenu { display: block; }'),
    after: '.menu:hover .submenu,\n.menu:focus-within .submenu { display: block; }',
  }),
  'usability-placeholder-lorem-ipsum-content': (issue) => ({
    before: fallbackSnippet(issue, '<p>Lorem ipsum dolor sit amet...</p>'),
    after: '<p>Consulte os prazos e documentos necessários para o protocolo.</p>',
  }),
  'usability-generic-document-title': (issue) => ({
    before: fallbackSnippet(issue, '<title>React App</title>'),
    after: '<title>Consulta de Processos — Portal de Serviços</title>',
  }),
  'usability-restrictive-maxlength': (issue) => ({
    before: fallbackSnippet(issue, '<input type="email" maxlength="30" name="email">'),
    after: '<input type="email" maxlength="254" name="email">',
  }),
  'usability-text-selection-or-copy-blocked': (issue) => ({
    before: fallbackSnippet(issue, 'article { user-select: none; }'),
    after: 'user-select: text;',
  }),
  'usability-scroll-jacking': (issue) => ({
    before: fallbackSnippet(issue, 'body { scroll-snap-type: y mandatory; }'),
    after: 'scroll-snap-type: none;',
  }),
  'usability-oversized-image-asset': (issue) => ({
    before: fallbackSnippet(issue, '<img src="/foto-4000px.jpg" width="300" alt="Sede">'),
    after:
      '<img src="/foto-600px.webp" srcset="/foto-300px.webp 300w, /foto-600px.webp 600w" sizes="300px" width="300" alt="Sede">',
  }),
  'usability-empty-table-without-message': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<table><thead><tr><th>Nome</th></tr></thead><tbody></tbody></table>',
    ),
    after:
      '<table><thead><tr><th>Nome</th></tr></thead><tbody></tbody></table>\n<p role="status">Nenhum registro encontrado.</p>',
  }),
  'html-lang-content-mismatch': (issue) => ({
    before: fallbackSnippet(issue, '<html lang="en">'),
    after: '<html lang="pt-BR">',
  }),
};
