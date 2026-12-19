# Extensão Chrome / Edge DevTools — WCAG Accessibility Auditor v9.1

Extensão Manifest V3 100% local (sem envio de dados para servidores externos).

## Recursos principais

- Auditoria WCAG 2.2 (A/AA/AAA), **Usabilidade (Heurísticas de Nielsen / ISO 9241-110)** com nota separada `UX`, eMAG 3.1 (incluindo barra de acessibilidade), EN 301 549 e RGAA 4.1 (`212` regras catalogadas).
- **Modo Editor de Conteúdo (`✍️ Editor de Conteúdo`)** usando a lista canônica `getContentEditorRuleIds()` do núcleo (sem regex duplicada) e filtro dedicado por categoria **Usabilidade** para facilitar triagem entre equipe editorial/CMS e desenvolvimento.
- Exibição de **deficiências afetadas (EN 301 549 Cláusula 4.2)** com intensidade (`Bloqueia` / `Dificulta` / `Incomoda`), **tecnologias assistivas** e explicação **"Como isso afeta"** em cada ocorrência, além de filtro dedicado por deficiência.
- Inspeção direta do elemento no painel Elements e exportação em **HTML, JSON, SARIF 2.1.0, VPAT 2.5, EARL 1.0, ZIP de Evidências (com Declaração), Declaração de Acessibilidade (MD), Jira CSV e Azure DevOps CSV**.
- **Controle do Narrador do Windows (`Narrator.exe`) em 1 clique** a partir do elemento focado (via Native Messaging Host opcional no Windows, com fallback `Win + Ctrl + Enter`).
- **Árvore de Estrutura (`🌳 Estrutura`)**: lista navegável de landmarks, cabeçalhos `H1–H6` (com alertas de salto de nível), links e botões.
- **Captura de evidência visual (`📷 Evidência`)**: destaca o elemento e captura print PNG da aba visível, embutido no relatório HTML e no ZIP de evidências.
- **Editor ao vivo de HTML sugerido (`✏️ Testar HTML`)**: edite a sugestão e aplique/restaure diretamente na página sem recarregar.
- Controles **Ocultar opções**, **Ocultar filtros** e **Ocultar/Mostrar Por onde começar**.
- **Hints/tooltips acessíveis (WCAG 1.4.13)** (`Sem Hints` padrão, `Hints (3s)` ou `Hints Fixos`).

## Como instalar localmente

1. Execute `npm run build` na raiz do repositório para gerar e sincronizar os bundles em `extensions/chrome-devtools/lib/`.
2. Abra `chrome://extensions` (ou `edge://extensions`) no navegador.
3. Ative **Modo do desenvolvedor**.
4. Clique em **Carregar sem compactação** e selecione a pasta `extensions/chrome-devtools`.
5. Abra qualquer site, pressione **F12** e acesse a aba **WCAG Auditor**, ou clique no ícone da extensão para abrir o overlay visual diretamente na página.

## Opcional — Ligar/desligar o Narrador real do Windows (`Narrator.exe`) em 1 clique

1. Copie o **ID da extensão** em `chrome://extensions` (ou `edge://extensions`).
2. No PowerShell, execute:
   ```powershell
   .\extensions\chrome-devtools\native-host\install-windows-narrator-host.ps1 -ExtensionId <SEU_ID_DA_EXTENSAO>
   ```
3. Para remover o registro depois:
   ```powershell
   .\extensions\chrome-devtools\native-host\uninstall-windows-narrator-host.ps1
   ```
