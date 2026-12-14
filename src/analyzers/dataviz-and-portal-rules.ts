import { computeAccessibleName } from '../dom/accessible-name';
import { findElementByIdInRoot } from '../dom/dom-traverser';
import {
  buildElementSnippet,
  buildUniqueSelector,
  getElementBoundingBox,
  isElementVisible,
  isHiddenFromScreenReader,
  isInsideAuditorHost,
} from '../dom/element-inspector';
import { AuditIssue, AuditRunOptions } from '../types/audit';

const CHART_HINT_RE =
  /\b(?:chart|graph|grafico|gráfico|echarts|highcharts|plotly|canvasjs|recharts|apexcharts|nivo|d3|sparkline)\b/i;
const MAP_CONTAINER_SELECTOR =
  '.leaflet-container, .mapboxgl-map, .gm-style, .ol-viewport, [data-map], [role="region"][aria-label*="mapa" i]';
const MAP_IFRAME_RE =
  /(?:maps\.google\.|google\.com\/maps|openstreetmap\.org|arcgis\.com|bing\.com\/maps)/i;
const OVERLAY_VENDOR_RE = /(?:accessibe|acsbapp|userway|audioeye|equalweb)/i;
const LIBRAS_WIDGET_SELECTOR =
  '[vw], [vw-access-button], .vw-plugin-wrapper, #vlibras, [id*="vlibras" i], [class*="vlibras" i], [id*="handtalk" i], [class*="handtalk" i], [id*="rybena" i], [class*="rybena" i]';
const ACCESSIBILITY_LINK_RE =
  /(?:acessibilidade|declara[cç][aã]o\s+de\s+acessibilidade|accessibility(?:\s+statement)?|emag)/i;
const LIBRAS_CUE_RE = /(?:libras|vlibras|handtalk|l[ií]ngua\s+de\s+sinais|sign\s+language)/i;
const VIDEO_EMBED_RE = /(?:youtube\.com\/embed|youtube-nocookie\.com\/embed|player\.vimeo\.com)/i;

function hasNearbyDataAlternative(el: Element, doc: Document): boolean {
  const describedBy = (el.getAttribute('aria-describedby') || '').trim();
  if (describedBy) {
    for (const id of describedBy.split(/\s+/)) {
      const target = findElementByIdInRoot(el, id, doc);
      if (target && (target.textContent || '').trim().length >= 8) {
        return true;
      }
    }
  }
  const parent = el.parentElement;
  if (!parent) {
    return false;
  }
  if (
    parent.querySelector(
      'table, figcaption, details, [data-chart-table], [data-accessible-summary]',
    )
  ) {
    return true;
  }
  return false;
}

function getNumericDim(el: Element, attr: 'width' | 'height', boxSize: number): number {
  if (boxSize > 0) {
    return boxSize;
  }
  const parsed = parseFloat(el.getAttribute(attr) || '0');
  return Number.isNaN(parsed) ? 0 : parsed;
}

function checkChartCanvas(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    if (el.tagName.toLowerCase() !== 'canvas') {
      continue;
    }
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }

    const box = getElementBoundingBox(el, win);
    const width = getNumericDim(el, 'width', box.width);
    const height = getNumericDim(el, 'height', box.height);
    const hintStr = `${el.id} ${el.className} ${el.getAttribute('aria-label') || ''}`;
    const looksLikeChart = (width >= 80 && height >= 60) || CHART_HINT_RE.test(hintStr);
    if (!looksLikeChart) {
      continue;
    }

    const innerText = (el.textContent || '').replace(/\s+/g, ' ').trim();
    const hasInnerTableOrContent =
      Boolean(el.querySelector('table, ul, ol')) || innerText.length >= 12;
    const role = (el.getAttribute('role') || '').toLowerCase();
    const accName = computeAccessibleName(el, doc);
    const hasRoleAndDescription =
      (role === 'img' || role === 'graphics-document') &&
      Boolean(accName) &&
      hasNearbyDataAlternative(el, doc);

    if (hasInnerTableOrContent || hasRoleAndDescription) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `chart-canvas-${issueCounter.value}`,
      ruleId: 'chart-canvas-missing-alternative',
      wcagCriterion: '1.1.1 Conteúdo Não Textual',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'error',
      title: 'Gráfico ou visualização <canvas> sem alternativa textual ou tabela de dados',
      description:
        'Elementos <canvas> são bitmaps opacos para leitores de tela; sem conteúdo alternativo interno, resumo ou tabela associada, os dados ficam inacessíveis.',
      recommendation:
        'Adicione role="img" com aria-label descritivo e vincule via aria-describedby um resumo textual ou tabela HTML equivalente com os dados do gráfico.',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box,
      elementRef: el,
    });
  }

  return issues;
}

function checkChartSvg(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const el of elements) {
    if (el.tagName.toLowerCase() !== 'svg') {
      continue;
    }
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win)) {
      continue;
    }
    const role = (el.getAttribute('role') || '').toLowerCase();
    if (role === 'presentation' || role === 'none') {
      continue;
    }

    const primitives = el.querySelectorAll('path, rect, circle, polygon, polyline, line').length;
    if (primitives < 6) {
      continue;
    }

    const box = getElementBoundingBox(el, win);
    const parentHint = el.parentElement
      ? `${el.parentElement.id} ${el.parentElement.className}`
      : '';
    const hintStr = `${el.id} ${el.getAttribute('class') || ''} ${parentHint}`;
    const isLargeSvg = box.width >= 150 && box.height >= 100;
    if (!isLargeSvg && !CHART_HINT_RE.test(hintStr)) {
      continue;
    }

    const hasTitleOrDesc = Boolean(
      el.querySelector(':scope > title, :scope > desc')?.textContent?.trim(),
    );
    const accName = computeAccessibleName(el, doc);
    if ((hasTitleOrDesc || Boolean(accName)) && hasNearbyDataAlternative(el, doc)) {
      continue;
    }
    if (hasTitleOrDesc && el.querySelector(':scope > desc')?.textContent?.trim()) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `chart-svg-${issueCounter.value}`,
      ruleId: 'chart-svg-missing-accessible-summary',
      wcagCriterion: '1.1.1 Conteúdo Não Textual',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'warning',
      title: `Gráfico SVG complexo (${primitives} primitivas) sem resumo acessível ou tabela`,
      description:
        'Visualizações SVG com múltiplas formas sem <title>/<desc> descritivo ou tabela associada dificultam a compreensão por usuários cegos.',
      recommendation:
        'Inclua <title> e <desc> resumindo a tendência principal do gráfico SVG ou disponibilize tabela de dados acessível logo abaixo.',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box,
      elementRef: el,
    });
  }

  return issues;
}

function checkInteractiveMaps(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  const seen = new Set<Element>();

  for (const el of elements) {
    if (!isElementVisible(el, win) || isHiddenFromScreenReader(el, win) || seen.has(el)) {
      continue;
    }
    const isMapIframe =
      el.tagName.toLowerCase() === 'iframe' && MAP_IFRAME_RE.test(el.getAttribute('src') || '');
    const isMapWidget = el.matches(MAP_CONTAINER_SELECTOR);
    if (!isMapIframe && !isMapWidget) {
      continue;
    }
    seen.add(el);

    const accName = computeAccessibleName(el, doc);
    const hasAlternative = hasNearbyDataAlternative(el, doc);
    if (accName && hasAlternative) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `map-a11y-${issueCounter.value}`,
      ruleId: 'interactive-map-accessibility-barrier',
      wcagCriterion: '2.1.1 Teclado',
      wcagLevel: 'A',
      category: 'keyboard',
      severity: 'warning',
      title: 'Mapa interativo sem alternativa textual/tabular ou identificação clara',
      description:
        'Mapas embutidos dependem frequentemente de arraste com mouse/pinça e não expõem lista de endereços ou pontos para teclado e leitores de tela.',
      recommendation:
        'Forneça aria-label/title descritivo no mapa e disponibilize lista textual, tabela de unidades/endereços ou botão de rota acessível ao lado.',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }

  return issues;
}

function checkPortalAccessibilityStatement(
  doc: Document,
  options: AuditRunOptions | undefined,
  issueCounter: { value: number },
): AuditIssue[] {
  if (options?.scopeRoot) {
    return [];
  }
  const hasShell = Boolean(doc.querySelector('header, nav, footer, [role="navigation"]'));
  const anchors = Array.from(doc.querySelectorAll('a[href]')).filter(
    (a) => !isInsideAuditorHost(a),
  );
  if (!hasShell || anchors.length < 8) {
    return [];
  }

  const hasStatementLink = anchors.some((a) => {
    const text = (a.textContent || '').replace(/\s+/g, ' ').trim();
    const href = a.getAttribute('href') || '';
    return ACCESSIBILITY_LINK_RE.test(text) || ACCESSIBILITY_LINK_RE.test(href);
  });
  if (hasStatementLink) {
    return [];
  }

  const targetEl = doc.querySelector('footer') || doc.body || doc.documentElement;
  issueCounter.value += 1;
  return [
    {
      id: `portal-stmt-${issueCounter.value}`,
      ruleId: 'portal-accessibility-statement-missing',
      wcagCriterion: '3.2.6 Ajuda Consistente',
      wcagLevel: 'A',
      category: 'screen-reader',
      severity: 'warning',
      title: 'Portal/Sistema sem link visível para Declaração ou Canal de Acessibilidade',
      description:
        'Páginas completas de portais públicos e intranets devem oferecer link consistente para Declaração de Acessibilidade, recursos eMAG ou canal de suporte.',
      recommendation:
        'Inclua no rodapé ou cabeçalho um link claro para "/acessibilidade" com informações de conformidade e contato para atendimento acessível.',
      selector: targetEl ? buildUniqueSelector(targetEl) : 'body',
      snippet: targetEl ? buildElementSnippet(targetEl) : '<body>',
      ...(targetEl ? { elementRef: targetEl } : {}),
    },
  ];
}

function checkThirdPartyOverlays(
  doc: Document,
  win: Window,
  issueCounter: { value: number },
): AuditIssue[] {
  const issues: AuditIssue[] = [];

  for (const script of Array.from(doc.querySelectorAll('script[src]'))) {
    const src = script.getAttribute('src') || '';
    if (!OVERLAY_VENDOR_RE.test(src)) {
      continue;
    }
    issueCounter.value += 1;
    issues.push({
      id: `overlay-vendor-${issueCounter.value}`,
      ruleId: 'third-party-overlay-conflict',
      wcagCriterion: '2.1.2 / 4.1.2 Conflito de Widget/Overlay',
      wcagLevel: 'A',
      category: 'keyboard',
      severity: 'warning',
      title: 'Widget de overlay automático de acessibilidade detectado',
      description:
        'Overlays de terceiros não corrigem problemas estruturais de código-fonte para WCAG/eMAG e frequentemente interferem na navegação de leitores de tela e atalhos de teclado.',
      recommendation:
        'Corrija as barreiras diretamente no HTML/CSS/ARIA da aplicação em vez de depender de scripts de overlay de terceiros.',
      selector: buildUniqueSelector(script),
      snippet: buildElementSnippet(script),
      elementRef: script,
    });
    break;
  }

  for (const widget of Array.from(doc.querySelectorAll(LIBRAS_WIDGET_SELECTOR))) {
    if (isInsideAuditorHost(widget)) {
      continue;
    }
    const positiveTab = widget.querySelector('[tabindex]:not([tabindex="0"]):not([tabindex="-1"])');
    const hiddenFocusable =
      Array.from(
        widget.querySelectorAll('[aria-hidden="true"] a[href], [aria-hidden="true"] button'),
      ).length > 0;
    const unnamedBtn = Array.from(widget.querySelectorAll('button, [role="button"]')).find(
      (btn) => isElementVisible(btn, win) && !computeAccessibleName(btn, doc),
    );
    if (!positiveTab && !hiddenFocusable && !unnamedBtn) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `overlay-libras-${issueCounter.value}`,
      ruleId: 'third-party-overlay-conflict',
      wcagCriterion: '2.1.2 / 4.1.2 Conflito de Widget/Overlay',
      wcagLevel: 'A',
      category: 'keyboard',
      severity: 'warning',
      title: 'Widget assistivo/Libras apresenta conflito de foco ou rótulo ausente',
      description:
        'O widget assistivo inserido na página possui controle sem nome acessível, tabindex positivo ou elemento focável dentro de aria-hidden="true".',
      recommendation:
        'Atualize o widget para a versão mais recente e garanta aria-label descritivo e tabindex="0" no botão flutuante.',
      selector: buildUniqueSelector(widget),
      snippet: buildElementSnippet(widget),
      box: getElementBoundingBox(widget, win),
      elementRef: widget,
    });
    break;
  }

  return issues;
}

/**
 * Analisa gráficos `<canvas>`/`<svg>`, mapas interativos, declaração de acessibilidade e conflitos de overlays/widgets.
 */
export function analyzeDatavizAndPortalRules(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
  options?: AuditRunOptions,
): AuditIssue[] {
  return [
    ...checkChartCanvas(doc, win, elements, issueCounter),
    ...checkChartSvg(doc, win, elements, issueCounter),
    ...checkInteractiveMaps(doc, win, elements, issueCounter),
    ...checkPortalAccessibilityStatement(doc, options, issueCounter),
    ...checkThirdPartyOverlays(doc, win, issueCounter),
  ];
}

/**
 * Regra WCAG 1.2.6 (AAA opt-in) verificando presença de janela ou link de Libras/Língua de Sinais em vídeos.
 */
export function checkVideoSignLanguageAaa(
  doc: Document,
  win: Window,
  elements: Element[],
  issueCounter: { value: number },
): AuditIssue[] {
  const hasLibrasOnPage =
    Boolean(doc.querySelector(LIBRAS_WIDGET_SELECTOR)) ||
    LIBRAS_CUE_RE.test(doc.body?.textContent || '') ||
    Array.from(doc.querySelectorAll('a[href], track')).some((n) =>
      LIBRAS_CUE_RE.test(`${n.getAttribute('href') || ''} ${n.getAttribute('label') || ''}`),
    );
  if (hasLibrasOnPage) {
    return [];
  }

  const issues: AuditIssue[] = [];
  for (const el of elements) {
    const tag = el.tagName.toLowerCase();
    const isVideo = tag === 'video';
    const isVideoEmbed = tag === 'iframe' && VIDEO_EMBED_RE.test(el.getAttribute('src') || '');
    if ((!isVideo && !isVideoEmbed) || !isElementVisible(el, win)) {
      continue;
    }

    issueCounter.value += 1;
    issues.push({
      id: `aaa-libras-${issueCounter.value}`,
      ruleId: 'video-sign-language-missing-aaa',
      wcagCriterion: '1.2.6 Língua de Sinais (Pré-gravado)',
      wcagLevel: 'AAA',
      category: 'screen-reader',
      severity: 'warning',
      title: 'Vídeo sem indicação de janela em Libras / Língua de Sinais (1.2.6 AAA)',
      description:
        'Para conformidade Nível AAA e acessibilidade plena a pessoas surdas sinalizantes de Libras, recomenda-se interpretação em língua de sinais além das legendas.',
      recommendation:
        'Inclua janela de intérprete de Libras no vídeo ou disponibilize link para versão com interpretação em Libras.',
      selector: buildUniqueSelector(el),
      snippet: buildElementSnippet(el),
      box: getElementBoundingBox(el, win),
      elementRef: el,
    });
  }

  return issues;
}
