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
 * Mapeamento explícito EN 301 549 Cláusula 4.2 para as 21 novas regras da v16.0.
 */
export const V16_IMPACT_MAP: Readonly<Record<string, RuleUserImpactProfile>> = {
  'a11y-captcha-missing-accessible-alternative': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['low-vision', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'screen-magnifier'],
    'CAPTCHA exclusivamente visual impede concluir cadastros e serviços essenciais.',
  ),
  'a11y-aria-live-assertive-abuse': makeImpact(
    [['blind-screen-reader', 'hinders']],
    ['screen-reader'],
    'Interrupções frequentes de regiões assertivas impedem acompanhar o conteúdo da página.',
  ),
  'a11y-accessible-name-polluted-by-badge': makeImpact(
    [['blind-screen-reader', 'hinders']],
    ['screen-reader'],
    'Contadores colados ao rótulo confundem a leitura do botão ou link em leitores de tela.',
  ),
  'a11y-math-or-abbr-missing-description': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'reading-assistant'],
    'Siglas e equações sem descrição dificultam a compreensão do conteúdo técnico ou oficial.',
  ),
  'usability-focus-ring-clipped-by-overflow': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['low-vision', 'hinders'],
    ],
    ['keyboard-only', 'screen-magnifier'],
    'Quando o foco é cortado pelo container pai, quem usa Tab perde a noção de onde está.',
  ),
  'usability-skeleton-or-spinner-not-announced': makeImpact(
    [['blind-screen-reader', 'hinders']],
    ['screen-reader'],
    'Sem aviso de carregamento, pessoas cegas podem acreditar que a tela travou.',
  ),
  'usability-duplicate-select-options-or-broken-datalist': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['keyboard-motor', 'inconveniences'],
    ],
    ['reading-assistant', 'screen-reader'],
    'Listas quebradas ou com itens repetidos induzem a erros no preenchimento de formulários.',
  ),
  'usability-debug-artifacts-in-production': makeImpact(
    [['privacy-assistive', 'inconveniences']],
    ['screen-reader'],
    'Artefatos de debug prejudicam estabilidade e podem expor informações no console.',
  ),
  'security-header-csp-missing-upgrade-insecure-requests': SEC_IMPACT(
    'Sem upgrade-insecure-requests, sub-recursos HTTP podem sofrer downgrade ou bloqueio.',
  ),
  'security-header-cors-null-origin': SEC_IMPACT(
    'Permitir origem "null" possibilita leitura de dados por iframes sandboxed maliciosos.',
  ),
  'security-header-deprecated-xss-protection-or-hpkp': SEC_IMPACT(
    'Cabeçalhos obsoletos como X-XSS-Protection inseguro e HPKP podem causar XS-Leaks ou indisponibilidade.',
  ),
  'security-unpinned-cdn-latest-version': SEC_IMPACT(
    'Usar @latest em CDN expõe a página a comprometimento silencioso da cadeia de suprimentos.',
  ),
  'security-jsonp-callback-injection-risk': SEC_IMPACT(
    'JSONP executa script remoto no contexto do site e facilita ataques XSS.',
  ),
  'security-exposed-html-comments-internals': SEC_IMPACT(
    'Comentários com IPs internos ou credenciais facilitam ataques direcionados.',
  ),
  'security-webrtc-or-geolocation-auto-invoke': SEC_IMPACT(
    'Invocar WebRTC/Geolocalização sem consentimento viola privacidade e LGPD.',
  ),
  'security-external-module-script-without-crossorigin': SEC_IMPACT(
    'Módulos externos sem SRI impedem detectar adulteração no servidor de CDN.',
  ),
  'src-nosql-operator-injection': SEC_IMPACT(
    'NoSQL Injection permite contornar autenticação ou ler registros não autorizados.',
  ),
  'src-xxe-xml-parser-unsafe': SEC_IMPACT(
    'XXE permite leitura de arquivos locais do servidor ou requisições internas indevidas.',
  ),
  'src-ssti-template-injection': SEC_IMPACT(
    'SSTI pode evoluir para execução remota de código no servidor.',
  ),
  'src-insecure-deserialization-or-vm-run': SEC_IMPACT(
    'Desserialização insegura ou vm permite execução arbitrária de código.',
  ),
  'src-weak-crypto-hash-or-cipher': SEC_IMPACT(
    'Criptografia obsoleta expõe senhas e dados sigilosos a quebra acelerada.',
  ),
};
