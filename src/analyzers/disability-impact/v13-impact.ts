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
 * Mapeamento explícito EN 301 549 Cláusula 4.2 para as 20 novas regras da v13.0.
 */
export const V13_IMPACT_MAP: Readonly<Record<string, RuleUserImpactProfile>> = {
  'usability-details-missing-summary': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-reader'],
    'Sem <summary> descritivo, pessoas cegas não sabem qual conteúdo o acordeão revela.',
  ),
  'usability-touch-action-blocks-scroll-or-zoom': makeImpact(
    [
      ['low-vision', 'blocks'],
      ['limited-reach', 'hinders'],
    ],
    ['screen-magnifier', 'switch-control'],
    'Bloquear gestos de toque impede ampliação por pinça e rolagem natural em celulares.',
  ),
  'usability-missing-color-scheme-for-dark-theme': makeImpact(
    [
      ['low-vision', 'inconveniences'],
      ['color-blind', 'inconveniences'],
    ],
    ['screen-magnifier', 'high-contrast-mode'],
    'Controles nativos brancos em fundo escuro causam ofuscamento e quebra de contraste.',
  ),
  'usability-smooth-scroll-ignores-reduced-motion': makeImpact(
    [['photosensitive-vestibular', 'hinders']],
    ['reduced-motion-os'],
    'Rolagem animada contínua mesmo com movimento reduzido pode causar náusea ou desconforto vestibular.',
  ),
  'usability-extreme-z-index-layering': makeImpact(
    [
      ['keyboard-motor', 'hinders'],
      ['low-vision', 'hinders'],
    ],
    ['keyboard-only', 'screen-magnifier'],
    'Elementos flutuantes sobrepostos escondem o foco e bloqueiam interação com modais.',
  ),
  'usability-missing-charset-or-duplicate-viewport': makeImpact(
    [
      ['low-vision', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-magnifier', 'reading-assistant'],
    'Acentos corrompidos ou viewport duplicada prejudicam leitura e zoom em celulares.',
  ),
  'usability-oversized-inline-svg-bloat': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['keyboard-motor', 'inconveniences'],
    ],
    ['screen-reader'],
    'SVGs gigantes no DOM deixam a navegação de leitores de tela lenta e instável.',
  ),
  'a11y-aria-roledescription-or-keyshortcuts-misuse': makeImpact(
    [
      ['blind-screen-reader', 'hinders'],
      ['keyboard-motor', 'hinders'],
    ],
    ['screen-reader', 'keyboard-only'],
    'Descrições ARIA incorretas ou atalhos conflitantes quebram comandos básicos de navegação.',
  ),
  'security-header-cookie-missing-host-prefix': SEC_IMPACT(
    'Cookies de sessão sem prefixo __Host-/__Secure- ficam sujeitos a fixação ou sobrescrita por subdomínios.',
  ),
  'security-header-csp-missing-hardening-directives': SEC_IMPACT(
    'Omitir object-src, base-uri ou form-action enfraquece a CSP contra injeção de plugins e sequestro de formulários.',
  ),
  'security-header-permissions-policy-wildcard': SEC_IMPACT(
    'Permissões wildcard expõem câmera, microfone ou geolocalização a scripts e iframes de terceiros.',
  ),
  'security-iframe-excessive-allow-permissions': SEC_IMPACT(
    'Conceder APIs sensíveis a iframes externos pode vazar áudio, vídeo ou localização sem necessidade.',
  ),
  'security-mixed-passive-content': SEC_IMPACT(
    'Mídias carregadas via HTTP em páginas HTTPS expõem padrões de navegação na rede.',
  ),
  'security-unsafe-file-upload-accept': SEC_IMPACT(
    'Permitir envio de HTML/SVG/executáveis amplia o risco de XSS armazenado ou malware para usuários do portal.',
  ),
  'security-otp-input-missing-safeguards': SEC_IMPACT(
    'Campos OTP sem autocomplete adequado atrapalham preenchimento seguro e podem reter códigos no histórico.',
  ),
  'security-dangerous-data-or-blob-url': SEC_IMPACT(
    'URLs data:text/html ou blob: sem sandbox abrem espaço para execução de scripts não confiáveis.',
  ),
  'src-postmessage-missing-origin-check': SEC_IMPACT(
    'Mensagens cross-origin aceitas sem checar event.origin permitem comandos forjados contra a sessão.',
  ),
  'src-dynamic-script-or-iframe-injection': SEC_IMPACT(
    'Scripts ou iframes criados a partir de parâmetros externos podem injetar código malicioso na página.',
  ),
  'src-insecure-random-for-security-token': SEC_IMPACT(
    'Tokens previsíveis gerados com Math.random() reduzem drasticamente a proteção de sessão e formulários.',
  ),
  'src-storage-or-cookie-sensitive-write': SEC_IMPACT(
    'Tokens/PII em Web Storage ou cookies acessíveis via JS ficam expostos em caso de XSS.',
  ),
};
