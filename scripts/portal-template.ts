function escapeHtmlAttribute(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlText(raw: string): string {
  return raw.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/**
 * Gera o portal HTML local (`dist/index.html`) com Bookmarklet, Script de Console/Snippets
 * e ambiente de demonstração completo cobrindo WCAG A/AA, `aria-hidden`, Shadow DOM e Linguagem Simples (`v1.10`).
 */
export function buildPortalHtml(consoleBundle: string, bookmarkletHref: string): string {
  const safeConsoleText = escapeHtmlText(consoleBundle);
  const safeBookmarkletAttr = escapeHtmlAttribute(bookmarkletHref);
  const safeJsonBundle = JSON.stringify(consoleBundle).replace(/<\//g, '<\\/');

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Validador de Acessibilidade Corporativa v1.10 — WCAG A/AA + Linguagem Simples</title>
  <style>
    body { font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; background: #f8fafc; color: #0f172a; margin: 0; line-height: 1.6; }
    .skip-link { position: absolute; left: -9999px; top: 8px; background: #0f172a; color: #fff; padding: 8px 14px; border-radius: 6px; font-weight: 700; z-index: 1000; }
    .skip-link:focus { left: 12px; }
    header { background: #0f172a; color: #ffffff; padding: 28px 20px; }
    .wrap { max-width: 1060px; margin: 0 auto; padding: 0 20px; }
    h1 { margin: 0 0 8px; font-size: 26px; }
    main { padding: 28px 0 60px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 18px; margin-bottom: 28px; }
    .card { background: #ffffff; border: 1px solid #cbd5e1; border-radius: 10px; padding: 20px; box-shadow: 0 2px 8px rgba(15, 23, 42, 0.05); }
    .bookmarklet-btn { display: inline-block; background: #1d4ed8; color: #ffffff; text-decoration: none; font-weight: 800; padding: 11px 18px; border-radius: 8px; border: 2px dashed #93c5fd; margin-top: 8px; cursor: grab; }
    .bookmarklet-btn:hover { background: #1e40af; }
    .btn { background: #0f172a; color: #ffffff; border: none; border-radius: 7px; padding: 10px 16px; font-size: 14px; font-weight: 700; cursor: pointer; }
    .btn:hover { background: #1e293b; }
    .btn-primary { background: #1d4ed8; }
    .btn-primary:hover { background: #1e40af; }
    .btn-disabled-demo { background: #f1f5f9; color: #94a3b8; border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 12px; font-size: 13px; }
    .tiny-btn { width: 18px; height: 18px; padding: 0; font-size: 11px; line-height: 18px; border: 1px solid #334155; background: #ffffff; color: #0f172a; border-radius: 3px; cursor: pointer; }
    textarea { width: 100%; height: 110px; font-family: ui-monospace, Consolas, monospace; font-size: 12px; padding: 10px; border: 1px solid #94a3b8; border-radius: 6px; margin-top: 8px; background: #f8fafc; color: #0f172a; }
    .demo-zone { background: #ffffff; border: 2px solid #cbd5e1; border-radius: 10px; padding: 22px; }
    .demo-row { display: flex; flex-wrap: wrap; gap: 14px; align-items: center; margin-top: 12px; }
    .tiny-pair { display: inline-flex; gap: 4px; align-items: center; }
    .reverse-row { display: flex; flex-direction: row-reverse; gap: 12px; justify-content: flex-end; margin-top: 12px; }
    .low-contrast-text { color: #94a3b8; background: #ffffff; font-size: 14px; }
    .large-ok-text { color: #767676; background: #ffffff; font-size: 24px; font-weight: 700; margin: 8px 0; }
    .fake-link { color: #1d4ed8; text-decoration: underline; cursor: pointer; }
    .bad-inline-link { color: #334155; text-decoration: none; }
    label { font-weight: 600; display: block; margin-bottom: 4px; }
    input[type="text"] { padding: 8px 10px; border: 1px solid #64748b; border-radius: 6px; font-size: 14px; }
    .weak-input { padding: 8px 10px; border: 1px solid #e2e8f0; border-radius: 6px; font-size: 14px; background: #ffffff; color: #0f172a; }
    .weak-input::placeholder { color: #cbd5e1; opacity: 1; }
    .shadow-demo-box { margin-top: 12px; padding: 12px; border: 1px dashed #64748b; border-radius: 8px; background: #f8fafc; }
    .feedback { margin-left: 10px; font-weight: 700; color: #166534; }
  </style>
</head>
<body>
  <a class="skip-link" href="#conteudo-principal">Pular para o conteúdo principal</a>
  <header>
    <div class="wrap">
      <h1>Validador de Acessibilidade Web v1.10 — Sites Internos</h1>
      <p>Ferramenta 100% local (sem envio de dados externos) para validar <strong>ordem de teclado (Tab + Rastreador ao Vivo)</strong>, <strong>contraste + 1.4.11 + Espaçamento 1.4.12</strong>, <strong>leitor de tela + WAI-ARIA + Shadow DOM/slots</strong>, <strong>Linguagem Simples / Sem Gênero / Clareza</strong>, <strong>inspetor conta-gotas</strong>, <strong>simuladores visuais</strong> e <strong>checklist manual persistente</strong>.</p>
    </div>
  </header>

  <main id="conteudo-principal" class="wrap">
    <div class="grid">
      <section class="card">
        <h2>Opção 1: Bookmarklet (Favorito)</h2>
        <p>Arraste o botão abaixo para a sua <strong>Barra de Favoritos</strong> (Ctrl+Shift+B). Depois, abra qualquer sistema interno autenticado e clique no favorito para auditar a tela atual.</p>
        <a class="bookmarklet-btn" href="${safeBookmarkletAttr}">Auditar Acessibilidade (WCAG)</a>
      </section>

      <section class="card">
        <h2>Opção 2: Chrome / Edge Snippets (Recomendado)</h2>
        <p>No <strong>Chrome ou Edge</strong>, pressione <strong>F12 &rarr; Sources (Origens) &rarr; Snippets (Trechos)</strong>, crie um snippet chamado <code>wcag-audit</code>, cole o script abaixo e execute em qualquer aba aberta com <strong>Ctrl + Enter</strong> (fica salvo para sempre).</p>
        <div>
          <button id="copy-script-btn" type="button" class="btn">Copiar Script (Console / Snippet)</button>
          <span id="copy-feedback" class="feedback" aria-live="polite"></span>
        </div>
        <label for="console-script-box" style="margin-top: 10px;">Código autocontido (IIFE):</label>
        <textarea id="console-script-box" readonly>${safeConsoleText}</textarea>
      </section>
    </div>

    <section class="demo-zone">
      <h2>Ambiente de Demonstração (Intranet Simulada v1.10)</h2>
      <p>Clique no botão abaixo para executar o validador ao vivo nesta própria página e inspecionar falhas propositais e exemplos aprovados em todas as categorias.</p>
      <button id="run-demo-btn" type="button" class="btn btn-primary">Executar Validador Nesta Página</button>

      <h3>1. Teclado, Foco e Tamanho de Alvo</h3>
      <div class="demo-row">
        <a href="#sec-ok">Manual de Benefícios (Link OK)</a>
        <a class="fake-link">Botão falso em &lt;a&gt; sem href (Falha 2.1.1)</a>
        <div class="fake-link" onclick="return false;">Cartão clicável em &lt;div&gt; (Falha 2.1.1)</div>
        <button type="button" class="btn focus:outline-none">Sem anel de foco (Aviso 2.4.7)</button>
        <div class="tiny-pair">
          <button type="button" class="tiny-btn">1</button>
          <button type="button" class="tiny-btn">2</button>
        </div>
      </div>
      <div class="reverse-row">
        <button type="button" class="btn">Botão B (DOM 1º, visual à direita)</button>
        <button type="button" class="btn">Botão A (DOM 2º, visual à esquerda)</button>
      </div>

      <h3>2. Contraste (Texto, Placeholder, Controles Inativos e 1.4.11)</h3>
      <p class="low-contrast-text">Este parágrafo de 14px usa cinza #94a3b8 sobre branco #ffffff (falha 1.4.3 com sugestão #HEX).</p>
      <p class="large-ok-text">Este título de 24px negrito usa #767676 sobre branco (4.54:1 — aprovado para texto grande &ge; 3.0:1).</p>
      <p>Confira os detalhes no <a class="bad-inline-link" href="#norma">documento interno de normas</a> sem sublinhado e quase sem diferença de cor (falha 1.4.1).</p>
      <div class="demo-row">
        <button type="button" class="btn-disabled-demo" disabled>Ação desabilitada (Isenta 1.4.3)</button>
        <div>
          <label for="campo-borda-fraca">Campo com borda e placeholder fracos (1.4.11 + 1.4.3)</label>
          <input id="campo-borda-fraca" class="weak-input" type="text" placeholder="Placeholder baixo contraste">
        </div>
      </div>

      <h3>3. Leitor de Tela, WAI-ARIA, Label in Name e aria-hidden="true"</h3>
      <div class="demo-row">
        <div>
          <label for="campo-matricula">Matrícula (com &lt;label&gt; OK)</label>
          <input id="campo-matricula" type="text" placeholder="Ex.: 12345">
        </div>
        <div>
          <input type="text" placeholder="Campo apenas com placeholder (Falha 3.3.2)">
        </div>
        <div>
          <label for="campo-invalido">CPF (aria-invalid sem erro vinculado)</label>
          <input id="campo-invalido" type="text" aria-invalid="true">
        </div>
        <img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='36'%3E%3Crect width='64' height='36' fill='%231d4ed8'/%3E%3C/svg%3E" width="64" height="36">
        <img alt="" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='36'%3E%3Crect width='64' height='36' fill='%2364748b'/%3E%3C/svg%3E" width="64" height="36">
      </div>
      <div class="demo-row">
        <button type="button" class="btn"><svg width="14" height="14" viewBox="0 0 14 14"><circle cx="7" cy="7" r="6" fill="#fff"/></svg> Baixar (SVG sem aria-hidden)</button>
        <button type="button" class="btn" aria-label="Enviar formulário">Salvar (Falha Label in Name 2.5.3)</button>
        <a href="#manual" title="Manual Técnico">Manual Técnico</a>
        <div role="checkbox" tabindex="0">Aceitar termos (falta aria-checked)</div>
      </div>
      <div class="demo-row">
        <span>Plano:</span>
        <label><input type="radio" name="demo-plano" value="a"> Padrão</label>
        <label><input type="radio" name="demo-plano" value="b"> Completo</label>
      </div>
      <nav aria-label="Trilha de navegação" class="demo-row">
        <a href="#inicio">Início</a>
        <span>/</span>
        <a href="#rh">RH</a>
        <span aria-hidden="true">/</span>
        <a href="#ferias">Férias</a>
      </nav>

      <h3>4. Web Component (Shadow DOM aberto) e Regras WCAG 2.1/2.2</h3>
      <div class="demo-row">
        <div>
          <label for="campo-email-sem-ac">E-mail corporativo (sem autocomplete 1.3.5)</label>
          <input id="campo-email-sem-ac" type="email" placeholder="nome@empresa.local">
        </div>
        <a href="https://intranet.local/politica" target="_blank">Política externa (target="_blank" sem aviso)</a>
        <a href="#cartao-aninhado">Abrir cartão <button type="button" class="btn">Ação aninhada (4.1.2)</button></a>
        <div class="toast" style="padding: 6px 10px; background: #e0f2fe; border: 1px solid #7dd3fc; border-radius: 6px;">Toast visível sem aria-live (4.1.3)</div>
        <img alt="IMG_001.png" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='36'%3E%3Crect width='64' height='36' fill='%230f766e'/%3E%3C/svg%3E" width="64" height="36">
      </div>
      <div id="demo-shadow-widget" class="shadow-demo-box"></div>

      <h3>5. Linguagem Simples, Sem Gênero e Textos Dúbios</h3>
      <div class="demo-row" style="display: grid; gap: 8px;">
        <p>Outrossim, faz-se mister efetuar o pagamento da solicitação doravante.</p>
        <p>O aluno deve aguardar o avaliador.</p>
        <p>Erro no servidor web de autenticação.</p>
        <p>Não deixe de enviar o mesmo em tempo hábil.</p>
        <p>Clique em Salvar para guardar seu pedido.</p>
      </div>
    </section>
  </main>

  <script>
    const bundleCode = ${safeJsonBundle};
    document.getElementById('copy-script-btn').addEventListener('click', async () => {
      const feedback = document.getElementById('copy-feedback');
      try {
        await navigator.clipboard.writeText(bundleCode);
        feedback.textContent = 'Copiado!';
      } catch {
        const box = document.getElementById('console-script-box');
        box.select();
        document.execCommand('copy');
        feedback.textContent = 'Selecionado e copiado!';
      }
    });
    document.getElementById('run-demo-btn').addEventListener('click', () => {
      const scriptEl = document.createElement('script');
      scriptEl.textContent = bundleCode;
      document.body.appendChild(scriptEl);
      scriptEl.remove();
    });
    const shadowHost = document.getElementById('demo-shadow-widget');
    if (shadowHost && typeof shadowHost.attachShadow === 'function') {
      const shadow = shadowHost.attachShadow({ mode: 'open' });
      shadow.innerHTML = '<div style="background:#ffffff;padding:8px;"><button id="shadow-ok" type="button">Botão no Shadow DOM (OK)</button> <span id="shadow-low" style="color:#94a3b8;font-size:14px;">Texto fraco no Shadow DOM</span> <img id="shadow-img" width="24" height="24" src="data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 width=%2724%27 height=%2724%27/%3E"></div>';
    }
  </script>
</body>
</html>`;
}
