# Extensão Chrome / Edge DevTools — WCAG Accessibility Auditor v17.0

Extensão Manifest V3 100% local (sem envio de dados para servidores externos).

> **Manual completo da interface (HTML/PDF):** abra [`docs/manual-interface.html`](../../docs/manual-interface.html) para consultar todos os botões do Painel e do DevTools (o que fazem, objetivo e resultado). Regras permanentes de hints e atualização do manual em [`AGENTS.md`](../../AGENTS.md).

## Recursos principais

- Auditoria WCAG 2.2 (A/AA/AAA), **Usabilidade (Heurísticas de Nielsen / ISO 9241-110)** com nota separada `UX`, **Segurança Frontend (OWASP/ASVS/LGPD)** com nota separada `SEC` e captura automática de headers HTTP da resposta principal, eMAG 3.1 (incluindo barra de acessibilidade), EN 301 549 e RGAA 4.1 (`449` regras catalogadas).
- **Novidades v11.0**: filtro **`Segurança`**, exibição de nota **`SEC`**, captura de cabeçalhos HTTP via `chrome.devtools.network`, botão **`🪟 Modal Aberto`**, botão **`📝 Forms`** e suporte às **40 novas regras v11.0**.
- **Novidades v10.0**: **Teste de Formatos Tolerantes (`🧪 Formatos`)**, **Detector de Timers de Sessão em runtime (WCAG 2.2.1)**, **Idioma Real vs `<html lang>`**, **Pacotes por Tipo de Página**, **"Como reproduzir em 30s" nos cards**, **Mapa Anotado da Página (PNG/SVG)**, **Calibração de Falsos Positivos (`.a11yrc.json`)**, **Tour de Primeiro Uso (5 passos)** e **9 novas regras v10.0** (`usability-ambiguous-repeated-button-names`, `css-hover-only-reveal-no-focus`, `usability-placeholder-lorem-ipsum-content`, `usability-generic-document-title`, `usability-restrictive-maxlength`, `usability-text-selection-or-copy-blocked`, `usability-scroll-jacking`, `usability-oversized-image-asset`, `usability-empty-table-without-message`).
- **Novidades v9.9**: **Verificador real de Skip-Link (`⏭ Skip-Link`)**, **Matriz Visual da Paleta (`🎨 Paleta`, WCAG + APCA)**, **Galeria Visual de Mídias & Alt Texts**, **Pílula Flutuante Minimizada**, **Atalhos `J/K/H/F/X/C` no Modo Foco**, **Exportar/Importar Preset da Equipe**, **Simulador +35% Texto / RTL**, **Laboratório interativo de `aria-live`**, **WCAG 1.4.1 em controles de UI** e **paridade estática (+6 regras `src-*`)** + 9 novas regras DOM v9.9.
- **Novidades v9.8**: **Tema Escuro automático/alternável**, **`🖨️ Impressão (@media print)`**, **`📤 Resumo curto`** (Teams/Slack/SEI), **`🤖 Prompt IA`** em cada card e suporte às 9 novas regras v9.8.
- **Novidades v9.7**: **Semáforo de Prontidão** (`🔴 Bloqueada` / `🟡 Com ressalvas` / `🟢 Pronta`), **Modo Foco (1 erro por vez)**, **`🧪 Testar Form`** (validação simulada de formulários sem envio real), correlação automática de erros de rede `4xx/5xx` com `background-image`/CSS/fontes (`usability-broken-css-or-font-asset`) e suporte às 10 novas regras v9.7.
- **Novidades v9.6**: detecção real de **botão morto** (`usability-dead-button-no-listener`) via `getEventListeners` na aba inspecionada (com proteção contra falsos positivos de React/Vue/Angular), botão **`👁️ Segurar p/ original`** para comparar Antes × Depois, **`👁️ Ver página limpa` / `👁️ Desmarcar`**, títulos clicáveis em modo agrupado (`Dev`), busca + **`⚠ Só com problema`** na aba `Estrutura` e chips dinâmicos de `id`s reais nos campos rápidos.
- **Interface v9.5 simplificada**: seletor de **Persona** (`Padrão`, `Dev`, `QA`, `Conteúdo`, `Gestor`), cabeçalho enxuto com `⚡ Pacotes ▾` e `⋯ Mais ▾`, `Filtros avançados (N)` recolhível, menu único `⬇ Exportar ▾`, alternância `Simples` / `Avançado`, stepper `Erro X de Y`, busca com negação `-` e prefixos (`wcag:`, `regra:`, `nivel:`, `tag:`, `autofix:`, `regiao:`, `tipo:`, `impacto:`, `confianca:`, `seletor:`), chips rápidos, filtros salvos, jornada multi-tela, **Saúde de Runtime (HTTP 4xx/5xx)** e **Paleta Rápida (`Ctrl+K`)**.
- **Modo Editor de Conteúdo (`✍️ Editor de Conteúdo`)** usando a lista canônica `getContentEditorRuleIds()` do núcleo (sem regex duplicada) e filtro dedicado por categoria **Usabilidade** para facilitar triagem entre equipe editorial/CMS e desenvolvimento.
- Exibição de **deficiências afetadas (EN 301 549 Cláusula 4.2)** com intensidade (`Bloqueia` / `Dificulta` / `Incomoda`), **tecnologias assistivas** e explicação **"Como isso afeta"** em cada ocorrência, além de filtro dedicado por deficiência.
- Inspeção direta do elemento no painel Elements e exportação em **HTML, JSON, SARIF 2.1.0, VPAT 2.5, EARL 1.0, ZIP de Evidências (com Declaração), Declaração de Acessibilidade (MD), Jira CSV e Azure DevOps CSV**.
- **Controle do Narrador do Windows (`Narrator.exe`) em 1 clique** a partir do elemento focado (via Native Messaging Host opcional no Windows, com fallback `Win + Ctrl + Enter`).
- **Árvore de Estrutura (`🌳 Estrutura`)**: lista navegável de landmarks, cabeçalhos `H1–H6` (com alertas de salto de nível), links e botões.
- **Captura de evidência visual (`📷 Evidência`)**: destaca o elemento e captura print PNG da aba visível, embutido no relatório HTML e no ZIP de evidências.
- **Correção ao vivo em 1 clique + Ajuste manual (`⚡ Corrigir` / `↩ Desfazer` / `✏️ HTML`)**: aplique correções confiáveis em 1 clique (individualmente ou em lote com `⚡ Aplicar automáticas`), faça ajuste manual com aplicação automática ao digitar (`Ctrl+Enter` aplica na hora) e exporte as alterações em Markdown (`Copiar alterações`), patch unificado (`Copiar .diff`) ou bundle JSON (`Baixar .json` para `npm run audit:patch`).
- **Revalidação instantânea por elemento (`✓ Passou na regra`)**: reexecuta apenas a regra do card logo após aplicar uma correção, sem reauditar a página inteira.
- **Campos rápidos por atributo**: inputs inline diretos nos cards para `alt`, `aria-label`, `title`, `lang`, `<title>`, texto de link/título, `autocomplete` e `<label>`, com chips como `Decorativa (alt="")`.
- **Seletor/slider interativo de contraste (`🎨 Contraste`)**: color pickers, slider de luminosidade, atalhos `Auto AA` / `Auto AAA` e leitura WCAG + APCA Lc ao vivo.
- **Gravador de jornada de teclado (`⏺ Gravar Teclado`)**: registra `Tab`/`Shift+Tab`/`Enter`/`Space`/`Escape`/setas na aba inspecionada e exporta teste `*.spec.ts` do Playwright.
- **Auditoria de anexos e mídia em 1 clique (`📎 Anexos`)**: baixa e audita `.pdf`, `.docx`, `.xlsx`, `.pptx`, `.vtt` e `.srt` direto pela extensão (superando CORS via `host_permissions`) e verifica legendas em `<video>`/`<audio>`.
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
