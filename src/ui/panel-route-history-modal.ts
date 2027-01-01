import {
  buildRouteHistoryChartSvg,
  type RouteAuditHistoryEntry,
} from '../analyzers/route-audit-history';
import { copyTextWithFeedback, createUiElement } from './panel-filter-bar';
import { applyRawHint } from './panel-hints';

function formatHistoryMarkdown(
  pageUrl: string,
  entries: ReadonlyArray<RouteAuditHistoryEntry>,
): string {
  const lines = [
    `# Histórico e Tendência da Rota`,
    `URL: ${pageUrl || 'desconhecida'}`,
    '',
    '| Data/Hora | Nota WCAG | Nota UX | Erros | Avisos | Delta WCAG |',
    '| --- | ---: | ---: | ---: | ---: | ---: |',
  ];
  entries.forEach((entry, idx) => {
    const prev = idx > 0 ? entries[idx - 1] : null;
    const delta = prev
      ? `${entry.wcagScore - prev.wcagScore >= 0 ? '+' : ''}${entry.wcagScore - prev.wcagScore}`
      : '—';
    const dt = entry.auditedAtIso.replace('T', ' ').slice(0, 19);
    lines.push(
      `| ${dt} | ${entry.wcagScore}/100 | ${entry.uxScore}/100 | ${entry.errorCount} | ${entry.warningCount} | ${delta} |`,
    );
  });
  return lines.join('\n');
}

/**
 * Renderiza o modal acessível "Histórico e Tendência da Rota" com gráfico SVG ampliado,
 * tabela cronológica, cópia em Markdown e limpeza do histórico local.
 */
export function buildRouteHistoryModal(
  doc: Document,
  pageUrl: string,
  initialEntries: ReadonlyArray<RouteAuditHistoryEntry>,
  onClose: () => void,
  onClearHistory: () => void,
  onAnnounce?: (message: string) => void,
): HTMLElement {
  let entries = [...initialEntries];
  const modal = createUiElement(doc, 'section', 'calibrator-modal route-history-modal');
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-label', 'Histórico e tendência desta rota');

  const hdr = createUiElement(doc, 'div', 'comparison-header');
  hdr.appendChild(createUiElement(doc, 'strong', '', '📈 Histórico e Tendência da Rota'));
  const closeBtn = createUiElement(doc, 'button', 'copy-btn', '×');
  closeBtn.type = 'button';
  closeBtn.setAttribute('data-focus-key', 'route-history-close');
  closeBtn.setAttribute('aria-label', 'Fechar histórico da rota');
  applyRawHint(closeBtn, 'Fechar histórico', 'Fecha o gráfico de evolução e retorna o foco.');
  closeBtn.addEventListener('click', onClose);
  hdr.appendChild(closeBtn);
  modal.appendChild(hdr);

  const body = createUiElement(doc, 'div', 'route-history-body');
  modal.appendChild(body);

  const renderContent = (): void => {
    body.innerHTML = '';
    const urlLine = createUiElement(doc, 'p', 'card-desc', `Rota: ${pageUrl || 'página atual'}`);
    body.appendChild(urlLine);

    if (entries.length < 2) {
      body.appendChild(
        createUiElement(
          doc,
          'p',
          'card-desc',
          entries.length === 0
            ? 'Nenhuma execução registrada ainda para esta rota. Execute auditorias nesta página para acompanhar a evolução.'
            : '1 execução registrada até agora. Continue auditando após suas correções para visualizar o gráfico de tendência e os deltas.',
        ),
      );
    }

    if (entries.length >= 2) {
      const chartWrap = createUiElement(doc, 'div', 'route-history-chart-wrap');
      chartWrap.innerHTML = buildRouteHistoryChartSvg(entries);
      body.appendChild(chartWrap);
    }

    if (entries.length > 0) {
      const table = createUiElement(doc, 'table', 'privacy-modal-table');
      const thead = createUiElement(doc, 'thead', '');
      const headRow = createUiElement(doc, 'tr', '');
      for (const col of ['Data/Hora', 'WCAG', 'UX', 'Erros', 'Avisos', 'Delta']) {
        headRow.appendChild(createUiElement(doc, 'th', '', col));
      }
      thead.appendChild(headRow);
      const tbody = createUiElement(doc, 'tbody', '');
      entries.forEach((entry, idx) => {
        const prev = idx > 0 ? entries[idx - 1] : null;
        const deltaNum = prev ? entry.wcagScore - prev.wcagScore : null;
        const deltaText = deltaNum === null ? '—' : `${deltaNum > 0 ? '+' : ''}${deltaNum} pts`;
        const tr = createUiElement(doc, 'tr', '');
        tr.appendChild(
          createUiElement(doc, 'td', '', entry.auditedAtIso.replace('T', ' ').slice(0, 19)),
        );
        tr.appendChild(createUiElement(doc, 'td', '', `${entry.wcagScore}/100`));
        tr.appendChild(createUiElement(doc, 'td', '', `${entry.uxScore}/100`));
        tr.appendChild(createUiElement(doc, 'td', '', String(entry.errorCount)));
        tr.appendChild(createUiElement(doc, 'td', '', String(entry.warningCount)));
        tr.appendChild(createUiElement(doc, 'td', '', deltaText));
        tbody.appendChild(tr);
      });
      table.append(thead, tbody);
      body.appendChild(table);
    }
  };

  renderContent();

  const actions = createUiElement(doc, 'div', 'calibrator-actions');
  const copyBtn = createUiElement(doc, 'button', 'copy-btn', '📋 Copiar Evolução (MD)');
  copyBtn.type = 'button';
  applyRawHint(
    copyBtn,
    'Copiar Evolução (Markdown)',
    'Copia a tabela de evolução da rota em Markdown para colar em relatórios, PRs ou SEI.',
  );
  copyBtn.addEventListener('click', () =>
    copyTextWithFeedback(
      doc,
      copyBtn,
      formatHistoryMarkdown(pageUrl, entries),
      '📋 Copiar Evolução (MD)',
      'Histórico de evolução copiado em Markdown.',
      onAnnounce,
    ),
  );

  const clearBtn = createUiElement(doc, 'button', 'copy-btn', '🗑️ Limpar Histórico');
  clearBtn.type = 'button';
  applyRawHint(
    clearBtn,
    'Limpar histórico da rota',
    'Remove os registros salvos localmente para esta rota e reinicia o gráfico de tendência.',
  );
  clearBtn.addEventListener('click', () => {
    onClearHistory();
    entries = [];
    renderContent();
    onAnnounce?.('Histórico local da rota removido.');
  });

  actions.append(copyBtn, clearBtn);
  modal.appendChild(actions);
  return modal;
}
