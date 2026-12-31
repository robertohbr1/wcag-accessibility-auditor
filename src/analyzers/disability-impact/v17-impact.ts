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
 * Mapeamento explícito EN 301 549 Cláusula 4.2 para as 20 novas regras da v17.0.
 */
export const V17_IMPACT_MAP: Readonly<Record<string, RuleUserImpactProfile>> = {
  'a11y-dialog-missing-close-control': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['blind-screen-reader', 'hinders'],
    ],
    ['keyboard-only', 'screen-reader'],
    'Sem botão explícito de fechar, usuários de teclado ou leitor de tela podem ficar presos no modal.',
  ),
  'a11y-aria-current-multiple-in-nav': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'reading-assistant'],
    'Múltiplos itens marcados como página/etapa atual confundem a orientação espacial na navegação.',
  ),
  'a11y-aria-describedby-excessive-length': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'reading-assistant'],
    'Descrições muito extensas forçam a leitura de parágrafos inteiros a cada foco no campo.',
  ),
  'a11y-tabindex-negative-on-interactive-visible': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['blind-screen-reader', 'hinders'],
    ],
    ['keyboard-only', 'screen-reader'],
    'Controles visíveis com tabindex="-1" ficam inacessíveis para quem navega apenas com Tab.',
  ),
  'usability-time-element-missing-datetime': makeImpact(
    [
      ['blind-screen-reader', 'inconveniences'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'reading-assistant'],
    'Datas sem datetime ISO dificultam interpretação estruturada por tecnologias assistivas e calendários.',
  ),
  'usability-input-number-for-identifier': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['keyboard-motor', 'inconveniences'],
    ],
    ['reading-assistant', 'keyboard-only'],
    'Campos numéricos para CPF/CEP/telefone removem zeros à esquerda e alteram dígitos com o scroll.',
  ),
  'usability-sticky-chrome-excessive-height': makeImpact(
    [
      ['low-vision', 'hinders'],
      ['keyboard-motor', 'hinders'],
    ],
    ['screen-magnifier', 'keyboard-only'],
    'Barras fixas altas reduzem a área visível em zoom e podem encobrir o elemento focado.',
  ),
  'usability-fieldset-missing-legend': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader', 'reading-assistant'],
    'Sem legend, leitores de tela não contextualizam o grupo de opções ao navegar pelos campos.',
  ),
  'security-header-cookie-broad-domain': SEC_IMPACT(
    'Cookies de sessão com Domain amplo ficam expostos a qualquer subdomínio comprometido.',
  ),
  'security-header-csp-missing-form-action': SEC_IMPACT(
    'Sem form-action na CSP, formulários sensíveis podem ser redirecionados para domínios externos.',
  ),
  'security-header-cors-allow-methods-or-headers-wildcard': SEC_IMPACT(
    'Curingas em Allow-Methods/Allow-Headers ampliam desnecessariamente a superfície cross-origin.',
  ),
  'security-inline-svg-script-or-event-handler': SEC_IMPACT(
    'Scripts ou eventos inline em SVG criam vetor direto de Cross-Site Scripting (XSS).',
  ),
  'security-unbounded-post-text-input': SEC_IMPACT(
    'Campos POST sem maxlength facilitam envio acidental ou abusivo de payloads gigantes.',
  ),
  'security-unprompted-notification-or-insecure-sw': SEC_IMPACT(
    'Notificações automáticas ou Service Workers em HTTP expõem privacidade e integridade da sessão.',
  ),
  'security-inline-credentials-in-data-attributes': SEC_IMPACT(
    'Credenciais em atributos data-* ficam expostas no HTML para extensões maliciosas e XSS.',
  ),
  'src-hardcoded-jwt-or-session-secret': SEC_IMPACT(
    'Segredos JWT/sessão fixos no código permitem falsificação de sessões após vazamento do repositório.',
  ),
  'src-express-or-cors-unrestricted-middleware': SEC_IMPACT(
    'Middlewares cors()/json() sem restrições ampliam risco de abuso cross-origin e DoS.',
  ),
  'src-cookie-insecure-flags-in-source': SEC_IMPACT(
    'Desabilitar httpOnly ou secure facilita roubo de sessão via XSS ou interceptação de rede.',
  ),
  'src-sql-query-concat-or-format': SEC_IMPACT(
    'Concatenação direta em SQL possibilita injeção de comandos e vazamento de banco de dados.',
  ),
  'src-dangerously-set-html-or-vhtml-unsanitized': SEC_IMPACT(
    'Injeção de HTML bruto sem sanitização permite execução arbitrária de scripts (XSS).',
  ),
};
