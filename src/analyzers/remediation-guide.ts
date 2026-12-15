import { AuditIssue, IssueFixExample } from '../types/audit';
import { resolveComplianceReferences } from './compliance-profiles';
import { enrichIssueWithDisabilityImpact } from './disability-impact-registry';
import { resolveEmagRecommendation } from './emag-mapping';
import { FIX_EXAMPLE_BUILDERS_V7 } from './remediation-examples-v7';
import { FIX_EXAMPLE_BUILDERS_V8 } from './remediation-examples-v8';
import { resolveRuleConfidence } from './rule-confidence';

const WCAG_UNDERSTANDING_BASE = 'https://www.w3.org/WAI/WCAG22/Understanding';

const WCAG_SLUGS: Record<string, string> = {
  '1.1.1': 'non-text-content',
  '1.2.1': 'audio-only-and-video-only-prerecorded',
  '1.2.2': 'captions-prerecorded',
  '1.2.3': 'audio-description-or-media-alternative-prerecorded',
  '1.2.5': 'audio-description-prerecorded',
  '1.2.6': 'sign-language-prerecorded',
  '1.3.1': 'info-and-relationships',
  '1.3.2': 'meaningful-sequence',
  '1.3.3': 'sensory-characteristics',
  '1.3.4': 'orientation',
  '1.3.5': 'identify-input-purpose',
  '1.3.6': 'identify-purpose',
  '1.4.1': 'use-of-color',
  '1.4.2': 'audio-control',
  '1.4.3': 'contrast-minimum',
  '1.4.4': 'resize-text',
  '1.4.5': 'images-of-text',
  '1.4.6': 'contrast-enhanced',
  '1.4.8': 'visual-presentation',
  '1.4.10': 'reflow',
  '1.4.11': 'non-text-contrast',
  '1.4.12': 'text-spacing',
  '1.4.13': 'content-on-hover-or-focus',
  '2.1.1': 'keyboard',
  '2.1.2': 'no-keyboard-trap',
  '2.1.4': 'character-key-shortcuts',
  '2.2.1': 'timing-adjustable',
  '2.2.2': 'pause-stop-hide',
  '2.2.4': 'interruptions',
  '2.2.6': 'timeouts',
  '2.3.1': 'three-flashes-or-below-threshold',
  '2.3.3': 'animation-from-interactions',
  '2.4.1': 'bypass-blocks',
  '2.4.2': 'page-titled',
  '2.4.3': 'focus-order',
  '2.4.4': 'link-purpose-in-context',
  '2.4.5': 'multiple-ways',
  '2.4.6': 'headings-and-labels',
  '2.4.7': 'focus-visible',
  '2.4.8': 'location',
  '2.4.10': 'section-headings',
  '2.4.11': 'focus-not-obscured-minimum',
  '2.4.12': 'focus-not-obscured-enhanced',
  '2.4.13': 'focus-appearance',
  '2.5.1': 'pointer-gestures',
  '2.5.2': 'pointer-cancellation',
  '2.5.3': 'label-in-name',
  '2.5.4': 'motion-actuation',
  '2.5.5': 'target-size-enhanced',
  '2.5.6': 'concurrent-input-mechanisms',
  '2.5.7': 'dragging-movements',
  '2.5.8': 'target-size-minimum',
  '3.1.1': 'language-of-page',
  '3.1.2': 'language-of-parts',
  '3.1.3': 'unusual-words',
  '3.1.4': 'abbreviations',
  '3.1.5': 'reading-level',
  '3.2.1': 'on-focus',
  '3.2.2': 'on-input',
  '3.2.3': 'consistent-navigation',
  '3.2.4': 'consistent-identification',
  '3.2.5': 'change-on-request',
  '3.2.6': 'consistent-help',
  '3.3.1': 'error-identification',
  '3.3.2': 'labels-or-instructions',
  '3.3.3': 'error-suggestion',
  '3.3.4': 'error-prevention-legal-financial-data',
  '3.3.7': 'redundant-entry',
  '3.3.8': 'accessible-authentication-minimum',
  '3.3.9': 'accessible-authentication-enhanced',
  '4.1.2': 'name-role-value',
  '4.1.3': 'status-messages',
};

type FixExampleBuilder = (issue: AuditIssue) => IssueFixExample;

function fallbackSnippet(issue: AuditIssue, fallback: string): string {
  return issue.snippet && issue.snippet.trim() ? issue.snippet.trim() : fallback;
}

const FIX_EXAMPLE_BUILDERS: Record<string, FixExampleBuilder> = {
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
  'anchor-without-href': (issue) => ({
    before: fallbackSnippet(issue, '<a onclick="abrir()">Abrir</a>'),
    after:
      '<button type="button" onclick="abrir()">Abrir</button> <!-- ou adicione href="/destino" -->',
  }),
  'interactive-role-not-focusable': (issue) => ({
    before: fallbackSnippet(issue, '<div role="button">Confirmar</div>'),
    after:
      '<button type="button">Confirmar</button> <!-- ou adicione tabindex="0" + Enter/Space -->',
  }),
  'bypass-blocks-missing': () => ({
    before: '<header>...</header>\n<div class="conteudo">...</div>',
    after:
      '<a class="sr-only-focusable" href="#conteudo">Ir para o conteúdo principal</a>\n<header>...</header>\n<main id="conteudo">...</main>',
  }),
  'focus-order-visual-jump': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<div class="reverse-row"><button>B</button><button>A</button></div>',
    ),
    after:
      '<!-- Reordene o HTML na sequência visual (A antes de B) e evite row-reverse / order -->',
  }),
  'positive-tabindex': (issue) => {
    const before = fallbackSnippet(issue, '<button tabindex="2">Avançar</button>');
    return {
      before,
      after: before.replace(/tabindex="\d+"/i, 'tabindex="0"'),
    };
  },
  'focus-outline-suppressed': (issue) => ({
    before: `${issue.selector}:focus { outline: none; }`,
    after: `${issue.selector}:focus-visible { outline: 2px solid #1d4ed8; outline-offset: 2px; }`,
  }),
  'document-title-missing': () => ({
    before: '<head><title></title></head>',
    after: '<head><title>Portal de RH — Intranet Corporativa</title></head>',
  }),
  'html-lang-missing': (issue) => ({
    before: fallbackSnippet(issue, '<html>'),
    after: '<html lang="pt-BR">',
  }),
  'duplicate-accessibility-id': (issue) => ({
    before: '<label for="campo-cpf">CPF</label>\n<input id="campo-cpf">\n<input id="campo-cpf">',
    after: `<!-- Garanta IDs únicos para ${issue.selector}: -->\n<label for="campo-cpf-1">CPF</label>\n<input id="campo-cpf-1">\n<input id="campo-cpf-2">`,
  }),
  'focusable-aria-hidden': (issue) => ({
    before: fallbackSnippet(issue, '<div aria-hidden="true"><button>Salvar</button></div>'),
    after: '<div inert><button>Salvar</button></div> <!-- ou remova aria-hidden="true" -->',
  }),
  'img-alt-missing': (issue) => {
    const before = fallbackSnippet(issue, '<img src="foto.png">');
    const injectedAlt = before.startsWith('<img')
      ? before.replace(/^<img\b/i, '<img alt="Descrição objetiva da imagem"')
      : '<img src="foto.png" alt="Descrição objetiva" /> <!-- ou alt="" se decorativa -->';
    return {
      before,
      after: injectedAlt,
    };
  },
  'role-img-name-missing': (issue) => ({
    before: fallbackSnippet(issue, '<svg role="img"></svg>'),
    after:
      '<svg role="img" aria-label="Descrição do ícone"></svg> <!-- ou aria-hidden="true" se decorativo -->',
  }),
  'link-name-missing': (issue) => ({
    before: fallbackSnippet(issue, '<a href="/perfil"><svg></svg></a>'),
    after: '<a href="/perfil" aria-label="Abrir perfil"><svg aria-hidden="true"></svg></a>',
  }),
  'link-generic-text': (issue) => ({
    before: fallbackSnippet(issue, '<a href="/manual.pdf">Clique aqui</a>'),
    after: '<a href="/manual.pdf">Baixar manual de normas (PDF)</a>',
  }),
  'heading-empty': (issue) => ({
    before: fallbackSnippet(issue, '<h2></h2>'),
    after: '<h2>Título descritivo da seção</h2> <!-- ou remova a tag vazia -->',
  }),
  'heading-order-skip': (issue) => ({
    before: fallbackSnippet(issue, '<h1>Portal</h1>\n<h3>Subseção</h3>'),
    after: '<h1>Portal</h1>\n<h2>Subseção</h2>',
  }),
  'form-control-label-missing': (issue) => ({
    before: fallbackSnippet(issue, '<input type="text" placeholder="Matrícula">'),
    after:
      '<label for="campo-id">Matrícula</label>\n<input id="campo-id" type="text" placeholder="Ex.: 12345">',
  }),
  'button-name-missing': (issue) => ({
    before: fallbackSnippet(issue, '<button type="button"><svg></svg></button>'),
    after:
      '<button type="button" aria-label="Fechar janela"><svg aria-hidden="true"></svg></button>',
  }),
  'table-missing-headers': () => ({
    before:
      '<table><tr><td>Nome</td><td>Cargo</td></tr><tr><td>Ana</td><td>Analista</td></tr></table>',
    after:
      '<table><thead><tr><th scope="col">Nome</th><th scope="col">Cargo</th></tr></thead><tbody><tr><td>Ana</td><td>Analista</td></tr></tbody></table>',
  }),
  'broken-aria-reference': (issue) => ({
    before: fallbackSnippet(issue, '<label for="id-inexistente">Nome</label>'),
    after: '<label for="campo-nome">Nome</label>\n<input id="campo-nome" type="text">',
  }),
  'invalid-aria-role': (issue) => ({
    before: fallbackSnippet(issue, '<div role="botao">Enviar</div>'),
    after: '<button type="button">Enviar</button> <!-- ou role="button" válido -->',
  }),
  'invalid-aria-attribute': (issue) => ({
    before: fallbackSnippet(issue, '<div aria-hiden="true">...</div>'),
    after: '<div aria-hidden="true">...</div> <!-- use apenas atributos WAI-ARIA 1.2 válidos -->',
  }),
  'aria-required-attr-missing': (issue) => ({
    before: fallbackSnippet(issue, '<div role="checkbox" tabindex="0">Aceito</div>'),
    after: '<input type="checkbox" id="aceito"> <!-- ou adicione aria-checked="false" -->',
  }),
  'label-in-name-mismatch': (issue) => ({
    before: fallbackSnippet(issue, '<button aria-label="Enviar">Salvar</button>'),
    after: '<button aria-label="Salvar documento">Salvar</button>',
  }),
  'decorative-svg-missing-aria-hidden': (issue) => ({
    before: fallbackSnippet(issue, '<svg viewBox="0 0 16 16"></svg>'),
    after: '<svg aria-hidden="true" focusable="false" viewBox="0 0 16 16"></svg>',
  }),
  'icon-font-missing-aria-hidden': (issue) => ({
    before: fallbackSnippet(issue, '<i class="fa fa-trash"></i>'),
    after: '<i class="fa fa-trash" aria-hidden="true"></i>',
  }),
  'decorative-separator-missing-aria-hidden': (issue) => ({
    before: fallbackSnippet(issue, '<span>/</span>'),
    after: '<span aria-hidden="true">/</span>',
  }),
  'redundant-title-attribute': (issue) => ({
    before: fallbackSnippet(issue, '<a href="/manual" title="Manual">Manual</a>'),
    after: '<a href="/manual">Manual</a>',
  }),
  'viewport-zoom-disabled': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<meta name="viewport" content="width=device-width, user-scalable=no">',
    ),
    after: '<meta name="viewport" content="width=device-width, initial-scale=1">',
  }),
  'iframe-title-missing': (issue) => ({
    before: fallbackSnippet(issue, '<iframe src="/painel"></iframe>'),
    after: '<iframe src="/painel" title="Painel de indicadores"></iframe>',
  }),
  'media-captions-missing': (issue) => ({
    before: fallbackSnippet(issue, '<video src="treinamento.mp4" controls></video>'),
    after:
      '<video src="treinamento.mp4" controls><track kind="captions" src="legendas.vtt" srclang="pt-BR" label="Português"></video>',
  }),
  'radio-checkbox-group-missing-fieldset': (issue) => ({
    before: fallbackSnippet(issue, '<input type="radio" name="plano" value="a"> Plano A'),
    after:
      '<fieldset><legend>Escolha o plano</legend><label><input type="radio" name="plano" value="a"> Plano A</label></fieldset>',
  }),
  'aria-invalid-missing-error-message': (issue) => ({
    before: fallbackSnippet(issue, '<input id="cpf" aria-invalid="true">'),
    after:
      '<input id="cpf" aria-invalid="true" aria-describedby="cpf-erro">\n<span id="cpf-erro">Informe um CPF válido.</span>',
  }),
  'page-missing-h1': () => ({
    before: '<main><h2>Seção inicial</h2>...</main>',
    after: '<main><h1>Título Principal da Página</h1><h2>Seção inicial</h2>...</main>',
  }),
  'multiple-main-landmarks': (issue) => ({
    before: fallbackSnippet(issue, '<main>Bloco secundário</main>'),
    after: '<section aria-label="Bloco secundário">...</section>',
  }),
  'duplicate-landmark-missing-label': (issue) => ({
    before: fallbackSnippet(issue, '<nav>...</nav>'),
    after: '<nav aria-label="Navegação secundária">...</nav>',
  }),
  'clickable-element-not-focusable': (issue) => ({
    before: fallbackSnippet(issue, '<div onclick="abrir()">Abrir</div>'),
    after: '<button type="button" onclick="abrir()">Abrir</button>',
  }),
  'dialog-missing-label': (issue) => ({
    before: fallbackSnippet(issue, '<div role="dialog" aria-modal="true">...</div>'),
    after:
      '<div role="dialog" aria-modal="true" aria-labelledby="modal-titulo"><h2 id="modal-titulo">Confirmação</h2>...</div>',
  }),
  'dialog-missing-modal-trap': (issue) => ({
    before: fallbackSnippet(issue, '<div role="dialog" aria-label="Aviso">Texto</div>'),
    after:
      '<div role="dialog" aria-modal="true" aria-label="Aviso"><p>Texto</p><button type="button">Fechar</button></div>',
  }),
  'target-size-minimum': (issue) => ({
    before: fallbackSnippet(issue, '<button class="icon-sm">×</button> /* < 24×24px */'),
    after: `${issue.selector} { min-width: 24px; min-height: 24px; padding: 4px; }`,
  }),
  'non-text-contrast-border': (issue) => ({
    before: `${issue.selector} { border-color: #cbd5e1; }`,
    after: `${issue.selector} { border-color: ${issue.suggestedColorHex || '#767676'}; }`,
  }),
  'non-text-contrast-icon': (issue) => ({
    before: `${issue.selector} { fill: #cbd5e1; }`,
    after: `${issue.selector} { fill: ${issue.suggestedColorHex || '#767676'}; }`,
  }),
  'focus-indicator-low-contrast': (issue) => ({
    before: `${issue.selector}:focus-visible { outline: 2px solid #cbd5e1; }`,
    after: `${issue.selector}:focus-visible { outline: 2px solid ${issue.suggestedColorHex || '#1d4ed8'}; outline-offset: 2px; }`,
  }),
  'invalid-aria-attribute-value': (issue) => ({
    before: fallbackSnippet(issue, '<button aria-expanded="sim">Menu</button>'),
    after: '<button aria-expanded="false">Menu</button>',
  }),
  'aria-required-parent-missing': (issue) => ({
    before: fallbackSnippet(issue, '<button role="tab">Aba 1</button>'),
    after: '<div role="tablist"><button role="tab" aria-selected="true">Aba 1</button></div>',
  }),
  'nested-interactive-control': (issue) => ({
    before: fallbackSnippet(issue, '<a href="/perfil"><button type="button">Editar</button></a>'),
    after:
      '<div class="card"><a href="/perfil">Ver perfil</a><button type="button">Editar</button></div>',
  }),
  'input-autocomplete-missing': (issue) => ({
    before: fallbackSnippet(issue, '<input id="email" type="email">'),
    after: '<input id="email" type="email" autocomplete="email">',
  }),
  'status-message-missing-live-region': (issue) => ({
    before: fallbackSnippet(issue, '<div class="toast">Alterações salvas.</div>'),
    after: '<div class="toast" role="status" aria-live="polite">Alterações salvas.</div>',
  }),
  'inline-lang-invalid': (issue) => ({
    before: fallbackSnippet(issue, '<span lang="english">Hello</span>'),
    after: '<span lang="en">Hello</span>',
  }),
  'table-complex-missing-scope': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<table><thead><tr><th colspan="2">Vendas</th></tr></thead></table>',
    ),
    after:
      '<table><thead><tr><th scope="colgroup" colspan="2">Vendas</th></tr><tr><th scope="col">Jan</th><th scope="col">Fev</th></tr></thead></table>',
  }),
  'media-autoplay-without-control': (issue) => ({
    before: fallbackSnippet(issue, '<video src="promo.mp4" autoplay></video>'),
    after: '<video src="promo.mp4" controls></video> <!-- ou autoplay muted controls -->',
  }),
  'meta-refresh-or-obsolete-motion': (issue) => ({
    before: fallbackSnippet(issue, '<meta http-equiv="refresh" content="30">'),
    after: '<!-- Remova meta refresh; use atualização manual ou botão de estender sessão -->',
  }),
  'img-alt-quality-suspect': (issue) => ({
    before: fallbackSnippet(issue, '<img src="equipe.jpg" alt="IMG_001.jpg">'),
    after: '<img src="equipe.jpg" alt="Equipe reunida na sala de treinamento">',
  }),
  'link-same-text-different-href': (issue) => ({
    before: fallbackSnippet(issue, '<a href="/relatorio-2025">Relatório</a>'),
    after: '<a href="/relatorio-2025">Relatório financeiro 2025</a>',
  }),
  'link-new-window-without-warning': (issue) => ({
    before: fallbackSnippet(issue, '<a href="/manual" target="_blank">Manual</a>'),
    after:
      '<a href="/manual" target="_blank" rel="noopener noreferrer">Manual (abre em nova aba)</a>',
  }),
  'focus-obscured-by-fixed': (issue) => ({
    before: `${issue.selector} { /* coberto pelo header fixo */ }`,
    after: 'html { scroll-padding-top: 72px; } /* altura da barra fixa */',
  }),
  'reflow-horizontal-overflow': () => ({
    before: '.container { width: 1280px; }',
    after: '.container { max-width: 100%; width: 100%; box-sizing: border-box; }',
  }),
  'text-overflow-clipped': (issue) => ({
    before: `${issue.selector} { height: 32px; overflow: hidden; }`,
    after: `${issue.selector} { min-height: 32px; overflow: visible; }`,
  }),
  'animation-ignores-reduced-motion': (issue) => ({
    before: `${issue.selector} { animation: pulse 2s infinite; }`,
    after:
      '@media (prefers-reduced-motion: reduce) { * { animation: none !important; transition: none !important; } }',
  }),
  'plain-language-complex-text': (issue) => ({
    before: fallbackSnippet(issue, 'Outrossim, faz-se mister efetuar o pagamento.'),
    after: 'Além disso, é necessário pagar.',
  }),
  'gender-neutral-language': (issue) => ({
    before: fallbackSnippet(issue, 'O aluno deve aguardar o avaliador.'),
    after: 'A pessoa estudante deve aguardar a pessoa avaliadora.',
  }),
  'ambiguous-text-clarity': (issue) => ({
    before: fallbackSnippet(issue, 'Não deixe de enviar o mesmo em tempo hábil.'),
    after: 'Lembre-se de enviar esse documento no prazo de 5 dias úteis.',
  }),
  'auth-paste-blocked-or-no-autocomplete': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<input type="password" onpaste="return false" autocomplete="off">',
    ),
    after:
      '<input type="password" autocomplete="current-password"> <!-- permita colagem de gerenciadores -->',
  }),
  'redundant-entry-duplicate-field': (issue) => ({
    before: fallbackSnippet(issue, '<input name="email_1"><input name="email_2">'),
    after:
      '<input name="email" autocomplete="email"> <!-- reutilize dados já informados no fluxo -->',
  }),
  'dragging-without-alternative': (issue) => ({
    before: fallbackSnippet(issue, '<div draggable="true">Card arrastável</div>'),
    after:
      '<div draggable="true">Card <button type="button" aria-label="Mover acima">↑</button><button type="button" aria-label="Mover abaixo">↓</button></div>',
  }),
  'consistent-help-missing-contact': () => ({
    before: '<footer><p>© Empresa</p></footer>',
    after: '<footer><a href="/ajuda">Central de Ajuda e Suporte</a></footer>',
  }),
  'hover-focus-content-not-dismissible': (issue) => ({
    before: fallbackSnippet(issue, '<button data-tooltip="Ajuda">?</button>'),
    after:
      '<button type="button" aria-describedby="tip-ajuda">?</button><span id="tip-ajuda" role="tooltip">Ajuda (feche com Esc)</span>',
  }),
  'pointer-gesture-without-alternative': (issue) => ({
    before: fallbackSnippet(issue, '<div class="swipe-carousel" ontouchmove="next()">...</div>'),
    after:
      '<div class="carousel"><button type="button">Anterior</button><button type="button">Próximo</button></div>',
  }),
  'pointer-down-event-cancellation': (issue) => ({
    before: fallbackSnippet(issue, '<button onmousedown="enviar()">Enviar</button>'),
    after: '<button type="button" onclick="enviar()">Enviar</button>',
  }),
  'unexpected-context-change-on-focus-or-input': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<select onchange="this.form.submit()"><option>A</option></select>',
    ),
    after:
      '<select id="filtro"><option>A</option></select> <button type="submit">Aplicar filtro</button>',
  }),
  'orientation-lock-detected': () => ({
    before: '@media (orientation: portrait) { main { display: none; } }',
    after: '/* Permita uso em retrato e paisagem usando layout responsivo */',
  }),
  'form-error-suggestion-missing': (issue) => ({
    before: fallbackSnippet(issue, '<span id="erro">Campo inválido</span>'),
    after: '<span id="erro">Informe o CPF com 11 dígitos numéricos (ex.: 123.456.789-00).</span>',
  }),
  'destructive-action-missing-confirmation': (issue) => ({
    before: fallbackSnippet(issue, '<button type="submit">Excluir conta</button>'),
    after:
      '<label><input type="checkbox" required> Confirmo a exclusão permanente</label>\n<button type="submit">Excluir conta</button>',
  }),
  'skip-link-broken-target': (issue) => ({
    before: fallbackSnippet(issue, '<a href="#conteudo">Ir para o conteúdo</a>'),
    after:
      '<a href="#conteudo">Ir para o conteúdo</a>\n...\n<main id="conteudo" tabindex="-1">...</main>',
  }),
  'duplicate-accesskey': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<button accesskey="s">Salvar</button> <a href="/sair" accesskey="s">Sair</a>',
    ),
    after: '<button accesskey="s">Salvar</button> <a href="/sair" accesskey="q">Sair</a>',
  }),
  'list-invalid-children': (issue) => ({
    before: fallbackSnippet(issue, '<ul><div>Item</div></ul>'),
    after: '<ul><li><div>Item</div></li></ul>',
  }),
  'fake-list-detected': (issue) => ({
    before: fallbackSnippet(issue, '<p>• Item 1<br>• Item 2<br>• Item 3</p>'),
    after: '<ul><li>Item 1</li><li>Item 2</li><li>Item 3</li></ul>',
  }),
  'fake-heading-detected': (issue) => ({
    before: fallbackSnippet(issue, '<p style="font-size:24px;font-weight:700">Seção</p>'),
    after: '<h2>Seção</h2>',
  }),
  'layout-table-semantic-conflict': (issue) => ({
    before: fallbackSnippet(issue, '<table><tr><td><input type="text"></td></tr></table>'),
    after:
      '<div class="grid-form"><input type="text"></div> <!-- ou role="presentation" sem <th> -->',
  }),
  'image-of-text-suspect': (issue) => ({
    before: fallbackSnippet(issue, '<img src="banner-texto.png" alt="Promoção válida até sexta">'),
    after: '<div class="banner"><h2>Promoção válida até sexta</h2></div>',
  }),
  'heading-or-label-not-descriptive': (issue) => ({
    before: fallbackSnippet(issue, '<h2>Seção</h2>'),
    after: '<h2>Benefícios e Vale-Alimentação</h2>',
  }),
  'sensory-characteristics-instruction': (issue) => ({
    before: fallbackSnippet(issue, 'Clique no botão vermelho à direita para continuar.'),
    after: 'Clique no botão "Cancelar pedido" (vermelho, à direita) para continuar.',
  }),
  'contrast-enhanced-aaa': (issue) => ({
    before: fallbackSnippet(issue, '<p style="color: #64748b;">Texto</p>'),
    after: issue.suggestedColorHex
      ? `color: ${issue.suggestedColorHex}; /* Contraste AAA >= 7.0:1 */`
      : 'color: #334155; /* Contraste AAA >= 7.0:1 (ou >= 4.5:1 em texto grande) */',
  }),
  'target-size-enhanced-aaa': (issue) => ({
    before: fallbackSnippet(issue, '<button class="btn-compact">OK</button> /* < 44×44px */'),
    after: `${issue.selector} { min-width: 44px; min-height: 44px; padding: 10px 14px; }`,
  }),
  'section-headings-missing-aaa': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<section><p>Texto extenso...</p><p>Mais texto...</p></section>',
    ),
    after: '<section><h2>Título da Seção</h2><p>Texto extenso...</p></section>',
  }),
  'abbreviation-expansion-missing-aaa': (issue) => ({
    before: fallbackSnippet(issue, '<p>Consulte o <abbr>SLA</abbr> do serviço.</p>'),
    after: '<p>Consulte o <abbr title="Acordo de Nível de Serviço">SLA</abbr> do serviço.</p>',
  }),
  'reading-level-complex-aaa': (issue) => ({
    before: fallbackSnippet(issue, 'Parágrafo extenso com múltiplas orações subordinadas...'),
    after: 'Frases curtas (até 25 palavras), voz ativa e resumo inicial em linguagem cotidiana.',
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
  'form-required-indicator-missing': (issue) => ({
    before: fallbackSnippet(issue, '<label for="nome">Nome *</label><input id="nome" type="text">'),
    after:
      '<label for="nome">Nome (obrigatório)</label><input id="nome" type="text" required aria-required="true">',
  }),
  'form-error-not-announced-live': (issue) => ({
    before: fallbackSnippet(issue, '<span id="erro-cpf">CPF inválido.</span>'),
    after:
      '<span id="erro-cpf" role="alert" aria-live="polite">Informe 11 dígitos para o CPF.</span>',
  }),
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
  'flashing-animation-seizure-risk': (issue) => ({
    before: fallbackSnippet(issue, '<div style="animation: blink 0.2s infinite">Alerta</div>'),
    after:
      '.alerta { animation: blink 1.2s ease-in-out 2; } @media (prefers-reduced-motion: reduce) { .alerta { animation: none; } }',
  }),
  'single-char-shortcut-risk': (issue) => ({
    before: fallbackSnippet(issue, '<button aria-keyshortcuts="s">Salvar</button>'),
    after: '<button aria-keyshortcuts="Alt+S">Salvar</button>',
  }),
  'motion-actuation-no-ui-fallback': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<div data-shake-action="undo">Agite o aparelho para desfazer</div>',
    ),
    after: '<div data-shake-action="undo"><button type="button">Desfazer ação</button></div>',
  }),
  'forced-colors-outline-none': (issue) => ({
    before: fallbackSnippet(
      issue,
      'button:focus { outline: none; box-shadow: 0 0 0 3px #2563eb; }',
    ),
    after:
      'button:focus-visible { outline: 2px solid transparent; outline-offset: 2px; box-shadow: 0 0 0 3px #2563eb; }',
  }),
  'focus-appearance-aaa': (issue) => ({
    before: fallbackSnippet(issue, 'button:focus-visible { outline: 1px solid #1d4ed8; }'),
    after: 'button:focus-visible { outline: 2px solid #1d4ed8; outline-offset: 2px; }',
  }),
  'disclosure-aria-expanded-not-toggled': (issue) => ({
    before: fallbackSnippet(issue, '<button aria-expanded="false">Detalhes</button>'),
    after: '<button aria-expanded="true" aria-controls="painel">Detalhes</button>',
  }),
  'tab-selection-not-updated': (issue) => ({
    before: fallbackSnippet(issue, '<button role="tab" aria-selected="false">Aba 2</button>'),
    after: '<button role="tab" aria-selected="true">Aba 2</button>',
  }),
  'modal-focus-not-moved-on-open': (issue) => ({
    before: fallbackSnippet(issue, '<div role="dialog" aria-modal="true">...</div>'),
    after: '// Ao abrir o modal: dialogEl.focus(); ou closeBtn.focus();',
  }),
  'modal-escape-not-closing': (issue) => ({
    before: fallbackSnippet(issue, '<div role="dialog" aria-modal="true">...</div>'),
    after:
      'dialogEl.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });',
  }),
  'modal-focus-not-restored-on-close': (issue) => ({
    before: fallbackSnippet(issue, '<button aria-haspopup="dialog">Abrir</button>'),
    after: 'function closeModal() { modal.hidden = true; triggerBtn.focus(); }',
  }),
  'form-submit-error-not-announced': (issue) => ({
    before: fallbackSnippet(issue, '<form><input required><button>Enviar</button></form>'),
    after:
      '<form><input required aria-invalid="true"><div role="alert">Preencha os campos obrigatórios.</div></form>',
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
  'inconsistent-navigation-order': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<nav><a href="/ajuda">Ajuda</a><a href="/inicio">Início</a></nav>',
    ),
    after:
      '<nav><a href="/inicio">Início</a><a href="/ajuda">Ajuda</a></nav> <!-- mesma ordem em todo o site -->',
  }),
  'inconsistent-component-identification': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<button data-action="search">Pesquisar</button> /* página B usa "Buscar" */',
    ),
    after: '<button data-action="search">Buscar</button> <!-- mesmo rótulo em todas as páginas -->',
  }),
  'session-timeout-without-extension': (issue) => ({
    before: fallbackSnippet(issue, '<div role="timer">Sua sessão expira em 02:00</div>'),
    after:
      '<div role="timer">Sua sessão expira em 02:00 <button type="button" onclick="extendSession()">Continuar conectado</button></div>',
  }),
  'timeout-data-loss-warning-missing-aaa': (issue) => ({
    before: fallbackSnippet(issue, '<form class="wizard-step">...</form>'),
    after:
      '<form class="wizard-step" data-autosave="true"><p>Seu rascunho é salvo automaticamente a cada alteração (inatividade máxima: 30 min).</p>...</form>',
  }),
  'purpose-not-programmatically-determinable-aaa': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<div class="main-nav">...</div> <input type="text" placeholder="E-mail">',
    ),
    after: '<nav class="main-nav">...</nav> <input type="email" autocomplete="email">',
  }),
  'auth-cognitive-test-no-exception-aaa': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<form><input type="password" autocomplete="off"><div class="g-recaptcha"></div></form>',
    ),
    after:
      '<form><input type="password" autocomplete="current-password"><button type="button">Entrar com Passkey / Link mágico</button></form>',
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
  'video-sign-language-missing-aaa': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<video controls src="institucional.mp4"><track kind="captions" src="leg.vtt" srclang="pt-BR" label="Português"></video>',
    ),
    after:
      '<video controls src="institucional-libras.mp4"><track kind="captions" src="leg.vtt" srclang="pt-BR" label="Português"></video>\n<a href="/video-libras">Versão com intérprete de Libras</a>',
  }),
  'inline-foreign-language-unmarked': (issue) => ({
    before: fallbackSnippet(issue, '<p>Leia nossos Terms and Privacy Policy antes de enviar.</p>'),
    after: '<p>Leia nossos <span lang="en">Terms and Privacy Policy</span> antes de enviar.</p>',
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
  'apg-composite-arrow-nav-broken': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<div role="tablist"><button role="tab">A</button><button role="tab">B</button></div>',
    ),
    after:
      'tablist.addEventListener("keydown", (e) => { /* ArrowRight/ArrowLeft/Home/End movem tabindex="0" e focus() */ });',
  }),
  'apg-combobox-keyboard-broken': (issue) => ({
    before: fallbackSnippet(issue, '<input role="combobox" aria-expanded="false">'),
    after:
      'combobox.addEventListener("keydown", (e) => { if (e.key === "ArrowDown") openListbox(); if (e.key === "Escape") closeListbox(); });',
  }),
  'apg-slider-keyboard-broken': (issue) => ({
    before: fallbackSnippet(
      issue,
      '<div role="slider" tabindex="0" aria-valuenow="50" aria-valuemin="0" aria-valuemax="100"></div>',
    ),
    after:
      'slider.addEventListener("keydown", (e) => { /* ArrowRight/ArrowUp incrementam aria-valuenow; ArrowLeft/ArrowDown decrementam */ });',
  }),
  'spa-route-title-not-updated': (issue) => ({
    before: fallbackSnippet(issue, 'history.pushState({}, "", "/servicos");'),
    after: 'history.pushState({}, "", "/servicos");\ndocument.title = "Serviços — Portal Público";',
  }),
  'spa-route-focus-not-managed': (issue) => ({
    before: fallbackSnippet(issue, '<main><h1>Nova Tela</h1></main>'),
    after:
      '<main id="conteudo" tabindex="-1"><h1>Nova Tela</h1></main>\n<script>document.getElementById("conteudo").focus();</script>',
  }),
  'live-region-injected-with-content': (issue) => ({
    before: fallbackSnippet(issue, 'container.innerHTML = \'<div role="status">Salvo!</div>\';'),
    after:
      '<div id="live-status" role="status" aria-live="polite"></div>\n<script>document.getElementById("live-status").textContent = "Salvo!";</script>',
  }),
  'live-region-assertive-overuse': (issue) => ({
    before: fallbackSnippet(issue, '<div role="alert" aria-live="assertive">Carregando...</div>'),
    after: '<div role="status" aria-live="polite">Carregando resultados...</div>',
  }),
  'design-token-contrast-failure': (issue) => ({
    before: fallbackSnippet(issue, '--text-muted: #94a3b8; /* sobre --bg-page: #ffffff */'),
    after: `--text-muted: ${issue.suggestedColorHex || '#475569'}; /* >= 4.5:1 sobre --bg-page: #ffffff */`,
  }),
  ...FIX_EXAMPLE_BUILDERS_V7,
  ...FIX_EXAMPLE_BUILDERS_V8,
};

/**
 * Resolve a URL oficial da documentação W3C Understanding WCAG 2.2 a partir do código do critério (ex.: "1.4.3").
 */
export function resolveWcagReferenceUrl(wcagCriterion: string): string | undefined {
  const match = wcagCriterion.match(/\b(\d+\.\d+\.\d+)\b/);
  if (!match) {
    return undefined;
  }
  const slug = WCAG_SLUGS[match[1]];
  if (!slug) {
    return undefined;
  }
  return `${WCAG_UNDERSTANDING_BASE}/${slug}.html`;
}

/**
 * Gera um exemplo prático Antes/Depois para o `ruleId` de uma falha ou aviso de acessibilidade.
 */
export function buildIssueFixExample(issue: AuditIssue): IssueFixExample | undefined {
  const builder = FIX_EXAMPLE_BUILDERS[issue.ruleId];
  if (!builder) {
    return undefined;
  }
  return builder(issue);
}

/**
 * Enriquece um `AuditIssue` com `wcagUrl` e `fixExample` sem sobrescrever exemplos específicos já preenchidos.
 */
export function enrichIssueWithRemediation(issue: AuditIssue): AuditIssue {
  const wcagUrl = issue.wcagUrl ?? resolveWcagReferenceUrl(issue.wcagCriterion);
  const fixExample = issue.fixExample ?? buildIssueFixExample(issue);
  const emagRecommendation =
    issue.emagRecommendation ?? resolveEmagRecommendation(issue.wcagCriterion, issue.ruleId);
  const compliance = resolveComplianceReferences(issue.wcagCriterion, issue.ruleId);
  const en301549Clause = issue.en301549Clause ?? compliance.en301549Clause;
  const rgaaCriterion = issue.rgaaCriterion ?? compliance.rgaaCriterion;
  return enrichIssueWithDisabilityImpact({
    ...issue,
    confidence: issue.confidence ?? resolveRuleConfidence(issue.ruleId),
    wcagUrl,
    fixExample,
    ...(emagRecommendation ? { emagRecommendation } : {}),
    ...(en301549Clause ? { en301549Clause } : {}),
    ...(rgaaCriterion ? { rgaaCriterion } : {}),
  });
}
