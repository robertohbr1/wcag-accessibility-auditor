# Extensão Chrome / Edge DevTools — WCAG Accessibility Auditor v5.0

Extensão Manifest V3 100% local (sem envio de dados para servidores externos).

## Recursos principais

- Auditoria WCAG 2.2 (A/AA/AAA), eMAG 3.1, EN 301 549 e RGAA 4.1.
- Exibição de **deficiências afetadas (EN 301 549 Cláusula 4.2)** com intensidade (`Bloqueia` / `Dificulta` / `Incomoda`), **tecnologias assistivas** e explicação **"Como isso afeta"** em cada ocorrência, além de filtro dedicado por deficiência.
- Inspeção direta do elemento no painel Elements e exportação em **HTML, JSON, SARIF 2.1.0 e VPAT 2.5**.
- Controles **Ocultar opções** e **Ocultar filtros** para ampliar a área de visualização dos erros.
- **Hints/tooltips acessíveis (WCAG 1.4.13)** via mouse, teclado (`Tab`) e `Esc` explicando `Nível AAA`, perfis normativos, `SARIF`, `VPAT`, deficiências EN 301 549 e `Inspecionar nó`.

## Como instalar localmente

1. Execute `npm run build` na raiz do repositório para gerar e sincronizar os bundles em `extensions/chrome-devtools/lib/`.
2. Abra `chrome://extensions` (ou `edge://extensions`) no navegador.
3. Ative **Modo do desenvolvedor**.
4. Clique em **Carregar sem compactação** e selecione a pasta `extensions/chrome-devtools`.
5. Abra qualquer site, pressione **F12** e acesse a aba **WCAG Auditor**, ou clique no ícone da extensão para abrir o overlay visual diretamente na página.
