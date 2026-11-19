# Validador de Acessibilidade Web (WCAG Nível A + Contraste 1.4.3 — v1.4)

Ferramenta autocontida (Bookmarklet e Script de Console) para auditar páginas internas corporativas diretamente na aba aberta e autenticada no **Google Chrome** ou **Microsoft Edge**, sem necessidade de instalar extensões e sem envio de dados para servidores externos.

## O que a ferramenta valida

### 1. Disposição dos links e navegação por teclado

- **Sequência real de `Tab`** (`tabindex > 0` em ordem crescente seguido de `tabindex === 0` na ordem do DOM), exibida como badges numerados e trilha visual na página.
- **WCAG 2.4.3 (Ordem do Foco - Nível A)**: detecta saltos visuais para cima (`> 60px`) ou recuos na mesma linha entre paradas consecutivas de `Tab`, além de alertar sobre uso de `tabindex > 0`.
- **WCAG 2.1.1 (Teclado - Nível A)**: sinaliza elementos `<a>` sem `href` com conteúdo/clique e elementos com `role` interativa (`button`, `link`, `tab`, `checkbox`, etc.) sem foco por teclado.
- **WCAG 2.4.1 (Ignorar Blocos - Nível A)**: verifica a presença de região `<main>` / `role="main"` ou link de salto inicial (_"Ir para o conteúdo principal"_).
- **WCAG 2.4.7 (Foco Visível - Aviso)**: identifica regras `:focus` em folhas de estilo acessíveis que suprimem `outline` (`none`/`0`) sem substituto visual evidente.

### 2. Contraste conforme o tamanho e peso da fonte

- **WCAG 1.4.3 (Contraste Mínimo - Nível AA)**:
  - **Texto normal** (`< 24px`, ou `< 18.66px` sem negrito): exige razão mínima de **4.5:1**.
  - **Texto grande** (`>= 24px`, ou `>= 18.66px` com `font-weight >= 700`): exige razão mínima de **3.0:1**.
  - **Resolução precisa de fundo (`v1.4`)**: combina a pilha visual real (`document.elementsFromPoint`), ancestrais DOM, gradientes CSS, `border-top` / `box-shadow: inset` e pseudo-elementos cobrindo o bloco (ignorando sublinhados e divisores decorativos).
  - **Amostragem de imagens de fundo (`background-image: url(...)`)**: pré-carrega e calcula a média de cor via `<canvas>` 2D ponderada pelo alfa, preservando cookies em intranets de mesma origem. Imagens externas bloqueadas por CORS são sinalizadas como **verificação manual** (aviso) em vez de gerar falso erro `1.00:1`.
  - **Formatos de cor e _skip links_**: suporta `rgb`/`rgba`, `hsl`/`hsla`, `color(srgb ...)`, hex, cores nomeadas e fallback Canvas 2D; ignora textos `.sr-only` / `.screen-reader-text` ocultos visualmente por `clip` ou posicionados fora da tela antes do foco.
- **WCAG 1.4.1 (Uso da Cor - Nível A)**: identifica links em blocos de texto corrido sem sublinhado (nem distinção por borda/peso) cujo contraste frente ao texto ao redor seja inferior a **3.0:1**, ignorando barras de atalhos e navegação.

### 3. Componentes lidos por leitores de tela (Nível A)

- Calcula **Nome Acessível** e **Função (`role`)** (`aria-labelledby`, `aria-label`, `<label for>` / envolvente, `alt`, `<legend>`, `<caption>`, `<title>` em `<svg>`, texto interno) e gera a prévia sequencial do anúncio falado.
- Valida:
  - **1.1.1 (Conteúdo Não Textual)**: `<img>` sem `alt` e elementos `role="img"` sem nome acessível (`alt=""` é tratado corretamente como decorativo).
  - **1.3.1 / 3.3.2 / 4.1.2 (Rótulos e Relações)**: campos de formulário sem `<label>`/`aria-label` (sinalizando quando há apenas `placeholder`), botões/links sem nome acessível, cabeçalhos vazios ou com salto de nível (`h1` para `h3`), tabelas de dados com `<td>` sem `<th>`, IDs duplicados referenciados por `for`/`aria-labelledby` e elementos focáveis presos dentro de `aria-hidden="true"`.
  - **2.4.2 (Página com Título)**: ausência de `<title>` preenchido.
  - **2.4.4 (Finalidade do Link)**: links com texto genérico/ambíguo sem descrição adicional (`"clique aqui"`, `"saiba mais"`, `"leia mais"`, `"ver mais"`, `"aqui"`, etc.).
  - **3.1.1 (Idioma da Página)**: ausência ou formato inválido de `lang` em `<html>`.

---

## Como executar no Google Chrome e Microsoft Edge

### Passo inicial: abrir o portal local (opcional)

Você pode abrir o arquivo `dist/index.html` diretamente no Chrome ou no Edge (clique duplo no Windows Explorer ou via PowerShell):

```powershell
Invoke-Item .\dist\index.html
```

Ele disponibiliza o botão do Bookmarklet, a cópia rápida do script e um **Ambiente de Demonstração** (_"Executar Validador Nesta Página"_) para testar imediatamente. Ao abrir o validador, confirme no topo do painel a etiqueta **`Validador WCAG A + Contraste v1.4`**.

---

### Opção 1 — Barra de Favoritos (Bookmarklet, 1 clique)

1. Abra `dist/index.html` no Chrome ou no Edge.
2. Exiba a Barra de Favoritos com **`Ctrl + Shift + B`**.
3. Arraste o botão azul **"Auditar Acessibilidade (WCAG A)"** para a Barra de Favoritos.
   - _Alternativa manual_: copie o conteúdo de `dist/bookmarklet.txt`, clique com o botão direito na Barra de Favoritos, escolha **Adicionar página** / **Add page** e cole no campo **URL**.
4. Navegue até o site interno autenticado da empresa e clique no favorito salvo.
5. Para fechar o validador, clique novamente no favorito ou no botão **`×`** do painel.

> **Importante:** na `v1.4`, o bookmarklet gerado tem **~72 KB** (`72.236 bytes`). Embora funcione localmente na barra de favoritos do Chrome/Edge, a sincronização de favoritos em nuvem pode limitar URLs acima de 64 KB — e políticas corporativas com CSP restritivo podem bloquear `javascript:`. Para esses cenários (e para manter sempre a versão mais recente sem limites), utilize a **Opção 2 (DevTools Snippets)** ou a **Opção 3 (Console)**.

---

### Opção 2 — DevTools Snippets / Trechos (Recomendado em ambientes corporativos)

O script fica salvo dentro do navegador e funciona mesmo quando políticas de segurança bloqueiam bookmarklets ou limites de URL se aplicam:

1. Copie o código usando o botão **"Copiar Script (Console / Snippet)"** em `dist/index.html` (ou copie o conteúdo de `dist/a11y-auditor.bundle.js`).
2. Com o Chrome ou Edge aberto, pressione **`F12`**:
   - **Chrome**: abra a aba **Sources** &rarr; no painel esquerdo clique em **`>>`** &rarr; **Snippets** &rarr; **+ New snippet**.
   - **Edge**: abra a aba **Sources** (ou **Origens**) &rarr; no painel esquerdo clique em **`>>`** &rarr; **Snippets** (ou **Trechos**) &rarr; **+ New snippet** / **Novo snippet**.
3. Nomeie o snippet (ex.: `wcag-audit`), cole o script e salve com **`Ctrl + S`**.
4. Em qualquer aba autenticada do sistema interno, abra o `F12` e pressione **`Ctrl + Enter`** com o snippet selecionado (ou clique com o botão direito no snippet &rarr; **Run** / **Executar**).

---

### Opção 3 — Console do DevTools (`F12 -> Console`)

1. Na página interna aberta e autenticada, pressione **`F12`** (ou `Ctrl + Shift + I`) e acesse a aba **Console**.
2. Caso o Chrome/Edge exiba um aviso bloqueando colagem na primeira utilização, digite `allow pasting` (ou `permitir colagem`) e pressione **`Enter`**.
3. Cole o conteúdo de `dist/a11y-auditor.bundle.js` e pressione **`Enter`**.

---

## Como usar o painel na página

- **Camadas visuais na página**: marque ou desmarque **Ordem Tab** (badges numerados + linha tracejada SVG), **Destaques Erro** (caixas pontilhadas nos elementos com falha/aviso) e **Leitor de Tela** (etiquetas com a prévia de anúncio).
- **Abas de inspeção**: alterne entre **Problemas** (com filtros por _Todos_, _Teclado_, _Contraste_ e _Leitor_), **Teclado**, **Contraste** (ordenado pelas falhas primeiro, destacando em amarelo itens que exigem **Verificação manual**) e **Leitor**.
- **Localizar elemento**: clique em qualquer cartão da lista para rolar a página até o componente e destacá-lo com um anel azul.
- **Revalidar Página**: após abrir um modal, menu suspenso, aba ou alterar o estado da tela, clique em **Revalidar Página** para reexecutar toda a auditoria no estado atual.
- **Exportar relatórios**: clique em **Exportar HTML** (relatório completo formatado para anexar em chamados/auditorias), **CSV** (codificado com BOM UTF-8 para abrir com acentuação no Excel) ou **JSON**.

---

## Desenvolvimento, build e testes

Pré-requisito: Node.js 20+ (testado com Node 22).

```powershell
# Instalar dependências de desenvolvimento
npm install

# Gerar dist/a11y-auditor.bundle.js, dist/bookmarklet.txt e dist/index.html
npm run build

# Executar testes unitários e de integração (Vitest + jsdom)
npm test

# Verificar tipagem TypeScript estrita
npm run typecheck

# Formatar / verificar formatação Prettier
npm run format
npm run format:check
```

## Estrutura do projeto

- `src/analyzers/`:
  - `color-parsers.ts` e `color-math.ts`: parsing CSS (`rgb`, `hsl`, `color(srgb)`, hex, Canvas 2D), composições alfa, luminância relativa e razão de contraste WCAG.
  - `background-image-sampler.ts`: carregamento assíncrono e amostragem média de `background-image: url(...)` via Canvas 2D.
  - `background-resolver.ts`: resolução da pilha visual (`elementsFromPoint`), ancestrais DOM, gradientes, imagens amostradas, bordas/sombras internas e pseudo-elementos.
  - `contrast-analyzer.ts`: validação WCAG 1.4.3 e 1.4.1.
  - `keyboard-analyzer.ts`: ordem de `Tab`, disposição visual e navegação por teclado (WCAG 2.1.1, 2.4.1, 2.4.3, 2.4.7).
  - `screen-reader-analyzer.ts` e `screen-reader-rules.ts`: prévia de leitor de tela e regras Nível A.
  - `audit-runner.ts`: orquestração síncrona e assíncrona (`runAccessibilityAudit` / `runAccessibilityAuditAsync`).
- `src/dom/`: inspeção de visibilidade/clipping, seletores e cálculo de Nome/Função Acessível (`element-inspector.ts`, `accessible-name.ts`).
- `src/types/`: tipos estritos do relatório e medições (`audit.ts`).
- `src/exporters/`: exportadores **HTML**, **CSV** e **JSON** (`report-exporter.ts`).
- `src/ui/`: painel lateral e overlays isolados em Shadow DOM (`styles.ts`, `overlay-renderer.ts`, `panel-renderer.ts`, `panel-list-renderer.ts`).
- `scripts/build.ts`: empacota a versão final pronta para uso em `dist/`.
- `dist/`: artefatos prontos para uso (`a11y-auditor.bundle.js`, `bookmarklet.txt`, `index.html`).
- `tests/`: suíte de testes automatizados (`Vitest`).
