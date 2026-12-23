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

  function renderStructureView(resultsEl, report, onInspectSelector, onNarrateSelector, stateOpts) {
    resultsEl.innerHTML = '';
    const opts = stateOpts || {};
    const norm = (v) =>
      String(v || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();

    if (opts.onQueryChange || opts.onToggleOnlyProblems) {
      const controls = document.createElement('div');
      controls.className = 'structure-controls-row';
      if (opts.onQueryChange) {
        const searchInput = document.createElement('input');
        searchInput.type = 'search';
        searchInput.value = opts.query || '';
        searchInput.placeholder = 'Buscar na estrutura (texto, role ou seletor)...';
        searchInput.setAttribute('aria-label', 'Buscar na estrutura');
        searchInput.addEventListener('input', () => opts.onQueryChange(searchInput.value));
        controls.appendChild(searchInput);
      }
      if (opts.onToggleOnlyProblems) {
        const probBtn = document.createElement('button');
        probBtn.type = 'button';
        probBtn.className = `btn-sec ${opts.onlyProblems ? 'btn-active' : ''}`;
        probBtn.setAttribute('aria-pressed', String(Boolean(opts.onlyProblems)));
        probBtn.textContent = '⚠ Só com problema';
        probBtn.addEventListener('click', () => opts.onToggleOnlyProblems());
        controls.appendChild(probBtn);
      }
      resultsEl.appendChild(controls);
    }

    const items = report.screenReaderItems || [];
    const relevant = items.filter((i) =>
      ['landmark', 'heading', 'link', 'button'].includes(i.category),
    );
    if (relevant.length === 0) {
      const empty = document.createElement('div');
      empty.textContent = 'Nenhum landmark, cabeçalho, link ou botão encontrado.';
      resultsEl.appendChild(empty);
      return;
    }

    const q = norm(opts.query || '');
    let prevLevel = 0;
    let rendered = 0;
    for (const item of relevant) {
      const isHeading = item.category === 'heading';
      const level = isHeading ? item.headingLevel || 2 : 0;
      const fromLevel = prevLevel;
      const skipped = isHeading && fromLevel > 0 && level > fromLevel + 1;
      if (isHeading) prevLevel = level;

      if (opts.onlyProblems && !item.hasIssue && !skipped) {
        continue;
      }
      if (q) {
        const hay = norm(
          `${item.accessibleName || ''} ${item.announcementPreview || ''} ${item.role || ''} ${item.selector || ''}`,
        );
        if (!hay.includes(q)) continue;
      }
      rendered += 1;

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
    if (rendered === 0) {
      const empty = document.createElement('div');
      empty.textContent = 'Nenhum item da estrutura corresponde ao filtro atual.';
      resultsEl.appendChild(empty);
    }
  }

  function buildHtmlPreviewEditor(
    issue,
    onApply,
    onFetchCurrentHtml,
    onFetchSuggestedDraft,
    onAfterApply,
  ) {
    const LIVE_EDIT_DEBOUNCE_MS = 400;
    const box = document.createElement('div');
    box.className = 'html-preview-editor';

    const titleEl = document.createElement('strong');
    titleEl.textContent = 'Ajustar HTML ao vivo';

    const afterText = issue.fixExample && issue.fixExample.after ? issue.fixExample.after : '';
    const hasTag = /<[a-z][\s\S]*?>/i.test(afterText.replace(/<!--[\s\S]*?-->/g, ''));

    const helpId = `html-editor-help-${issue.id}`;
    const helperNote = document.createElement('div');
    helperNote.id = helpId;
    helperNote.className = 'card-desc';
    const updateHelperNote = (kind, confidence) => {
      const parts = [
        'Aplica sozinho na página ao parar de digitar (Ctrl+Enter aplica na hora). Use ↩ Desfazer para voltar ao original.',
      ];
      if (kind === 'css') {
        titleEl.textContent = 'Ajustar CSS ao vivo';
        parts.push('O CSS entra como <style> temporário e pode afetar outros elementos iguais.');
      } else {
        titleEl.textContent = 'Ajustar HTML ao vivo';
      }
      if (confidence === 'manual') {
        parts.push(
          'Sugestão genérica: revise o trecho — ele só é aplicado depois que você editar.',
        );
      }
      helperNote.textContent = parts.join(' ');
    };
    updateHelperNote('html', 'auto');

    const ta = document.createElement('textarea');
    ta.className = 'html-preview-textarea';
    ta.setAttribute('aria-label', `Editor HTML/CSS ao vivo para ${issue.ruleId}`);
    ta.setAttribute('aria-describedby', helpId);
    ta.value = hasTag ? afterText : afterText || issue.snippet || '';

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
            updateHelperNote(info.kind, info.confidence);
            return info;
          }
        } catch {
          // Mantém fallback local abaixo
        }
      }
      ta.value = hasTag ? afterText : afterText || issue.snippet || '';
      updateHelperNote('html', hasTag ? 'manual' : 'manual');
      return null;
    };

    void loadSuggested();

    let pendingTimer = null;
    const cancelPendingApply = () => {
      if (pendingTimer !== null) {
        clearTimeout(pendingTimer);
        pendingTimer = null;
      }
    };

    const applyFromEditor = async (silent) => {
      cancelPendingApply();
      if (!ta.isConnected) {
        return;
      }
      const code = ta.value;
      if (!code.trim()) {
        setStatus('Editor vazio: nada foi aplicado.', false);
        return;
      }
      try {
        const res = await onApply(code, setStatus, { silent });
        if (res && res.ok && onAfterApply) {
          onAfterApply(true);
        }
      } catch (err) {
        setStatus(`Erro ao aplicar: ${err instanceof Error ? err.message : String(err)}`, false);
      }
    };

    ta.addEventListener('input', () => {
      cancelPendingApply();
      if (ta.value.trim()) {
        setStatus('Aplicando...', true);
      }
      pendingTimer = setTimeout(() => {
        void applyFromEditor(true);
      }, LIVE_EDIT_DEBOUNCE_MS);
    });
    ta.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
        event.preventDefault();
        void applyFromEditor(false);
      }
    });

    const btnRow = document.createElement('div');
    btnRow.className = 'card-actions';

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'btn-sec';
    resetBtn.textContent = 'Voltar à sugestão';
    resetBtn.addEventListener('click', () => {
      void (async () => {
        const info = await loadSuggested();
        if (info && info.confidence === 'auto') {
          await applyFromEditor(true);
        }
      })();
    });

    const originalBtn = document.createElement('button');
    originalBtn.type = 'button';
    originalBtn.className = 'btn-sec';
    originalBtn.textContent = 'Partir do original';
    originalBtn.addEventListener('click', () => {
      void (async () => {
        if (!onFetchCurrentHtml) {
          ta.value = issue.snippet || '';
          ta.focus();
          return;
        }
        try {
          ta.value = await onFetchCurrentHtml();
          setStatus('HTML original carregado da página.', true);
          ta.focus();
        } catch (err) {
          setStatus(
            `Erro ao ler HTML original: ${err instanceof Error ? err.message : String(err)}`,
            false,
          );
        }
      })();
    });

    const copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'btn-sec';
    copyBtn.textContent = 'Copiar';
    copyBtn.addEventListener('click', () => {
      copyTextToClipboard(ta.value, copyBtn, 'Copiar');
    });

    btnRow.append(resetBtn, originalBtn, copyBtn);
    box.append(titleEl, helperNote, ta, btnRow, status);
    return box;
  }

  function buildQuickFieldControl(issue, spec, initialValue, onApplyValue) {
    const row = document.createElement('div');
    row.className = 'quick-field-row';
    const inputId = `dt-qf-${issue.id}`;
    const label = document.createElement('label');
    label.className = 'quick-field-label';
    label.htmlFor = inputId;
    label.textContent = spec.label;

    const wrap = document.createElement('div');
    wrap.className = 'quick-field-controls';
    const input = document.createElement('input');
    input.id = inputId;
    input.type = 'text';
    input.className = 'quick-field-input';
    input.placeholder = spec.placeholder || '';
    input.value = initialValue || '';
    const status = document.createElement('span');
    status.className = 'quick-field-status';

    let timer = null;
    const triggerApply = (val, silent) => {
      if (timer !== null) {
        clearTimeout(timer);
        timer = null;
      }
      if (!input.isConnected) return;
      const trimmed = val.trim();
      if (!trimmed && !spec.allowEmpty) {
        status.textContent = 'Preencha';
        return;
      }
      void onApplyValue(spec.allowEmpty ? val : trimmed, status, silent);
    };

    input.addEventListener('input', () => {
      if (timer !== null) clearTimeout(timer);
      status.textContent = 'Aplicando...';
      timer = setTimeout(() => triggerApply(input.value, true), 350);
    });
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        triggerApply(input.value, false);
      }
    });

    wrap.append(input, status);
    row.append(label, wrap);

    if (Array.isArray(spec.suggestions) && spec.suggestions.length > 0) {
      const chips = document.createElement('div');
      chips.className = 'card-actions';
      for (const s of spec.suggestions) {
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'selector-chip';
        chip.textContent = s === '' ? 'Decorativa (alt="")' : s;
        chip.addEventListener('click', () => {
          input.value = s;
          triggerApply(s, true);
        });
        chips.appendChild(chip);
      }
      row.appendChild(chips);
    }
    return row;
  }

  function buildContrastTunerControl(issue, initial, onEvaluateAndApply, onSuggestLevel) {
    const box = document.createElement('div');
    box.className = 'contrast-tuner-box';
    const title = document.createElement('strong');
    title.textContent = 'Ajuste interativo de contraste';
    const metricsEl = document.createElement('div');
    metricsEl.className = 'contrast-tuner-metrics';

    let fgHex = initial.fgHex || '#334155';
    let bgHex = initial.bgHex || '#FFFFFF';

    const fgInput = document.createElement('input');
    fgInput.type = 'color';
    fgInput.value = fgHex.toLowerCase();
    fgInput.setAttribute('aria-label', `Cor de primeiro plano para ${issue.selector}`);

    const bgInput = document.createElement('input');
    bgInput.type = 'color';
    bgInput.value = bgHex.toLowerCase();
    bgInput.setAttribute('aria-label', `Cor de fundo para ${issue.selector}`);

    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = '0';
    slider.max = '100';
    slider.value = String(initial.lightnessPercent ?? 40);
    slider.setAttribute('aria-label', `Luminosidade para ${issue.selector}`);

    const refresh = async (apply, lightnessOverride) => {
      const m = await onEvaluateAndApply({
        fgHex,
        bgHex,
        fontSizePx: initial.fontSizePx,
        fontWeight: initial.fontWeight,
        lightnessOverride,
        apply,
      });
      if (m) {
        fgHex = m.fgHex || fgHex;
        bgHex = m.bgHex || bgHex;
        fgInput.value = fgHex.toLowerCase();
        metricsEl.textContent = `Contraste: ${m.ratio.toFixed(2)}:1 · AA (${m.requiredAa}:1) ${m.passesAa ? '✓' : '✗'} · AAA (${m.requiredAaa}:1) ${m.passesAaa ? '✓' : '✗'} · APCA Lc ${m.apcaLc}`;
      }
    };

    fgInput.addEventListener('input', () => {
      fgHex = fgInput.value.toUpperCase();
      void refresh(true);
    });
    bgInput.addEventListener('input', () => {
      bgHex = bgInput.value.toUpperCase();
      void refresh(true);
    });
    slider.addEventListener('input', () => {
      void refresh(true, Number(slider.value));
    });

    const pickers = document.createElement('div');
    pickers.className = 'card-actions';
    const fgLabel = document.createElement('label');
    fgLabel.append('Texto/cor ', fgInput);
    const bgLabel = document.createElement('label');
    bgLabel.append('Fundo ', bgInput);
    pickers.append(fgLabel, bgLabel);

    const sliderLabel = document.createElement('label');
    sliderLabel.append('Luminosidade: ', slider);

    const autoRow = document.createElement('div');
    autoRow.className = 'card-actions';
    const aaBtn = document.createElement('button');
    aaBtn.type = 'button';
    aaBtn.className = 'btn-sec';
    aaBtn.textContent = 'Auto AA';
    aaBtn.addEventListener('click', () => {
      void (async () => {
        const nextHex = await onSuggestLevel(fgHex, bgHex, initial.requiredAa || 4.5);
        if (nextHex) {
          fgHex = nextHex;
          await refresh(true);
        }
      })();
    });
    const aaaBtn = document.createElement('button');
    aaaBtn.type = 'button';
    aaaBtn.className = 'btn-sec';
    aaaBtn.textContent = 'Auto AAA';
    aaaBtn.addEventListener('click', () => {
      void (async () => {
        const nextHex = await onSuggestLevel(fgHex, bgHex, initial.requiredAaa || 7.0);
        if (nextHex) {
          fgHex = nextHex;
          await refresh(true);
        }
      })();
    });
    autoRow.append(aaBtn, aaaBtn);

    void refresh(false);
    box.append(title, metricsEl, pickers, sliderLabel, autoRow);
    return box;
  }

  function renderAttachmentsView(resultsEl, summary) {
    resultsEl.innerHTML = '';
    const head = document.createElement('div');
    head.className = 'card';
    head.textContent = `Anexos: ${summary.items.length} · Erros: ${summary.totalErrors} · Bloqueados: ${summary.blockedCount} · Vídeos sem legenda: ${summary.mediaMissingCaptionsCount}`;
    resultsEl.appendChild(head);

    if (summary.items.length === 0 && summary.mediaElements.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'card';
      empty.textContent =
        'Nenhum anexo (.pdf/.docx/.xlsx/.pptx/.vtt/.srt) ou mídia (<video>/<audio>) encontrado nesta página.';
      resultsEl.appendChild(empty);
      return;
    }

    for (const item of summary.items) {
      const card = document.createElement('article');
      card.className = `card ${item.status === 'blocked' || (item.result && item.result.errorCount > 0) ? 'warning' : ''}`;
      const title = document.createElement('div');
      title.className = 'card-title';
      title.textContent = `[${item.kind.toUpperCase()}] ${item.fileName}`;
      const desc = document.createElement('div');
      desc.className = 'card-desc';
      if (item.status === 'audited' && item.result) {
        desc.textContent = `Nota ${item.result.score}/100 (${item.result.grade}) · ${item.result.errorCount} erro(s), ${item.result.warningCount} aviso(s)`;
        card.append(title, desc);
      } else {
        desc.textContent = item.error || 'Bloqueado';
        const copyCliBtn = document.createElement('button');
        copyCliBtn.type = 'button';
        copyCliBtn.className = 'btn-sec';
        copyCliBtn.textContent = 'Copiar comando CLI';
        copyCliBtn.addEventListener('click', () =>
          copyTextToClipboard(item.cliCommand, copyCliBtn, 'Copiar comando CLI'),
        );
        card.append(title, desc, copyCliBtn);
      }
      resultsEl.appendChild(card);
    }

    for (const media of summary.mediaElements) {
      const card = document.createElement('article');
      card.className = `card ${media.tagName === 'video' && !media.hasCaptionTrack ? 'warning' : ''}`;
      const title = document.createElement('div');
      title.className = 'card-title';
      title.textContent =
        media.tagName === 'video'
          ? media.hasCaptionTrack
            ? '🎬 <video> com faixa de legenda'
            : '⚠ <video> sem <track kind="captions">'
          : `🔊 <audio> ${media.hasControls ? 'com controles' : 'sem controles'}`;
      const code = document.createElement('code');
      code.textContent = media.src;
      card.append(title, code);
      resultsEl.appendChild(card);
    }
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
    renderAttachmentsView,
    buildHtmlPreviewEditor,
    buildQuickFieldControl,
    buildContrastTunerControl,
    buildInlineSuppressForm,
  };
})();
