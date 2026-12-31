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
 * Mapeamento explícito EN 301 549 Cláusula 4.2 para as 20 novas regras da v15.0.
 */
export const V15_IMPACT_MAP: Readonly<Record<string, RuleUserImpactProfile>> = {
  'a11y-popover-or-dialog-top-layer-misuse': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['keyboard-motor', 'hinders'],
    ],
    ['screen-reader', 'keyboard-only'],
    'Popovers quebrados ou modais sem inert permitem foco fora do diálogo e confundem leitores de tela.',
  ),
  'a11y-responsive-table-role-lost': makeImpact(
    [['blind-screen-reader', 'blocks']],
    ['screen-reader'],
    'Alterar o display da tabela sem restaurar papéis ARIA quebra a navegação por linhas e colunas.',
  ),
  'usability-nested-form-or-button-missing-type': makeImpact(
    [
      ['keyboard-motor', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['keyboard-only', 'screen-reader'],
    'Submissões acidentais ou formulários ignorados pelo navegador causam perda de dados e retrabalho.',
  ),
  'usability-viewport-unit-font-lock': makeImpact(
    [['low-vision', 'blocks']],
    ['screen-magnifier'],
    'Textos travados apenas em vw/vh ignoram o zoom de 200% do navegador e dificultam a leitura.',
  ),
  'usability-placeholder-indistinguishable-from-value': makeImpact(
    [
      ['low-vision', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-magnifier', 'reading-assistant'],
    'Placeholder idêntico ao texto real faz o usuário acreditar que o campo já está preenchido.',
  ),
  'usability-broken-internal-anchor-link': makeImpact(
    [
      ['keyboard-motor', 'hinders'],
      ['blind-screen-reader', 'inconveniences'],
    ],
    ['keyboard-only', 'screen-reader'],
    'Âncoras internas quebradas impedem navegar rapidamente entre seções de páginas extensas.',
  ),
  'a11y-aria-owns-invalid-or-circular': makeImpact(
    [['blind-screen-reader', 'blocks']],
    ['screen-reader'],
    'Referências aria-owns inválidas ou cíclicas corrompem a árvore de acessibilidade.',
  ),
  'security-header-csp-script-bypass-allowlist': SEC_IMPACT(
    'Allowlists permissivas em script-src permitem contornar a CSP e executar scripts injetados.',
  ),
  'security-header-debug-or-internal-disclosure': SEC_IMPACT(
    'Expor cabeçalhos de debug ou IPs internos facilita o mapeamento de ataques ao serviço.',
  ),
  'security-header-clear-site-data-or-vary-origin': SEC_IMPACT(
    'Sem Clear-Site-Data ou Vary: Origin, sessões e dados podem permanecer em cache compartilhado.',
  ),
  'security-vulnerable-js-library-version': SEC_IMPACT(
    'Bibliotecas front-end com CVEs conhecidas expõem usuários a XSS e execução de código malicioso.',
  ),
  'security-oauth-token-in-url-hash': SEC_IMPACT(
    'Tokens OAuth expostos na URL ficam registrados no histórico e vulneráveis a vazamento.',
  ),
  'security-insecure-meta-refresh-redirect': SEC_IMPACT(
    'Redirecionamentos inseguros facilitam phishing, interceptação e perda de confiança.',
  ),
  'security-weak-js-frame-busting': SEC_IMPACT(
    'Sem CSP frame-ancestors, frame-busting JS não impede ataques eficazes de clickjacking.',
  ),
  'security-sensitive-field-autocomplete-misconfig': SEC_IMPACT(
    'Autopreenchimento inadequado pode sobrescrever senhas ou reter códigos CVV sensíveis.',
  ),
  'src-ssrf-dynamic-fetch-url': SEC_IMPACT(
    'SSRF permite ao servidor acessar serviços internos ou metadados confidenciais indevidamente.',
  ),
  'src-path-traversal-fs-join': SEC_IMPACT(
    'Path Traversal permite leitura ou remoção arbitrária de arquivos fora da pasta permitida.',
  ),
  'src-command-injection-exec': SEC_IMPACT(
    'Command Injection pode levar à execução remota de comandos arbitrários no servidor.',
  ),
  'src-jwt-decode-without-verify': SEC_IMPACT(
    'Confiar em JWT sem validar assinatura permite forjar identidade e permissões administrativas.',
  ),
  'src-insecure-tls-reject-unauthorized': SEC_IMPACT(
    'Desabilitar verificação TLS permite interceptação e adulteração silenciosa de tráfego (MITM).',
  ),
};
