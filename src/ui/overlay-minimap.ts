import type { AuditIssue, BoundingBox } from '../types/audit';

export interface ErrorMinimapOptions {
  dockPosition: 'right' | 'left' | 'bottom';
  passedIssueIds?: ReadonlySet<string>;
  onSelectIssue: (issue: AuditIssue) => void;
}

/**
 * Renderiza um minimapa vertical fino na borda oposta ao painel indicando onde estão os erros
 * e avisos ao longo da altura total da página, com salto direto ao clicar.
 */
export function renderErrorMinimap(
  doc: Document,
  win: Window,
  topLayer: HTMLElement,
  issues: AuditIssue[],
  options: ErrorMinimapOptions,
): HTMLElement | null {
  topLayer.querySelector('.error-minimap')?.remove();

  const positioned = issues.filter((issue): issue is AuditIssue & { box: BoundingBox } =>
    Boolean(issue.box && (issue.box.width > 0 || issue.box.height > 0)),
  );
  if (positioned.length === 0) {
    return null;
  }

  const docHeight = Math.max(
    doc.documentElement?.scrollHeight || 0,
    doc.body?.scrollHeight || 0,
    win.innerHeight || 800,
    1,
  );

  const rail = doc.createElement('div');
  rail.className = `error-minimap ${options.dockPosition === 'left' ? 'minimap-right' : 'minimap-left'}`;
  rail.setAttribute('role', 'navigation');
  rail.setAttribute('aria-label', 'Minimapa de ocorrências na página');

  for (const issue of positioned.slice(0, 120)) {
    const pct = Math.min(98, Math.max(1, (issue.box.top / docHeight) * 100));
    const isPassed = Boolean(options.passedIssueIds?.has(issue.id));
    const marker = doc.createElement('button');
    marker.type = 'button';
    marker.className = `error-minimap-dot ${
      isPassed ? 'dot-passed' : issue.severity === 'error' ? 'dot-error' : 'dot-warning'
    }`;
    marker.style.top = `${pct}%`;
    marker.title = `${issue.severity === 'error' ? 'Erro' : 'Aviso'}: ${issue.title}`;
    marker.setAttribute('aria-label', `Ir para: ${issue.title}`);
    marker.addEventListener('click', (event) => {
      event.stopPropagation();
      options.onSelectIssue(issue);
    });
    rail.appendChild(marker);
  }

  topLayer.appendChild(rail);
  return rail;
}
