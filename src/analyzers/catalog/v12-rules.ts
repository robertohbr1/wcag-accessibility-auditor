import { RawRuleCatalogEntry } from './types';

/**
 * Catálogo das 22 novas regras da v12.0:
 * 8 de usabilidade/cognição DOM/CSS, 4 de cabeçalhos HTTP, 5 de segurança DOM/URL e 5 do linter estático.
 */
export const V12_CATALOG: ReadonlyArray<RawRuleCatalogEntry> = [
  {
    ruleId: 'usability-undefined-css-custom-property',
    wcagCriterion: '1.4.3 Contraste (Mínimo)',
    wcagLevel: 'AA',
    category: 'usability',
    severity: 'warning',
    title: 'Variável CSS (var(--token)) utilizada sem definição nem fallback',
    recommendation:
      'Defina a variável em :root ou adicione um valor de fallback em var(--token, #valor).',
  },
  {
    ruleId: 'usability-font-display-missing-foit',
    wcagCriterion: '1.4.4 Redimensionar Texto',
    wcagLevel: 'AA',
    category: 'usability',
    severity: 'warning',
    title: 'Regra @font-face sem font-display adequado (risco de FOIT)',
    recommendation: 'Adicione font-display: swap (ou fallback/optional) às declarações @font-face.',
  },
  {
    ruleId: 'usability-lazy-image-above-the-fold',
    wcagCriterion: '1.1.1 Conteúdo Não Textual',
    wcagLevel: 'A',
    category: 'usability',
    severity: 'warning',
    title: 'Imagem visível acima da dobra marcada com loading="lazy"',
    recommendation: 'Use loading="eager" ou remova loading="lazy" de imagens do viewport inicial.',
  },
  {
    ruleId: 'usability-excessive-dom-size-or-depth',
    wcagCriterion: '4.1.2 Nome, Função, Valor',
    wcagLevel: 'A',
    category: 'usability',
    severity: 'warning',
    title: 'Árvore DOM excessivamente grande (>2.500 nós) ou profunda (>32 níveis)',
    recommendation: 'Reduza wrappers, virtualize listas extensas e simplifique a hierarquia HTML.',
  },
  {
    ruleId: 'usability-nested-scroll-container-trap',
    wcagCriterion: '1.4.10 Refluxo',
    wcagLevel: 'AA',
    category: 'usability',
    severity: 'warning',
    title: 'Container rolável aninhado dentro de outro container rolável',
    recommendation:
      'Evite múltiplos eixos de rolagem concorrentes para não prender o gesto do usuário.',
  },
  {
    ruleId: 'usability-ambiguous-date-or-currency-format',
    wcagCriterion: '3.3.2 Rótulos ou Instruções',
    wcagLevel: 'A',
    category: 'usability',
    severity: 'warning',
    title: 'Campo ou texto de data/moeda com formato ambíguo ou não especificado',
    recommendation:
      'Informe explicitamente DD/MM/AAAA, mês por extenso ou unidade monetária (ex.: R$).',
  },
  {
    ruleId: 'usability-long-form-without-draft-or-leave-guard',
    wcagCriterion: '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
    wcagLevel: 'AA',
    category: 'usability',
    severity: 'warning',
    title: 'Formulário longo sem aviso de rascunho ou proteção contra saída acidental',
    recommendation:
      'Salve rascunho automaticamente ou proteja alterações não salvas com beforeunload.',
  },
  {
    ruleId: 'usability-wall-of-text-cognitive',
    wcagCriterion: '3.1.5 Nível de Leitura',
    wcagLevel: 'AA',
    category: 'plain-language',
    severity: 'warning',
    title: 'Parágrafo contínuo muito longo (>120 palavras) sem subtítulos ou listas',
    recommendation:
      'Divida em parágrafos menores, adicione subtítulos ou use listas com marcadores.',
  },
  {
    ruleId: 'security-header-cors-wildcard-credentials',
    wcagCriterion: '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
    wcagLevel: 'AA',
    category: 'security',
    severity: 'error',
    title: 'CORS permissivo combinado com Access-Control-Allow-Credentials: true',
    recommendation:
      'Use allowlist explícita de origens e adicione Vary: Origin quando usar credenciais.',
  },
  {
    ruleId: 'security-header-sensitive-cache-control',
    wcagCriterion: '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
    wcagLevel: 'AA',
    category: 'security',
    severity: 'warning',
    title: 'Tela sensível ou com sessão sem Cache-Control: no-store/private',
    recommendation:
      'Defina Cache-Control: no-store em páginas autenticadas ou com campos de senha.',
  },
  {
    ruleId: 'security-header-coop-corp-missing',
    wcagCriterion: '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
    wcagLevel: 'AA',
    category: 'security',
    severity: 'warning',
    title: 'Cabeçalhos Cross-Origin-Opener-Policy ou Cross-Origin-Resource-Policy ausentes',
    recommendation:
      'Configure COOP: same-origin e CORP: same-origin (ou same-site conforme necessidade).',
  },
  {
    ruleId: 'security-exposed-sourcemap',
    wcagCriterion: '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
    wcagLevel: 'AA',
    category: 'security',
    severity: 'warning',
    title: 'Source Map exposto em produção (cabeçalho ou comentário sourceMappingURL)',
    recommendation:
      'Desabilite publicação pública de arquivos .map e cabeçalhos SourceMap em produção.',
  },
  {
    ruleId: 'security-open-redirect-url-param',
    wcagCriterion: '2.4.4 Finalidade do Link (Em Contexto)',
    wcagLevel: 'A',
    category: 'security',
    severity: 'error',
    title: 'Parâmetro de redirecionamento aponta para URL externa (risco de Open Redirect)',
    recommendation: 'Aceite apenas caminhos relativos internos ou valide o host em allowlist.',
  },
  {
    ruleId: 'security-pii-in-url-or-title',
    wcagCriterion: '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
    wcagLevel: 'AA',
    category: 'security',
    severity: 'error',
    title: 'Dado pessoal (CPF, e-mail ou telefone) exposto na URL ou no <title>',
    recommendation: 'Evite PII em URLs/títulos; trafegue dados pessoais no corpo POST/HTTPS.',
  },
  {
    ruleId: 'security-third-party-script-on-sensitive-page',
    wcagCriterion: '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
    wcagLevel: 'AA',
    category: 'security',
    severity: 'error',
    title: 'Script de terceiro carregado em página de senha ou pagamento',
    recommendation:
      'Remova scripts externos desnecessários de telas sensíveis ou hospede localmente com SRI.',
  },
  {
    ruleId: 'security-insecure-websocket-ws',
    wcagCriterion: '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
    wcagLevel: 'AA',
    category: 'security',
    severity: 'error',
    title: 'Uso de WebSocket inseguro (ws://) sem TLS',
    recommendation: 'Migre todas as conexões WebSocket externas para wss://.',
  },
  {
    ruleId: 'security-dom-clobbering-or-unsafe-base',
    wcagCriterion: '4.1.2 Nome, Função, Valor',
    wcagLevel: 'A',
    category: 'security',
    severity: 'warning',
    title: 'Tag <base href> insegura/externa ou id/name propenso a DOM Clobbering',
    recommendation:
      'Evite <base href> externo e não use nomes globais como location/cookie/document em id/name.',
  },
  {
    ruleId: 'src-prototype-pollution-sink',
    wcagCriterion: '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
    wcagLevel: 'AA',
    category: 'security',
    severity: 'error',
    title: 'Padrão potencial de Prototype Pollution no código-fonte',
    recommendation:
      'Bloqueie __proto__/constructor/prototype e sanitize dados antes de mesclar objetos.',
  },
  {
    ruleId: 'src-open-redirect-location',
    wcagCriterion: '2.4.4 Finalidade do Link (Em Contexto)',
    wcagLevel: 'A',
    category: 'security',
    severity: 'error',
    title: 'Atribuição a location a partir de parâmetro de URL sem validação de origem',
    recommendation:
      'Valide que o destino é relativo interno ou consta em allowlist antes de redirecionar.',
  },
  {
    ruleId: 'src-unsafe-url-protocol',
    wcagCriterion: '2.4.4 Finalidade do Link (Em Contexto)',
    wcagLevel: 'A',
    category: 'security',
    severity: 'error',
    title: 'Protocolo javascript:/data:text/html ou URL não sanitizada em href/src',
    recommendation:
      'Aceite apenas https:, http: ou caminhos relativos antes de atribuir href ou src.',
  },
  {
    ruleId: 'src-unsafe-regex-redos',
    wcagCriterion: '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
    wcagLevel: 'AA',
    category: 'security',
    severity: 'warning',
    title: 'Expressão regular com quantificadores aninhados (risco de ReDoS)',
    recommendation:
      'Reescreva a regex sem quantificadores aninhados para evitar travamento da aba.',
  },
  {
    ruleId: 'src-insecure-websocket',
    wcagCriterion: '3.3.4 Prevenção de Erros (Legal, Financeiro, Dados)',
    wcagLevel: 'AA',
    category: 'security',
    severity: 'error',
    title: 'Instanciação de WebSocket com protocolo ws:// no código-fonte',
    recommendation: 'Utilize wss:// em conexões WebSocket fora de ambiente local.',
  },
];
