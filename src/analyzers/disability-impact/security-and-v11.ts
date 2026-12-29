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
 * Mapeamento explícito EN 301 549 Cláusula 4.2 para as 40 novas regras da v11.0
 * (segurança frontend, cabeçalhos HTTP, usabilidade DOM/runtime e linter estático).
 */
export const SECURITY_AND_V11_IMPACT_MAP: Readonly<Record<string, RuleUserImpactProfile>> = {
  'security-insecure-form-action': SEC_IMPACT(
    'Envio de dados sem HTTPS expõe informações pessoais e credenciais de usuários a interceptação na rede.',
  ),
  'security-password-in-get-form': SEC_IMPACT(
    'Enviar senha via GET pode registrá-la na URL, histórico e logs, comprometendo a privacidade de todos os usuários.',
  ),
  'security-third-party-script-missing-sri': SEC_IMPACT(
    'Scripts ou CSS externos sem SRI podem ser adulterados na CDN, expondo usuários e tecnologias assistivas a código malicioso.',
  ),
  'security-iframe-missing-sandbox': SEC_IMPACT(
    'Iframes externos sem sandbox adequado podem redirecionar páginas ou executar código não confiável.',
  ),
  'security-inline-event-handler-csp': SEC_IMPACT(
    'Handlers inline impedem CSP estrita, elevando o risco de XSS que afeta sessão e privacidade de usuários.',
  ),
  'security-sensitive-data-in-dom-or-url': SEC_IMPACT(
    'Segredos ou tokens expostos no DOM/URL ficam acessíveis no histórico, logs e scripts de terceiros.',
  ),
  'security-sensitive-data-in-web-storage': SEC_IMPACT(
    'Tokens em localStorage/sessionStorage ou cookies sem HttpOnly podem ser lidos caso ocorra XSS.',
  ),
  'security-weak-meta-csp-or-referrer': SEC_IMPACT(
    'Políticas CSP/referrer permissivas facilitam ataques de injeção e vazamento de URLs com identificadores.',
  ),
  'security-form-missing-csrf-hint': SEC_IMPACT(
    'Formulários POST sem token anti-CSRF podem sofrer envios forjados em nome da pessoa autenticada.',
  ),
  'security-mixed-active-content': SEC_IMPACT(
    'Conteúdo ativo HTTP em páginas HTTPS quebra a confidencialidade e pode ser bloqueado pelos navegadores.',
  ),
  'security-unsafe-referrer-or-opener-link': SEC_IMPACT(
    'Links/forms com target="_blank" sem noopener ou referrer unsafe-url podem vazar URLs ou permitir tabnabbing.',
  ),
  'security-header-csp-missing-or-weak': SEC_IMPACT(
    'Sem cabeçalho CSP restritivo, scripts injetados podem roubar sessões ou manipular formulários sensíveis.',
  ),
  'security-header-hsts-missing-or-weak': SEC_IMPACT(
    'Sem HSTS forte, conexões iniciais podem ser rebaixadas para HTTP, expondo dados em trânsito.',
  ),
  'security-header-clickjacking-missing': SEC_IMPACT(
    'Sem proteção contra clickjacking, usuários podem ser induzidos a clicar em ações ocultas sob iframes falsos.',
  ),
  'security-header-nosniff-missing': SEC_IMPACT(
    'Sem X-Content-Type-Options: nosniff, arquivos podem ser interpretados erroneamente como script executável.',
  ),
  'security-header-referrer-or-permissions-missing': SEC_IMPACT(
    'Políticas HTTP ausentes ampliam exposição de URLs internas e acesso indevido a câmera, microfone e localização.',
  ),
  'security-header-cookie-flags-missing': SEC_IMPACT(
    'Cookies de sessão sem Secure/HttpOnly/SameSite facilitam sequestro de sessão e ataques CSRF.',
  ),
  'security-header-server-tech-disclosure': SEC_IMPACT(
    'Expor versões do servidor ajuda atacantes a explorar falhas conhecidas e comprometer dados do portal.',
  ),
  'usability-paste-blocked-on-input': makeImpact(
    [
      ['cognitive-dyslexia', 'blocks'],
      ['keyboard-motor', 'hinders'],
      ['privacy-assistive', 'hinders'],
    ],
    ['keyboard-only', 'reading-assistant'],
    'Bloquear colar impede uso de gerenciadores de senha e obriga redigitação propensa a erros.',
  ),
  'usability-broken-sticky-by-ancestor-overflow': makeImpact(
    [
      ['low-vision', 'inconveniences'],
      ['keyboard-motor', 'inconveniences'],
    ],
    ['screen-magnifier'],
    'Cabeçalhos e barras de ação deixam de acompanhar a rolagem, dificultando acesso rápido a controles.',
  ),
  'usability-checkbox-radio-label-not-clickable': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['limited-reach', 'hinders'],
      ['blind-screen-reader', 'blocks'],
    ],
    ['screen-reader', 'switch-control'],
    'Sem <label> associado, o leitor não anuncia a opção e o alvo de clique fica restrito ao quadradinho minúsculo.',
  ),
  'usability-duplicate-accesskey': makeImpact(
    [
      ['keyboard-motor', 'hinders'],
      ['blind-screen-reader', 'hinders'],
    ],
    ['keyboard-only', 'screen-reader'],
    'Atalhos repetidos cancelam ou confundem a navegação rápida prevista pelo eMAG.',
  ),
  'usability-image-missing-dimensions-cls': makeImpact(
    [
      ['limited-reach', 'hinders'],
      ['low-vision', 'inconveniences'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['screen-magnifier'],
    'Saltos repentinos de layout enquanto imagens carregam provocam perda de leitura e cliques errados.',
  ),
  'usability-100vh-mobile-clipping': makeImpact(
    [
      ['low-vision', 'hinders'],
      ['keyboard-motor', 'hinders'],
    ],
    ['screen-magnifier', 'keyboard-only'],
    'No celular, botões inferiores ficam escondidos ou cortados sob a barra do navegador e teclado virtual.',
  ),
  'usability-file-input-missing-constraints': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['blind-screen-reader', 'inconveniences'],
    ],
    ['screen-reader', 'reading-assistant'],
    'Usuários só descobrem formatos e tamanho aceitos após falhar no envio do arquivo.',
  ),
  'usability-dev-url-leaked-in-assets': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['low-vision', 'hinders'],
    ],
    ['screen-reader'],
    'Imagens, scripts ou formulários apontando para localhost falham completamente para usuários reais.',
  ),
  'usability-spa-nav-blocks-new-tab': makeImpact(
    [
      ['keyboard-motor', 'hinders'],
      ['cognitive-dyslexia', 'inconveniences'],
    ],
    ['keyboard-only', 'screen-reader'],
    'Sem <a href>, usuários perdem Ctrl+Click, abrir em nova aba e compartilhamento direto da URL.',
  ),
  'usability-stuck-loading-indicator': makeImpact(
    [
      ['blind-screen-reader', 'blocks'],
      ['cognitive-dyslexia', 'hinders'],
    ],
    ['screen-reader', 'reading-assistant'],
    'Telas travadas em carregamento infinito deixam o usuário sem saber se o sistema travou ou falhou.',
  ),
  'usability-ephemeral-alert-too-fast': makeImpact(
    [
      ['cognitive-dyslexia', 'blocks'],
      ['low-vision', 'blocks'],
      ['blind-screen-reader', 'hinders'],
    ],
    ['screen-magnifier', 'reading-assistant', 'screen-reader'],
    'Mensagens que somem em menos de 5 segundos desaparecem antes de serem lidas com calma ou ampliadas.',
  ),
  'src-dangerous-html-injection': SEC_IMPACT(
    'Injeção de HTML sem sanitização no código-fonte abre brecha para XSS e comprometimento da sessão.',
  ),
  'src-eval-or-dynamic-code': SEC_IMPACT(
    'Execução dinâmica de strings como código permite injeção arbitrária e quebra políticas CSP.',
  ),
  'src-postmessage-wildcard-origin': SEC_IMPACT(
    'Mensagens cross-origin enviadas com "*" podem vazar dados para janelas não confiáveis.',
  ),
  'src-hardcoded-secret-or-token': SEC_IMPACT(
    'Credenciais gravadas no código-fonte expõem serviços e dados privados em repositórios e builds.',
  ),
  'src-iframe-unsafe-sandbox': SEC_IMPACT(
    'Iframes externos sem sandbox seguro ampliam a superfície de ataque no navegador do usuário.',
  ),
  'src-third-party-script-no-sri': SEC_IMPACT(
    'Dependências externas sem SRI podem carregar scripts adulterados sem detecção pelo navegador.',
  ),
  'src-password-get-form': SEC_IMPACT(
    'Formulários de senha sem method="post" arriscam expor credenciais na URL e logs HTTP.',
  ),
  'src-paste-blocked': makeImpact(
    [
      ['cognitive-dyslexia', 'blocks'],
      ['keyboard-motor', 'hinders'],
    ],
    ['keyboard-only', 'reading-assistant'],
    'Bloquear colar no código-fonte dificulta uso de gerenciadores de senha e preenchimento assistivo.',
  ),
  'src-hover-only-css': makeImpact(
    [
      ['keyboard-motor', 'blocks'],
      ['blind-screen-reader', 'hinders'],
    ],
    ['keyboard-only', 'screen-reader'],
    'Conteúdo revelado somente em :hover fica inacessível para quem navega por teclado.',
  ),
  'src-user-select-none': makeImpact(
    [
      ['cognitive-dyslexia', 'hinders'],
      ['low-vision', 'hinders'],
    ],
    ['reading-assistant', 'screen-magnifier'],
    'Impedir seleção de texto bloqueia leitores assistivos, tradutores e cópia de protocolos.',
  ),
  'src-duplicate-accesskey': makeImpact(
    [
      ['keyboard-motor', 'hinders'],
      ['blind-screen-reader', 'hinders'],
    ],
    ['keyboard-only', 'screen-reader'],
    'Atalhos accesskey repetidos no mesmo arquivo entram em conflito no navegador.',
  ),
};
