import { RuleUserImpactProfile } from '../../types/audit';
import { makeImpact } from '../disability-impact-metadata';

const SEC_IMPACT = (how: string): RuleUserImpactProfile =>
  makeImpact(
    [
      ['privacy-assistive', 'blocks'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'reading-assistant'],
    how,
  );

/**
 * Mapeamento explícito EN 301 549 Cláusula 4.2 para as 22 novas regras da v12.0.
 */
export const V12_IMPACT_MAP: Readonly<Record<string, RuleUserImpactProfile>> = {
  'usability-undefined-css-custom-property': makeImpact(
    [
      ['low-vision', 'hinders'],
      ['color-blind', 'inconveniences'],
    ],
    ['screen-magnifier', 'high-contrast-mode'],
    'Variáveis CSS indefinidas podem deixar textos transparentes ou reduzir contraste inesperadamente.',
  ),
  'usability-font-display-missing-foit': makeImpact(
    [
      ['low-vision', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-magnifier', 'reading-assistant'],
    'Sem font-display adequado, o texto fica invisível durante o carregamento da webfont em redes lentas.',
  ),
  'usability-lazy-image-above-the-fold': makeImpact(
    [
      ['low-vision', 'inconveniences'],
      ['blind-screen-reader', 'inconveniences'],
    ],
    ['screen-magnifier', 'screen-reader'],
    'Atrasar imagens visíveis na primeira tela retarda a compreensão do conteúdo principal.',
  ),
  'usability-excessive-dom-size-or-depth': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['keyboard-motor', 'inconveniences'],
    ],
    ['screen-reader', 'keyboard-only'],
    'DOM excessivo deixa a navegação por leitor de tela e o foco por teclado visivelmente lentos.',
  ),
  'usability-nested-scroll-container-trap': makeImpact(
    [
      ['keyboard-motor', 'hinders'],
      ['limited-reach', 'hinders'],
    ],
    ['switch-control', 'keyboard-only'],
    'Rolagens aninhadas prendem o usuário dentro de pequenas caixas e dificultam alcançar ações finais.',
  ),
  'usability-ambiguous-date-or-currency-format': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['blind-screen-reader', 'inconveniences'],
    ],
    ['reading-assistant', 'screen-reader'],
    'Sem formato explícito, datas e valores monetários geram erros frequentes de preenchimento e leitura.',
  ),
  'usability-long-form-without-draft-or-leave-guard': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['keyboard-motor', 'hinders'],
    ],
    ['reading-assistant', 'keyboard-only'],
    'Perder dados em um formulário longo exige alto esforço físico e cognitivo para refazer o envio.',
  ),
  'usability-wall-of-text-cognitive': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['low-vision', 'inconveniences'],
    ],
    ['reading-assistant', 'screen-magnifier'],
    'Blocos extensos sem subtítulos ou listas dificultam a localização de informações e aumentam a fadiga.',
  ),
  'security-header-cors-wildcard-credentials': SEC_IMPACT(
    'CORS permissivo com credenciais permite que origens não autorizadas leiam dados privados da sessão.',
  ),
  'security-header-sensitive-cache-control': SEC_IMPACT(
    'Telas sensíveis em cache compartilhado expõem dados pessoais a outros usuários do mesmo computador.',
  ),
  'security-header-coop-corp-missing': SEC_IMPACT(
    'Ausência de isolamento cross-origin amplia a superfície de ataques contra janelas e recursos da sessão.',
  ),
  'security-exposed-sourcemap': SEC_IMPACT(
    'Source maps públicos expõem código-fonte e lógica interna que facilitam exploração de falhas.',
  ),
  'security-open-redirect-url-param': SEC_IMPACT(
    'Open Redirect pode levar pessoas usuárias para sites falsos de phishing a partir de links confiáveis.',
  ),
  'security-pii-in-url-or-title': SEC_IMPACT(
    'CPF, e-mail ou telefone na URL ou título são gravados em histórico, Referer e ferramentas de analytics.',
  ),
  'security-third-party-script-on-sensitive-page': SEC_IMPACT(
    'Scripts externos em telas de login ou pagamento podem interceptar senhas e dados financeiros.',
  ),
  'security-insecure-websocket-ws': SEC_IMPACT(
    'WebSocket sem TLS permite interceptação ou alteração de mensagens em trânsito.',
  ),
  'security-dom-clobbering-or-unsafe-base': SEC_IMPACT(
    'Tag <base> externa ou colisão de nomes globais permite sequestro de URLs relativas e comportamento anômalo.',
  ),
  'src-prototype-pollution-sink': SEC_IMPACT(
    'Poluição de protótipo pode alterar o comportamento global da aplicação e comprometer a sessão.',
  ),
  'src-open-redirect-location': SEC_IMPACT(
    'Redirecionar sem validar a origem expõe usuários a páginas externas maliciosas.',
  ),
  'src-unsafe-url-protocol': SEC_IMPACT(
    'Atribuir protocolos javascript: ou data:text/html abre brecha direta para XSS no navegador.',
  ),
  'src-unsafe-regex-redos': SEC_IMPACT(
    'Expressões regulares vulneráveis a ReDoS podem travar completamente a aba do navegador.',
  ),
  'src-insecure-websocket': SEC_IMPACT(
    'Conexões ws:// hardcoded trafegam sem criptografia e são vulneráveis a interceptação.',
  ),
};
