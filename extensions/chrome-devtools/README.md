# Extensão Chrome / Edge DevTools — WCAG Accessibility Auditor

Extensão Manifest V3 100% local (sem envio de dados para servidores externos).

## Como instalar localmente

1. Execute `npm run build` na raiz do repositório para gerar e sincronizar os bundles em `extensions/chrome-devtools/lib/`.
2. Abra `chrome://extensions` (ou `edge://extensions`) no navegador.
3. Ative **Modo do desenvolvedor**.
4. Clique em **Carregar sem compactação** e selecione a pasta `extensions/chrome-devtools`.
5. Abra qualquer site, pressione **F12** e acesse a aba **WCAG Auditor**, ou clique no ícone da extensão para abrir o overlay visual diretamente na página.
