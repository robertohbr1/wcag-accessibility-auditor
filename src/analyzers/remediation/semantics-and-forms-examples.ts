import { fallbackSnippet, FixExampleBuilder } from './wcag-urls';

/**
 * Exemplos práticos Antes/Depois para semântica HTML, WAI-ARIA, formulários,
 * linguagem simples, regiões vivas, sessão e consistência de navegação.
 */
export const SEMANTICS_AND_FORMS_EXAMPLES: Readonly<Record<string, FixExampleBuilder>> = {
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
  'consistent-help-missing-contact': () => ({
    before: '<footer><p>© Empresa</p></footer>',
    after: '<footer><a href="/ajuda">Central de Ajuda e Suporte</a></footer>',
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
  'heading-or-label-not-descriptive': (issue) => ({
    before: fallbackSnippet(issue, '<h2>Seção</h2>'),
    after: '<h2>Benefícios e Vale-Alimentação</h2>',
  }),
  'sensory-characteristics-instruction': (issue) => ({
    before: fallbackSnippet(issue, 'Clique no botão vermelho à direita para continuar.'),
    after: 'Clique no botão "Cancelar pedido" (vermelho, à direita) para continuar.',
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
  'inline-foreign-language-unmarked': (issue) => ({
    before: fallbackSnippet(issue, '<p>Leia nossos Terms and Privacy Policy antes de enviar.</p>'),
    after: '<p>Leia nossos <span lang="en">Terms and Privacy Policy</span> antes de enviar.</p>',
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
};
