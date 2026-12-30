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
 * Mapeamento explícito EN 301 549 Cláusula 4.2 para as 19 novas regras da v14.0.
 */
export const V14_IMPACT_MAP: Readonly<Record<string, RuleUserImpactProfile>> = {
  'usability-tabindex-zero-on-non-interactive': makeImpact(
    [
      ['keyboard-motor', 'hinders'],
      ['blind-screen-reader', 'inconveniences'],
    ],
    ['keyboard-only', 'screen-reader'],
    'Paradas de Tab sem ação alongam a navegação por teclado e confundem o usuário.',
  ),
  'usability-textarea-resize-disabled': makeImpact(
    [
      ['low-vision', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-magnifier'],
    'Sem permitir redimensionar, textos longos ficam difíceis de revisar em campos pequenos.',
  ),
  'usability-bloated-base64-inline-image': makeImpact(
    [
      ['low-vision', 'inconveniences'],
      ['blind-screen-reader', 'inconveniences'],
    ],
    ['screen-reader', 'screen-magnifier'],
    'HTML inflado por imagens Base64 grandes atrasa o carregamento em dispositivos móveis.',
  ),
  'usability-insecure-http-link-on-https-page': makeImpact(
    [['privacy-assistive', 'hinders']],
    ['screen-reader'],
    'Links HTTP a partir de páginas HTTPS podem expor dados em trânsito ou ser bloqueados.',
  ),
  'usability-broken-svg-use-reference': makeImpact(
    [
      ['low-vision', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-magnifier'],
    'Ícones ausentes tornam ações e controles visualmente irreconhecíveis.',
  ),
  'usability-missing-mobile-inputmode-or-autocapitalize': makeImpact(
    [
      ['keyboard-motor', 'inconveniences'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['reading-assistant'],
    'Autocorreção e maiúscula automática em e-mails/códigos aumentam erros em celulares.',
  ),
  'usability-form-double-submit-risk': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['keyboard-motor', 'inconveniences'],
    ],
    ['reading-assistant', 'keyboard-only'],
    'Envios duplicados podem gerar protocolos repetidos ou cobranças indevidas.',
  ),
  'a11y-progress-or-meter-missing-label': makeImpact(
    [['blind-screen-reader', 'blocks']],
    ['screen-reader'],
    'Sem rótulo, pessoas cegas ouvem apenas o percentual sem saber o que o indicador representa.',
  ),
  'security-header-csp-report-only-without-enforced': SEC_IMPACT(
    'CSP apenas em Report-Only não bloqueia scripts injetados nem protege a sessão do usuário.',
  ),
  'security-header-cookie-samesite-none-or-excessive-age': SEC_IMPACT(
    'Cookies mal configurados facilitam ataques CSRF e sequestro prolongado de sessão.',
  ),
  'security-header-cross-domain-policy-missing': SEC_IMPACT(
    'Sem cabeçalhos de isolamento cross-domain, há maior risco de leitura indevida entre origens.',
  ),
  'security-cross-origin-form-exfiltration': SEC_IMPACT(
    'Formulários sensíveis apontando para terceiros expõem senhas e dados pessoais.',
  ),
  'security-deprecated-document-domain-or-window-name': SEC_IMPACT(
    'Essas APIs enfraquecem o isolamento entre sites e podem vazar dados entre abas.',
  ),
  'security-preload-script-missing-crossorigin-or-sri': SEC_IMPACT(
    'Preload externo sem crossorigin dificulta validação de integridade do script.',
  ),
  'security-possible-browser-fingerprinting-script': SEC_IMPACT(
    'Técnicas de fingerprinting sem consentimento violam privacidade e LGPD.',
  ),
  'src-document-domain-or-window-name-sink': SEC_IMPACT(
    'Sinks com document.domain/window.name abrem brecha para XSS e vazamento cross-origin.',
  ),
  'src-fetch-credentials-include-dynamic-url': SEC_IMPACT(
    'Enviar cookies de sessão para URL dinâmica não validada pode vazar autenticação.',
  ),
  'src-template-sql-or-xpath-injection': SEC_IMPACT(
    'Interpolação direta em SQL/XPath permite alteração indevida de consultas e dados.',
  ),
  'src-clipboard-read-without-user-gesture': SEC_IMPACT(
    'Acesso indevido ao clipboard pode expor senhas ou dados pessoais copiados pelo usuário.',
  ),
};
