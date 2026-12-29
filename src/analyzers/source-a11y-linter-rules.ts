import { SourceLintIssue } from '../types/audit';
import { lintSecurityAndV11SourceRules } from './source-security-and-v11-linter';

export function buildLineStarts(source: string): number[] {
  const starts = [0];
  for (let i = 0; i < source.length; i += 1) {
    if (source.charCodeAt(i) === 10) {
      starts.push(i + 1);
    }
  }
  return starts;
}

export function resolveLineAndColumn(
  lineStarts: number[],
  offset: number,
): { line: number; column: number } {
  let low = 0;
  let high = lineStarts.length - 1;
  while (low <= high) {
    const mid = (low + high) >> 1;
    if (lineStarts[mid] <= offset) {
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  const lineIdx = Math.max(0, high);
  return {
    line: lineIdx + 1,
    column: offset - lineStarts[lineIdx] + 1,
  };
}

export function makeSourceSnippet(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, 120);
}

function findTagOpenings(
  source: string,
  tagPattern: RegExp,
): Array<{ index: number; raw: string; attrs: string }> {
  const results: Array<{ index: number; raw: string; attrs: string }> = [];
  for (const match of source.matchAll(tagPattern)) {
    results.push({
      index: match.index ?? 0,
      raw: match[0],
      attrs: match[1] || '',
    });
  }
  return results;
}

function lintCssBlocks(
  cssText: string,
  baseOffset: number,
  lineStarts: number[],
  filePath: string,
  counter: { value: number },
): SourceLintIssue[] {
  const issues: SourceLintIssue[] = [];
  const rulePattern = /([^{}]+)\{([^{}]*)\}/g;
  for (const match of cssText.matchAll(rulePattern)) {
    const selector = (match[1] || '').trim();
    const body = match[2] || '';
    if (!selector.includes(':focus')) {
      continue;
    }
    const removesOutline =
      /\boutline\s*:\s*(?:none|0)(?:\s*;|\s*$|\s*!important)/i.test(body) ||
      /\boutline-style\s*:\s*none\b/i.test(body);
    const hasTransparentFallback =
      /\boutline-color\s*:\s*transparent\b/i.test(body) ||
      /\boutline\s*:\s*[^;]*transparent/i.test(body);
    const hasBoxShadow = /\bbox-shadow\s*:\s*(?!none\b)/i.test(body);

    if (removesOutline && !hasTransparentFallback) {
      const pos = resolveLineAndColumn(lineStarts, baseOffset + (match.index ?? 0));
      counter.value += 1;
      issues.push({
        id: `src-lint-${counter.value}`,
        ruleId: 'src-css-outline-none-no-fallback',
        wcagCriterion: '2.4.7 Foco Visível',
        wcagLevel: 'AA',
        category: 'keyboard',
        severity: 'warning',
        filePath,
        line: pos.line,
        column: pos.column,
        title: hasBoxShadow
          ? 'Regra :focus remove outline usando apenas box-shadow (falha em Forced Colors)'
          : 'Regra :focus suprime outline sem indicador de foco alternativo',
        recommendation:
          'Mantenha o outline padrão ou utilize outline: 2px solid transparent; outline-offset: 2px; para compatibilidade com Forced Colors.',
        snippet: makeSourceSnippet(match[0]),
      });
    }
  }
  return issues;
}

/**
 * Executa análise estática de acessibilidade diretamente em arquivos-fonte
 * (`.jsx`, `.tsx`, `.vue`, `.svelte`, `.html`, `.htm`, `.css`), reportando linha e coluna exatas.
 */
export function lintMarkupSource(sourceCode: string, filePath: string): SourceLintIssue[] {
  const issues: SourceLintIssue[] = [];
  const lineStarts = buildLineStarts(sourceCode);
  const counter = { value: 0 };
  const lowerPath = filePath.toLowerCase();

  const pushIssue = (
    offset: number,
    ruleId: string,
    wcagCriterion: string,
    wcagLevel: 'A' | 'AA',
    category: 'keyboard' | 'screen-reader' | 'usability' | 'security',
    severity: 'error' | 'warning',
    title: string,
    recommendation: string,
    snippetRaw: string,
  ): void => {
    const pos = resolveLineAndColumn(lineStarts, offset);
    counter.value += 1;
    issues.push({
      id: `src-lint-${counter.value}`,
      ruleId,
      wcagCriterion,
      wcagLevel,
      category,
      severity,
      filePath,
      line: pos.line,
      column: pos.column,
      title,
      recommendation,
      snippet: makeSourceSnippet(snippetRaw),
    });
  };

  if (lowerPath.endsWith('.css')) {
    const cssIssues = lintCssBlocks(sourceCode, 0, lineStarts, filePath, counter);
    lintSecurityAndV11SourceRules(sourceCode, filePath, pushIssue);
    return [...cssIssues, ...issues];
  }

  for (const styleMatch of sourceCode.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
    const fullMatch = styleMatch[0];
    const body = styleMatch[1] || '';
    const bodyOffset = (styleMatch.index ?? 0) + fullMatch.indexOf(body);
    issues.push(...lintCssBlocks(body, bodyOffset, lineStarts, filePath, counter));
  }

  for (const tag of findTagOpenings(
    sourceCode,
    /<img\b((?:[^>"']|"[^"]*"|'[^']*'|\{[^}]*\})*)\/?>/gi,
  )) {
    if (!/\balt\s*=/i.test(tag.attrs) && !/\{\s*\.\.\./.test(tag.attrs)) {
      pushIssue(
        tag.index,
        'src-img-missing-alt',
        '1.1.1 Conteúdo Não Textual',
        'A',
        'screen-reader',
        'error',
        'Tag <img> sem atributo alt no código-fonte',
        'Adicione alt="descrição" para imagens informativas ou alt="" para imagens decorativas.',
        tag.raw,
      );
    }
  }

  for (const tag of findTagOpenings(
    sourceCode,
    /<(?:div|span|li|p)\b((?:[^>"']|"[^"]*"|'[^']*'|\{[^}]*\})*)>/gi,
  )) {
    const hasClick = /\b(?:onClick|onclick|@click|v-on:click|on:click)\s*=/.test(tag.attrs);
    if (!hasClick) {
      continue;
    }
    const hasKeyHandler =
      /\b(?:onKeyDown|onKeyUp|onKeyPress|onkeydown|onkeyup|@keydown|@keyup|on:keydown)\s*=/.test(
        tag.attrs,
      );
    const hasRoleAndTabindex =
      /\brole\s*=/.test(tag.attrs) && /\btabIndex|tabindex\s*=/.test(tag.attrs);
    if (!hasKeyHandler || !hasRoleAndTabindex) {
      pushIssue(
        tag.index,
        'src-clickable-non-interactive',
        '2.1.1 Teclado',
        'A',
        'keyboard',
        'error',
        'Elemento não semântico clicável sem suporte completo de teclado e role',
        'Substitua por <button type="button"> nativo ou adicione role, tabIndex={0} e handler onKeyDown.',
        tag.raw,
      );
    }
  }

  for (const tag of findTagOpenings(sourceCode, /<a\b((?:[^>"']|"[^"]*"|'[^']*'|\{[^}]*\})*)>/gi)) {
    const hasSpread = /\{\s*\.\.\./.test(tag.attrs);
    if (hasSpread) {
      continue;
    }
    const hrefMatch = tag.attrs.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)'|\{([^}]*)\})/i);
    const hrefVal = (hrefMatch?.[1] ?? hrefMatch?.[2] ?? hrefMatch?.[3] ?? '')
      .trim()
      .replace(/^["'`]|["'`]$/g, '');
    if (!hrefMatch || !hrefVal || hrefVal === '#' || /^javascript:/i.test(hrefVal)) {
      pushIssue(
        tag.index,
        'src-anchor-invalid-href',
        '2.1.1 Teclado',
        'A',
        'keyboard',
        'error',
        'Link <a> sem href válido (ou usando href="#" / javascript:)',
        'Use uma URL válida em href ou substitua por <button type="button"> para ações locais.',
        tag.raw,
      );
    }
  }

  for (const match of sourceCode.matchAll(
    /\btab[Ii]ndex\s*=\s*(?:"(\d+)"|'(-?\d+)'|\{\s*(\d+)\s*\})/g,
  )) {
    const val = parseInt(match[1] ?? match[2] ?? match[3] ?? '0', 10);
    if (!Number.isNaN(val) && val > 0) {
      pushIssue(
        match.index ?? 0,
        'src-positive-tabindex',
        '2.4.3 Ordem do Foco',
        'A',
        'keyboard',
        'warning',
        `Uso de tabIndex positivo (${val}) no código-fonte`,
        'Substitua por tabIndex={0} (ou tabindex="0") e organize a ordem visual no JSX/HTML.',
        match[0],
      );
    }
  }

  for (const match of sourceCode.matchAll(
    /<[a-zA-Z0-9_-]+\b[^>]*\b(autoFocus|autofocus)\b[^>]*>/g,
  )) {
    pushIssue(
      match.index ?? 0,
      'src-autofocus-used',
      '2.4.3 Ordem do Foco',
      'A',
      'keyboard',
      'warning',
      'Uso de atributo autoFocus pode desorientar leitores de tela ao carregar a página',
      'Evite autoFocus automático no carregamento inicial; mova o foco apenas após ação explícita.',
      match[0],
    );
  }

  for (const tag of findTagOpenings(
    sourceCode,
    /<iframe\b((?:[^>"']|"[^"]*"|'[^']*'|\{[^}]*\})*)\/?>/gi,
  )) {
    if (
      !/\btitle\s*=/i.test(tag.attrs) &&
      !/\baria-label\s*=/i.test(tag.attrs) &&
      !/\{\s*\.\.\./.test(tag.attrs)
    ) {
      pushIssue(
        tag.index,
        'src-iframe-missing-title',
        '4.1.2 Nome, Função e Valor',
        'A',
        'screen-reader',
        'error',
        'Tag <iframe> sem atributo title descritivo',
        'Adicione title="Descrição do conteúdo incorporado" ao <iframe>.',
        tag.raw,
      );
    }
  }

  for (const match of sourceCode.matchAll(
    /<button\b((?:[^>"']|"[^"]*"|'[^']*'|\{[^}]*\})*)>([\s\S]*?)<\/button>/gi,
  )) {
    const attrs = match[1] || '';
    const inner = (match[2] || '').trim();
    const hasAccessibleAttr = /\b(?:aria-label|aria-labelledby|title)\s*=/i.test(attrs);
    const hasIconChild = /<(?:svg|i|span|Icon[A-Za-z0-9_]*)\b/i.test(inner);
    const strippedText = inner
      .replace(/<[^>]+>/g, '')
      .replace(/\{[^}]*\}/g, '')
      .trim();
    if (!hasAccessibleAttr && hasIconChild && !strippedText) {
      pushIssue(
        match.index ?? 0,
        'src-empty-icon-button',
        '4.1.2 Nome, Função e Valor',
        'A',
        'screen-reader',
        'error',
        'Botão de ícone no código-fonte sem texto visível, aria-label ou title',
        'Adicione aria-label="Ação do botão" ou texto oculto para leitores de tela dentro do <button>.',
        match[0],
      );
    }
  }

  for (const tag of findTagOpenings(
    sourceCode,
    /<input\b((?:[^>"']|"[^"]*"|'[^']*'|\{[^}]*\})*)\/?>/gi,
  )) {
    if (/\{\s*\.\.\./.test(tag.attrs)) {
      continue;
    }
    const typeMatch = tag.attrs.match(/\btype\s*=\s*["']([^"']+)["']/i);
    const inputType = (typeMatch?.[1] || 'text').toLowerCase();
    if (
      inputType === 'hidden' ||
      inputType === 'submit' ||
      inputType === 'button' ||
      inputType === 'reset'
    ) {
      continue;
    }
    const hasLabelLink = /\b(?:id|aria-label|aria-labelledby|title)\s*=/i.test(tag.attrs);
    if (!hasLabelLink) {
      pushIssue(
        tag.index,
        'src-input-missing-label',
        '3.3.2 Rótulos ou Instruções',
        'A',
        'screen-reader',
        'warning',
        'Campo <input> sem id para <label for> nem aria-label/title',
        'Associe <label htmlFor="..."> / <label for="..."> ou adicione aria-label descritivo.',
        tag.raw,
      );
    }
  }

  for (const match of sourceCode.matchAll(/<video\b[^>]*>([\s\S]*?)<\/video>/gi)) {
    if (!/<track\b/i.test(match[1] || '')) {
      pushIssue(
        match.index ?? 0,
        'src-video-missing-track',
        '1.2.2 Legendas (Pré-gravado)',
        'A',
        'screen-reader',
        'warning',
        'Elemento <video> sem faixa <track kind="captions"> no código-fonte',
        'Inclua <track kind="captions" src="..." srclang="pt-BR" label="Português" /> dentro de <video>.',
        match[0],
      );
    }
  }

  // Regras v9.5 de qualidade de implementação estática
  const formTagTokens = Array.from(sourceCode.matchAll(/<(\/?)form\b[^>]*>/gi));
  let formDepth = 0;
  for (const token of formTagTokens) {
    const isClosing = token[1] === '/';
    if (!isClosing) {
      if (formDepth >= 1) {
        pushIssue(
          token.index ?? 0,
          'src-nested-form',
          '3.3.2 Rótulos ou Instruções',
          'A',
          'usability',
          'warning',
          'Formulário <form> aninhado dentro de outro <form> no código-fonte',
          'Evite aninhar <form>; separe os formulários ou use o atributo form="id".',
          token[0],
        );
      }
      formDepth += 1;
    } else if (formDepth > 0) {
      formDepth -= 1;
    }
  }

  const auxButtonRe =
    /^(?:cancelar|fechar|limpar|voltar|editar|remover|excluir|apagar|copiar|adicionar|cancel|close|reset|back|edit|remove|delete)$/i;
  for (const formMatch of sourceCode.matchAll(/<form\b[^>]*>([\s\S]*?)<\/form>/gi)) {
    const formBody = formMatch[1] || '';
    const formStartOffset = (formMatch.index ?? 0) + formMatch[0].indexOf(formBody);
    const buttons = Array.from(
      formBody.matchAll(/<button\b((?:[^>"']|"[^"]*"|'[^']*'|\{[^}]*\})*)>([\s\S]*?)<\/button>/gi),
    );
    for (const btn of buttons) {
      const attrs = btn[1] || '';
      if (/\btype\s*=/i.test(attrs) || /\{\s*\.\.\./.test(attrs)) {
        continue;
      }
      const btnText = (btn[2] || '')
        .replace(/<[^>]+>/g, '')
        .replace(/\{[^}]*\}/g, '')
        .trim();
      if (buttons.length >= 2 || auxButtonRe.test(btnText)) {
        pushIssue(
          formStartOffset + (btn.index ?? 0),
          'src-button-missing-type-in-form',
          '3.2.2 Em Entrada',
          'A',
          'usability',
          'warning',
          'Botão dentro de <form> sem atributo type explícito (assume submit)',
          'Adicione type="button" (ou type="reset") para evitar envios acidentais do formulário.',
          btn[0],
        );
      }
    }
  }

  for (const tag of findTagOpenings(sourceCode, /<a\b((?:[^>"']|"[^"]*"|'[^']*'|\{[^}]*\})*)>/gi)) {
    if (/\{\s*\.\.\./.test(tag.attrs)) {
      continue;
    }
    const hrefMatch = tag.attrs.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    const rawHref = (hrefMatch?.[1] ?? hrefMatch?.[2] ?? '').trim().toLowerCase();
    const isDeadHref =
      rawHref === '#' ||
      rawHref === 'javascript:void(0)' ||
      rawHref === 'javascript:void(0);' ||
      rawHref === 'javascript:;';
    const hasInteractiveHandler =
      /\b(?:role|onClick|onclick|@click|v-on:click|on:click|aria-controls|aria-expanded)\s*=/i.test(
        tag.attrs,
      );
    if (isDeadHref && !hasInteractiveHandler) {
      pushIssue(
        tag.index,
        'src-dead-hash-link',
        '2.4.4 Finalidade do Link (Em Contexto)',
        'A',
        'usability',
        'warning',
        `Link morto "${rawHref}" sem role nem handler de clique no código-fonte`,
        'Troque por <button type="button"> para ações locais ou forneça URL/âncora válida.',
        tag.raw,
      );
    }
  }

  const inputCount = (sourceCode.match(/<(?:input|select|textarea)\b/gi) || []).length;
  const isFullMarkupContext = /<\/form>|<\/html>/i.test(sourceCode) || inputCount >= 2;
  if (isFullMarkupContext) {
    const declaredIds = new Set<string>();
    for (const idMatch of sourceCode.matchAll(/\bid\s*=\s*(?:"([^"]+)"|'([^']+)')/g)) {
      const idVal = (idMatch[1] ?? idMatch[2] ?? '').trim();
      if (idVal) {
        declaredIds.add(idVal);
      }
    }
    for (const labelMatch of sourceCode.matchAll(
      /<label\b[^>]*\b(?:for|htmlFor)\s*=\s*(?:"([^"]+)"|'([^']+)')[^>]*>/g,
    )) {
      const forVal = (labelMatch[1] ?? labelMatch[2] ?? '').trim();
      if (forVal && !declaredIds.has(forVal)) {
        pushIssue(
          labelMatch.index ?? 0,
          'src-label-for-missing-target',
          '1.3.1 Informações e Relações',
          'A',
          'usability',
          'warning',
          `Rótulo <label> aponta para "${forVal}", mas nenhum id="${forVal}" foi encontrado no arquivo`,
          `Verifique se o campo correspondente possui id="${forVal}" neste arquivo/componente.`,
          labelMatch[0],
        );
      }
    }
  }

  // Regras v9.9: paridade estática com verificações DOM v9.6–v9.8
  const personalFieldRe =
    /(?:^|[^a-z0-9])(?:email|e-?mail|senha|password|telefone|celular|phone|tel|nome|name|cpf|cnpj|cep|endereco|address|postal|zip|login|usuario|user)(?:$|[^a-z0-9])/i;
  const identifierFieldRe =
    /(?:^|[^a-z0-9])(?:cpf|cnpj|cep|telefone|celular|phone|zip|postal|cartao|card|cvv|rg|protocolo|matricula|otp|token)(?:$|[^a-z0-9])/i;

  for (const tag of findTagOpenings(
    sourceCode,
    /<input\b((?:[^>"']|"[^"]*"|'[^']*'|\{[^}]*\})*)\/?>/gi,
  )) {
    const attrs = tag.attrs;
    const typeMatch = attrs.match(/\btype\s*=\s*(?:"([^"]+)"|'([^']+)')/i);
    const inputType = (typeMatch?.[1] ?? typeMatch?.[2] ?? 'text').toLowerCase();
    const idMatch = attrs.match(/\bid\s*=\s*(?:"([^"]+)"|'([^']+)')/i);
    const nameMatch = attrs.match(/\bname\s*=\s*(?:"([^"]+)"|'([^']+)')/i);
    const phMatch = attrs.match(/\bplaceholder\s*=\s*(?:"([^"]+)"|'([^']+)')/i);
    const meta = `${inputType} ${idMatch?.[1] ?? idMatch?.[2] ?? ''} ${nameMatch?.[1] ?? nameMatch?.[2] ?? ''} ${phMatch?.[1] ?? phMatch?.[2] ?? ''}`;

    const acMatch = attrs.match(/\bauto[Cc]omplete\s*=\s*(?:"([^"]+)"|'([^']+)')/);
    const acVal = (acMatch?.[1] ?? acMatch?.[2] ?? '').trim().toLowerCase();
    if (acVal === 'off' && personalFieldRe.test(meta)) {
      pushIssue(
        tag.index,
        'src-autocomplete-off',
        '1.3.5 Identificar o Propósito da Entrada',
        'AA',
        'usability',
        'warning',
        'Campo pessoal com autocomplete="off" bloqueia preenchimento automático',
        'Use tokens semânticos como autocomplete="email", "tel", "name" ou "current-password".',
        tag.raw,
      );
    }

    if (inputType === 'number' && identifierFieldRe.test(meta)) {
      pushIssue(
        tag.index,
        'src-number-input-identifier',
        '3.3.2 Rótulos ou Instruções',
        'A',
        'usability',
        'warning',
        'Uso de <input type="number"> para identificador/código (CPF, CEP, telefone, etc.)',
        'Troque para <input type="text" inputmode="numeric"> para preservar zeros à esquerda e evitar scroll acidental.',
        tag.raw,
      );
    }

    const minMatch = attrs.match(/\bmin\s*=\s*(?:"(-?\d+(?:\.\d+)?)"|'(-?\d+(?:\.\d+)?)')/i);
    const maxMatch = attrs.match(/\bmax\s*=\s*(?:"(-?\d+(?:\.\d+)?)"|'(-?\d+(?:\.\d+)?)')/i);
    const minLenMatch = attrs.match(/\bmin[Ll]ength\s*=\s*(?:"(\d+)"|'([^']+)'|\{\s*(\d+)\s*\})/);
    const maxLenMatch = attrs.match(/\bmax[Ll]ength\s*=\s*(?:"(\d+)"|'([^']+)'|\{\s*(\d+)\s*\})/);
    const patternMatch = attrs.match(/\bpattern\s*=\s*(?:"([^"]+)"|'([^']+)')/i);
    let invalidReason: string | null = null;
    if (minMatch && maxMatch) {
      const minVal = parseFloat(minMatch[1] ?? minMatch[2] ?? '');
      const maxVal = parseFloat(maxMatch[1] ?? maxMatch[2] ?? '');
      if (Number.isFinite(minVal) && Number.isFinite(maxVal) && minVal > maxVal) {
        invalidReason = `min (${minVal}) > max (${maxVal})`;
      }
    }
    if (!invalidReason && minLenMatch && maxLenMatch) {
      const minL = parseInt(minLenMatch[1] ?? minLenMatch[2] ?? minLenMatch[3] ?? '', 10);
      const maxL = parseInt(maxLenMatch[1] ?? maxLenMatch[2] ?? maxLenMatch[3] ?? '', 10);
      if (Number.isFinite(minL) && Number.isFinite(maxL) && minL > maxL) {
        invalidReason = `minLength (${minL}) > maxLength (${maxL})`;
      }
    }
    if (!invalidReason && patternMatch) {
      const pat = patternMatch[1] ?? patternMatch[2] ?? '';
      try {
        new RegExp(pat);
      } catch {
        invalidReason = `regex inválida em pattern="${pat}"`;
      }
    }
    if (invalidReason) {
      pushIssue(
        tag.index,
        'src-invalid-input-constraints',
        '3.3.2 Rótulos ou Instruções',
        'A',
        'usability',
        'warning',
        `Restrição de validação inválida no <input>: ${invalidReason}`,
        'Corrija os limites min/max, minLength/maxLength ou a expressão regular em pattern.',
        tag.raw,
      );
    }
  }

  for (const tag of findTagOpenings(sourceCode, /<a\b((?:[^>"']|"[^"]*"|'[^']*'|\{[^}]*\})*)>/gi)) {
    const hrefMatch = tag.attrs.match(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    if (!hrefMatch) {
      continue;
    }
    const rawHref = (hrefMatch[1] ?? hrefMatch[2] ?? '').trim();
    if (!rawHref || rawHref === '#') {
      continue;
    }
    const hasMalformedHref =
      /^https?:\/[^/]/i.test(rawHref) ||
      /^www\./i.test(rawHref) ||
      (/\s/.test(rawHref) && !/^(?:javascript|data):/i.test(rawHref)) ||
      (/^mailto:/i.test(rawHref) && !rawHref.includes('@')) ||
      (/^tel:/i.test(rawHref) && !/\d/.test(rawHref));
    if (hasMalformedHref) {
      pushIssue(
        tag.index,
        'src-malformed-href',
        '2.4.4 Finalidade do Link (Em Contexto)',
        'A',
        'usability',
        'warning',
        `URL possivelmente malformada no código-fonte: "${rawHref}"`,
        'Corrija o esquema (https://), remova espaços não codificados ou valide o endereço de mailto:/tel:.',
        tag.raw,
      );
    }

    const isBlank = /\btarget\s*=\s*(?:"_blank"|'_blank')/i.test(tag.attrs);
    const isExternal = /^https?:\/\//i.test(rawHref);
    if (isBlank && isExternal) {
      const relMatch = tag.attrs.match(/\brel\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
      const relVal = (relMatch?.[1] ?? relMatch?.[2] ?? '').toLowerCase();
      if (!/\bnoopener\b/.test(relVal)) {
        pushIssue(
          tag.index,
          'src-unsafe-target-blank',
          '2.4.4 Finalidade do Link (Em Contexto)',
          'A',
          'usability',
          'warning',
          'Link externo com target="_blank" sem rel="noopener noreferrer"',
          'Adicione rel="noopener noreferrer" ao link externo para evitar riscos de segurança (tabnabbing).',
          tag.raw,
        );
      }
    }
  }

  for (const tag of findTagOpenings(
    sourceCode,
    /<(?:iframe|video|embed|object|table)\b((?:[^>"']|"[^"]*"|'[^']*'|\{[^}]*\})*)\/?>/gi,
  )) {
    const hasMaxWidth = /\bmax-width\s*:/i.test(tag.attrs) || /\bmaxWidth\s*:/i.test(tag.attrs);
    if (hasMaxWidth) {
      continue;
    }
    const widthAttr = tag.attrs.match(
      /\bwidth\s*=\s*(?:"(\d+)(?:px)?"|'(\d+)(?:px)?'|\{\s*(\d+)\s*\})/i,
    );
    const styleWidth = tag.attrs.match(/\bwidth\s*:\s*(\d+)px\b/i);
    const px = parseInt(
      widthAttr?.[1] ?? widthAttr?.[2] ?? widthAttr?.[3] ?? styleWidth?.[1] ?? '0',
      10,
    );
    if (!Number.isNaN(px) && px > 420) {
      pushIssue(
        tag.index,
        'src-fixed-width-embed',
        '1.4.10 Refluxo',
        'AA',
        'usability',
        'warning',
        `Elemento incorporado/tabela com largura fixa (${px}px) sem max-width`,
        'Aplique style="max-width: 100%" ou envolva em container com overflow-x: auto.',
        tag.raw,
      );
    }
  }

  lintSecurityAndV11SourceRules(sourceCode, filePath, pushIssue);

  return issues;
}
