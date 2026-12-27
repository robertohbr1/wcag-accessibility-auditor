import { inferIssuePageRegion } from '../analyzers/action-plan-builder';
import { AccessibilityActionPlan, AuditIssue, TemplateShellRegion } from '../types/audit';
import { createUiElement } from './panel-filter-bar';

export interface RegionHeatmapBucket {
  region: TemplateShellRegion;
  label: string;
  searchToken: string;
  totalCount: number;
  errorCount: number;
  warningCount: number;
}

const REGION_ORDER: ReadonlyArray<{
  region: TemplateShellRegion;
  label: string;
  searchToken: string;
}> = [
  { region: 'header', label: 'Cabeçalho', searchToken: 'regiao:cabecalho' },
  { region: 'nav', label: 'Menu', searchToken: 'regiao:menu' },
  { region: 'main', label: 'Conteúdo', searchToken: 'regiao:conteudo' },
  { region: 'aside', label: 'Lateral', searchToken: 'regiao:lateral' },
  { region: 'footer', label: 'Rodapé', searchToken: 'regiao:rodape' },
];

/**
 * Agrupa ocorrências por região da página para renderizar o mapa clicável no topo da triagem.
 */
export function buildRegionHeatmapBuckets(
  issues: ReadonlyArray<AuditIssue>,
  plan?: AccessibilityActionPlan,
): RegionHeatmapBucket[] {
  const counts = new Map<TemplateShellRegion, { errors: number; warnings: number }>();
  for (const issue of issues) {
    const rawRegion = plan?.issueMetaById[issue.id]?.region ?? inferIssuePageRegion(issue.selector);
    const normalized: TemplateShellRegion = rawRegion === 'unknown' ? 'main' : rawRegion;
    const entry = counts.get(normalized) ?? { errors: 0, warnings: 0 };
    if (issue.severity === 'error') {
      entry.errors += 1;
    } else {
      entry.warnings += 1;
    }
    counts.set(normalized, entry);
  }

  return REGION_ORDER.map((def) => {
    const c = counts.get(def.region);
    if (!c || c.errors + c.warnings === 0) {
      return null;
    }
    return {
      region: def.region,
      label: def.label,
      searchToken: def.searchToken,
      totalCount: c.errors + c.warnings,
      errorCount: c.errors,
      warningCount: c.warnings,
    };
  }).filter((b): b is RegionHeatmapBucket => b !== null);
}

/**
 * Renderiza chips clicáveis com barra proporcional de intensidade por região da página.
 */
export function renderRegionHeatmapStrip(
  doc: Document,
  buckets: ReadonlyArray<RegionHeatmapBucket>,
  activeQuery: string,
  onSelectRegionToken: (token: string) => void,
): HTMLElement | null {
  if (buckets.length === 0) {
    return null;
  }
  const maxCount = Math.max(...buckets.map((b) => b.totalCount), 1);
  const strip = createUiElement(doc, 'div', 'region-heatmap-strip');
  strip.setAttribute('aria-label', 'Distribuição de problemas por região');

  const queryLower = activeQuery.toLowerCase();
  for (const bucket of buckets) {
    const active = queryLower.includes(bucket.searchToken);
    const chip = createUiElement(doc, 'button', `region-heatmap-chip ${active ? 'active' : ''}`);
    chip.type = 'button';
    chip.setAttribute('aria-pressed', String(active));
    chip.setAttribute('data-region-token', bucket.searchToken);
    chip.title = `${bucket.label}: ${bucket.errorCount} erro(s), ${bucket.warningCount} aviso(s)`;

    const text = createUiElement(doc, 'span', '', `${bucket.label} (${bucket.totalCount})`);
    const barTrack = createUiElement(doc, 'span', 'region-heatmap-track');
    const barFill = createUiElement(
      doc,
      'span',
      `region-heatmap-fill ${bucket.errorCount > 0 ? 'has-error' : 'warn-only'}`,
    );
    barFill.style.width = `${Math.max(18, Math.round((bucket.totalCount / maxCount) * 100))}%`;
    barTrack.appendChild(barFill);

    chip.append(text, barTrack);
    chip.addEventListener('click', () => onSelectRegionToken(bucket.searchToken));
    strip.appendChild(chip);
  }
  return strip;
}
