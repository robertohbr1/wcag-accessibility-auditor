# Regras Permanentes do Projeto — WCAG Accessibility Auditor

Este arquivo define regras obrigatórias que qualquer desenvolvedor ou agente de IA **DEVE** seguir em todas as alterações deste repositório.

## 1. Hints obrigatórios em 100% dos botões e controles interativos

Todo botão (`<button>`), cabeçalho clicável de dropdown (`<summary>`) ou controle interativo adicionado ou alterado **deve** ter um hint explicativo claro e não redundante:

- **Painel Flutuante (`src/ui/*`)**:
  1. Adicionar ou atualizar a chave em `src/ui/panel-hints-data.ts` (`PanelHintKey` e `PANEL_HINTS`) com `title` curto e `description` objetiva.
  2. Aplicar o hint no elemento usando `applyControlHint(el, 'chave')` (ou `applyRawHint(el, titulo, descricao)` em botões dinâmicos com contexto próprio).
- **Extensão Chrome DevTools (`extensions/chrome-devtools/panel.html` e `panel-renderer.js`)**:
  1. Definir os atributos `data-hint-title="..."` e `data-hint="..."` em todo `<button>` e `<summary>`.
- **Validação obrigatória**:
  - O teste de guarda em `tests/panel-accessibility.test.ts` (`guarantees data-hint on 100% of main Panel controls and DevTools panel.html buttons`) deve passar sem exceções.

## 2. Atualização obrigatória do Manual Completo da Interface (`docs/manual-interface.html`)

Sempre que um novo recurso, botão, aba, filtro, simulador, modal ou exportador for **criado ou alterado** (no Painel Flutuante ou na Extensão Chrome DevTools):

1. Atualizar os dados do manual em `src/docs/manual-panel-entries.ts` e/ou `src/docs/manual-devtools-entries.ts`, descrevendo obrigatoriamente:
   - **O que faz** (`whatItDoes`);
   - **Qual o objetivo** (`objective`);
   - **Como o resultado é apresentado** (`resultPresentation`).
2. Regenerar o manual HTML imprimível em PDF executando:
   - `npm run docs:manual` (ou `npm run build`, que também atualiza `docs/manual-interface.html`).
3. Garantir a aprovação do teste de guarda `tests/manual-interface-docs.test.ts`, que verifica:
   - cobertura de 100% das chaves de `PANEL_HINTS` em `MANUAL_PANEL_ENTRIES`;
   - cobertura de 100% dos `<button id="...">` de `extensions/chrome-devtools/panel.html` em `MANUAL_DEVTOOLS_ENTRIES`;
   - campos obrigatórios preenchidos e sincronia exata com `docs/manual-interface.html`.

## 3. Documentação e versionamento

- Em novas versões ou mudanças relevantes de funcionalidade/regras, atualizar também `README.md`, `CHANGELOG.md`, `package.json`, `extensions/chrome-devtools/manifest.json`, `extensions/chrome-devtools/panel.html`, `extensions/chrome-devtools/README.md` e `scripts/portal-template.ts`.
