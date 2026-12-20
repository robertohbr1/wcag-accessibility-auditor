(function () {
  const DISABILITY_SHORT_LABELS = {
    'blind-screen-reader': '🦯 Cegueira',
    'low-vision': '🔍 Baixa Visão',
    'color-blind': '🎨 Daltonismo',
    'deaf-hard-of-hearing': '🧏 Surdez',
    'limited-hearing': '🦻 Audição Limitada',
    'speech-voice-control': '🎙️ Voz / Fala',
    'keyboard-motor': '⌨️ Motora / Teclado',
    'limited-reach': '🖐️ Alcance Limitado',
    'photosensitive-vestibular': '⚡ Fotossensível',
    'cognitive-dyslexia': '🧠 Cognitiva / Dislexia',
    'privacy-assistive': '🔒 Privacidade (TA)',
  };

  const INTENSITY_SHORT_LABELS = {
    blocks: 'Bloqueia',
    hinders: 'Dificulta',
    inconveniences: 'Incomoda',
  };

  const AT_SHORT_LABELS = {
    'screen-reader': 'Leitor de tela',
    'braille-display': 'Linha Braille',
    'screen-magnifier': 'Lupa / Zoom',
    'keyboard-only': 'Só teclado',
    'voice-control': 'Controle por voz',
    'switch-control': 'Acionador',
    'captions-transcript': 'Legendas / Transcrição',
    'high-contrast-mode': 'Alto Contraste',
    'reduced-motion-os': 'Reduzir Movimento',
    'reading-assistant': 'Auxiliar de leitura',
  };

  function copyTextToClipboard(text, btn, restLabel) {
    const markCopied = () => {
      btn.textContent = 'Copiado!';
      setTimeout(() => {
        btn.textContent = restLabel;
      }, 1400);
    };
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      navigator.clipboard
        .writeText(text)
        .then(markCopied)
        .catch(() => {});
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      markCopied();
    }
  }

  function formatTicketMarkdownLocal(issue, meta) {
    const lines = [
      `### [Acessibilidade] ${issue.title}`,
      '',
      `- **Regra:** \`${issue.ruleId}\` | **Critério:** ${issue.wcagCriterion} (Nível ${issue.wcagLevel})`,
      ...(meta
        ? [
            `- **Prioridade:** ${meta.tierLabel} (Impacto ${meta.impactScore}/100) | **Esforço:** ${meta.effortLabel}`,
            `- **Região:** ${meta.isTemplateWide ? `${meta.regionLabel} (Template Global)` : meta.regionLabel}`,
          ]
        : []),
      ...(issue.userImpactSummary ? [`- **Como afeta:** ${issue.userImpactSummary}`] : []),
      `- **O que alterar:** ${issue.recommendation}`,
      `- **Seletor CSS:** \`${issue.selector}\``,
      ...(issue.suggestedColorHex ? [`- **Cor sugerida:** \`${issue.suggestedColorHex}\``] : []),
    ];
    if (issue.snippet) {
      lines.push('', '**Trecho atual:**', '```html', issue.snippet, '```');
    }
    if (issue.fixExample) {
      lines.push(
        '',
        '**Antes / Depois sugerido:**',
        '```html',
        `<!-- Antes -->\n${issue.fixExample.before}\n\n<!-- Depois -->\n${issue.fixExample.after}`,
        '```',
      );
    }
    return lines.join('\n');
  }

  function appendFixPreviewAndColor(card, issue) {
    if (issue.suggestedColorHex) {
      const colorRow = document.createElement('div');
      colorRow.className = 'suggested-chip';
      const swatch = document.createElement('span');
      swatch.className = 'color-swatch';
      swatch.style.backgroundColor = issue.suggestedColorHex;
      colorRow.append(
        document.createTextNode('Cor sugerida: '),
        swatch,
        document.createTextNode(` ${issue.suggestedColorHex}`),
      );
      card.appendChild(colorRow);
    }
    if (issue.fixExample) {
      const box = document.createElement('div');
      box.className = 'fix-preview';
      const before = document.createElement('div');
      before.className = 'fix-row fix-before';
      const bStrong = document.createElement('strong');
      bStrong.textContent = 'Antes: ';
      const bCode = document.createElement('code');
      bCode.textContent = issue.fixExample.before;
      before.append(bStrong, bCode);

      const after = document.createElement('div');
      after.className = 'fix-row fix-after';
      const aStrong = document.createElement('strong');
      aStrong.textContent = 'Depois: ';
      const aCode = document.createElement('code');
      aCode.textContent = issue.fixExample.after;
      after.append(aStrong, aCode);

      box.append(before, after);
      card.appendChild(box);
    }
  }

  function renderCoverageView(resultsEl, report) {
    resultsEl.innerHTML = '';
    const matrix = report.coverageMatrix;
    if (!matrix) {
      resultsEl.textContent = 'Matriz de cobertura indisponível.';
      return;
    }
    const s = matrix.summary;
    const hdr = document.createElement('div');
    hdr.className = 'card';
    hdr.innerHTML = '';
    const title = document.createElement('div');
    title.className = 'card-title';
    title.textContent = `Cobertura WCAG (${s.totalCriteria} critérios): ${s.automatedCount} automatizados · ${s.partialCount} parciais · ${s.manualOnlyCount} manuais · ${s.notTestedCount} não testados`;
    hdr.appendChild(title);
    if (report.performanceProfile) {
      const perf = document.createElement('div');
      perf.className = 'card-desc';
      perf.textContent = `⏱ Tempo total: ${report.performanceProfile.totalDurationMs} ms (${report.performanceProfile.skippedCount} analisador(es) pulado(s)).`;
      hdr.appendChild(perf);
    }
    resultsEl.appendChild(hdr);

    for (const c of matrix.criteria) {
      const card = document.createElement('article');
      card.className = `card ${c.status === 'fail' ? '' : 'warning'}`;
      const meta = document.createElement('div');
      meta.className = 'card-meta';
      meta.textContent = `${c.code} (${c.level}) · ${c.coverageKind} · ${c.status}`;
      const t = document.createElement('div');
      t.className = 'card-title';
      t.textContent = c.name;
      const d = document.createElement('div');
      d.className = 'card-desc';
      d.textContent =
        c.automatedRuleIds.length > 0
          ? `Regras: ${c.automatedRuleIds.join(', ')}`
          : 'Sem regra automatizada';
      card.append(meta, t, d);
      resultsEl.appendChild(card);
    }
  }

  function buildInlineSuppressForm(issue, onSave, onCancel) {
    const form = document.createElement('form');
    form.className = 'suppression-form';
    const reasonInput = document.createElement('input');
    reasonInput.type = 'text';
    reasonInput.required = true;
    reasonInput.placeholder = 'Motivo do falso positivo / risco aceito...';
    const ownerInput = document.createElement('input');
    ownerInput.type = 'text';
    ownerInput.placeholder = 'Responsável (opcional)';
    const submitBtn = document.createElement('button');
    submitBtn.type = 'submit';
    submitBtn.className = 'btn-primary';
    submitBtn.textContent = 'Confirmar';
    const cancelBtn = document.createElement('button');
    cancelBtn.type = 'button';
    cancelBtn.className = 'btn-sec';
    cancelBtn.textContent = 'Cancelar';
    cancelBtn.addEventListener('click', onCancel);
    form.append(reasonInput, ownerInput, submitBtn, cancelBtn);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const reason = reasonInput.value.trim();
      if (!reason) return;
      onSave({
        ruleId: issue.ruleId,
        selector: issue.selector,
        reason,
        ...(ownerInput.value.trim() ? { owner: ownerInput.value.trim() } : {}),
      });
    });
    return form;
  }

  function renderStructureView(resultsEl, report, onInspectSelector, onNarrateSelector) {
    resultsEl.innerHTML = '';
    const items = report.screenReaderItems || [];
    const relevant = items.filter((i) =>
      ['landmark', 'heading', 'link', 'button'].includes(i.category),
    );
    if (relevant.length === 0) {
      resultsEl.textContent = 'Nenhum landmark, cabeçalho, link ou botão encontrado.';
      return;
    }

    let prevLevel = 0;
    for (const item of relevant) {
      const isHeading = item.category === 'heading';
      const level = isHeading ? item.headingLevel || 2 : 0;
      const fromLevel = prevLevel;
      const skipped = isHeading && fromLevel > 0 && level > fromLevel + 1;
      if (isHeading) prevLevel = level;

      const row = document.createElement('div');
      row.className = `structure-row ${item.hasIssue || skipped ? 'structure-row-warn' : ''}`;
      if (isHeading && level > 1) {
        row.style.marginLeft = `${Math.min((level - 1) * 14, 70)}px`;
      }

      const main = document.createElement('div');
      main.className = 'structure-row-main';
      const pill = document.createElement('span');
      pill.className = 'pill';
      pill.textContent = isHeading ? `H${level}` : item.role || item.category;
      const label = document.createElement('span');
      label.textContent = item.accessibleName || item.announcementPreview || '(sem nome)';
      main.append(pill, label);
      if (skipped) {
        const alertPill = document.createElement('span');
        alertPill.className = 'pill';
        alertPill.textContent = `Salto H${fromLevel}→H${level}`;
        main.appendChild(alertPill);
      }

      const actions = document.createElement('div');
      actions.className = 'card-actions';
      const inspectBtn = document.createElement('button');
      inspectBtn.type = 'button';
      inspectBtn.className = 'btn-sec';
      inspectBtn.textContent = 'Inspecionar';
      inspectBtn.addEventListener('click', () => onInspectSelector(item.selector));

      const narrateBtn = document.createElement('button');
      narrateBtn.type = 'button';
      narrateBtn.className = 'btn-sec';
      narrateBtn.textContent = '🔊 Narrar';
      narrateBtn.addEventListener('click', () => onNarrateSelector(item.selector));

      actions.append(inspectBtn, narrateBtn);
      row.append(main, actions);
      resultsEl.appendChild(row);
    }
  }

  function buildHtmlPreviewEditor(
    issue,
    onApply,
    onRestore,
    onResetStatus,
    onFetchCurrentHtml,
    onFetchSuggestedDraft,
  ) {
    const box = document.createElement('div');
    box.className = 'html-preview-editor';

    const titleEl = document.createElement('strong');
    titleEl.textContent = 'Testar HTML / CSS ao vivo na página';

    const afterText = issue.fixExample && issue.fixExample.after ? issue.fixExample.after : '';
    const hasTag = /<[a-z][\s\S]*?>/i.test(afterText.replace(/<!--[\s\S]*?-->/g, ''));

    const presetRow = document.createElement('div');
    presetRow.className = 'card-actions';
    const useSuggestedBtn = document.createElement('button');
    useSuggestedBtn.type = 'button';
    useSuggestedBtn.className = 'btn-sec';
    useSuggestedBtn.textContent = 'Usar sugestão';
    const useCurrentBtn = document.createElement('button');
    useCurrentBtn.type = 'button';
    useCurrentBtn.className = 'btn-sec';
    useCurrentBtn.textContent = 'Usar HTML atual';
    presetRow.append(useSuggestedBtn, useCurrentBtn);

    const helperNote = document.createElement('div');
    helperNote.className = 'card-desc';
    helperNote.hidden = true;

    const ta = document.createElement('textarea');
    ta.className = 'html-preview-textarea';
    ta.setAttribute('aria-label', `Editor HTML/CSS ao vivo para ${issue.ruleId}`);
    ta.value = afterText || issue.snippet || (hasTag ? afterText : '');

    const status = document.createElement('div');
    status.className = 'card-desc';
    const setStatus = (msg, ok = true) => {
      status.textContent = msg;
      status.style.color = ok ? '#166534' : '#b91c1c';
      status.style.fontWeight = '600';
    };

    const loadSuggested = async () => {
      if (onFetchSuggestedDraft) {
        try {
          const info = await onFetchSuggestedDraft();
          if (info && typeof info.draft === 'string' && info.draft.trim()) {
            ta.value = info.draft;
            if (info.kind === 'css') {
              titleEl.textContent = 'Testar CSS ao vivo na página';
              helperNote.textContent =
                'Alteração CSS: será injetada como <style> temporário e pode atualizar outros elementos correspondentes na tela.';
              helperNote.hidden = false;
            } else {
              titleEl.textContent = 'Testar HTML ao vivo na página';
              helperNote.hidden = true;
            }
            return;
          }
        } catch {
          // Mantém fallback local abaixo
        }
      }
      ta.value = hasTag ? afterText : afterText || issue.snippet || '';
    };

    void loadSuggested();

    useSuggestedBtn.addEventListener('click', () => {
      void loadSuggested();
    });
    useCurrentBtn.addEventListener('click', () => {
      void (async () => {
        if (!onFetchCurrentHtml) {
          ta.value = issue.snippet || '';
          return;
        }
        try {
          ta.value = await onFetchCurrentHtml();
          setStatus('HTML atual carregado da página.', true);
        } catch (err) {
          setStatus(
            `Erro ao ler HTML atual: ${err instanceof Error ? err.message : String(err)}`,
            false,
          );
        }
      })();
    });

    const btnRow = document.createElement('div');
    btnRow.className = 'card-actions';

    const applyBtn = document.createElement('button');
    applyBtn.type = 'button';
    applyBtn.className = 'btn-primary';
    applyBtn.textContent = 'Aplicar na página';
    applyBtn.addEventListener('click', () => {
      void (async () => {
        applyBtn.disabled = true;
        try {
          await onApply(ta.value, setStatus);
        } catch (err) {
          setStatus(`Erro ao aplicar: ${err instanceof Error ? err.message : String(err)}`, false);
        } finally {
          applyBtn.disabled = false;
        }
      })();
    });

    const restoreBtn = document.createElement('button');
    restoreBtn.type = 'button';
    restoreBtn.className = 'btn-sec';
    restoreBtn.textContent = 'Restaurar original';
    restoreBtn.addEventListener('click', () => {
      void (async () => {
        restoreBtn.disabled = true;
        try {
          await onRestore(setStatus);
          if (onResetStatus) onResetStatus();
        } catch (err) {
          setStatus(
            `Erro ao restaurar: ${err instanceof Error ? err.message : String(err)}`,
            false,
          );
        } finally {
          restoreBtn.disabled = false;
        }
      })();
    });

    btnRow.append(applyBtn, restoreBtn);
    box.append(titleEl, presetRow, helperNote, ta, btnRow, status);
    return box;
  }

  window.DevtoolsRendererHelper = {
    DISABILITY_SHORT_LABELS,
    INTENSITY_SHORT_LABELS,
    AT_SHORT_LABELS,
    copyTextToClipboard,
    formatTicketMarkdownLocal,
    appendFixPreviewAndColor,
    renderCoverageView,
    renderStructureView,
    buildHtmlPreviewEditor,
    buildInlineSuppressForm,
  };
})();
