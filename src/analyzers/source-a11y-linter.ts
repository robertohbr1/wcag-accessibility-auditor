import {
  SourceAutoFixEntry,
  SourceAutoFixResult,
  SourceLintIssue,
  SourceLintReport,
} from '../types/audit';
import { resolveWcagReferenceUrl } from './remediation-guide';

function buildLineStarts(source: string): number[] {
  const starts = [0];
  for (let i = 0; i < source.length; i += 1) {
    if (source.charCodeAt(i) === 10) {
      starts.push(i + 1);
    }
  }
  return starts;
}

function resolveLineAndColumn(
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

function makeSnippet(raw: string): string {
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
        snippet: makeSnippet(match[0]),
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
    category: 'keyboard' | 'screen-reader',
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
      snippet: makeSnippet(snippetRaw),
    });
  };

  if (lowerPath.endsWith('.css')) {
    return lintCssBlocks(sourceCode, 0, lineStarts, filePath, counter);
  }

  for (const styleMatch of sourceCode.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) {
    const fullMatch = styleMatch[0];
    const body = styleMatch[1] || '';
    const bodyOffset = (styleMatch.index ?? 0) + fullMatch.indexOf(body);
    issues.push(...lintCssBlocks(body, bodyOffset, lineStarts, filePath, counter));
  }

  // 1. <img> sem alt (ignora spread {...props} em JSX)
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

  // 2. Elementos não interativos (<div|span|li|p>) com evento de clique sem teclado/role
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

  // 3. <a> sem href válido (ou href="#" / javascript:)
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

  // 4. tabindex positivo (> 0)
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

  // 5. autoFocus / autofocus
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

  // 6. <iframe> sem title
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

  // 7. <button> só com ícone (<svg>, <i>, <Icon...>) sem texto ou aria-label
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

  // 8. <input> sem id / aria-label / aria-labelledby / title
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

  // 9. <video> sem <track>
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

  return issues;
}

/**
 * Executa o linter estático de acessibilidade em múltiplos arquivos e consolida o relatório.
 */
export function lintMultipleSources(
  files: Array<{ path: string; content: string }>,
  ignoredRuleIds: string[] = [],
): SourceLintReport {
  const ignored = new Set(ignoredRuleIds.map((r) => r.trim()).filter(Boolean));
  const issues: SourceLintIssue[] = [];

  for (const file of files) {
    const fileIssues = lintMarkupSource(file.content, file.path).filter(
      (issue) => !ignored.has(issue.ruleId),
    );
    issues.push(...fileIssues);
  }

  const errorCount = issues.filter((i) => i.severity === 'error').length;
  const warningCount = issues.length - errorCount;

  return {
    filesScanned: files.length,
    totalIssues: issues.length,
    errorCount,
    warningCount,
    issues,
    passed: errorCount === 0,
  };
}

/**
 * Serializa os achados do linter estático em formato SARIF 2.1.0 com linha e coluna exatas
 * para anotações inline em Pull Requests e GitHub Code Scanning.
 */
export function serializeSourceLintToSarif(report: SourceLintReport): string {
  const rulesMap = new Map<string, SourceLintIssue>();
  for (const issue of report.issues) {
    if (!rulesMap.has(issue.ruleId)) {
      rulesMap.set(issue.ruleId, issue);
    }
  }

  const sarif = {
    $schema:
      'https://raw.githubusercontent.com/oasis-tcs/sarif-spec/master/Schemata/sarif-schema-2.1.0.json',
    version: '2.1.0',
    runs: [
      {
        tool: {
          driver: {
            name: 'WCAG Accessibility Source Linter',
            version: '4.0.0',
            rules: Array.from(rulesMap.values()).map((sample) => ({
              id: sample.ruleId,
              name: sample.title,
              shortDescription: { text: sample.title },
              fullDescription: { text: sample.recommendation },
              helpUri: resolveWcagReferenceUrl(sample.wcagCriterion),
              properties: {
                wcagCriterion: sample.wcagCriterion,
                wcagLevel: sample.wcagLevel,
                category: sample.category,
              },
            })),
          },
        },
        results: report.issues.map((issue) => ({
          ruleId: issue.ruleId,
          level: issue.severity === 'error' ? 'error' : 'warning',
          message: { text: `${issue.title}. ${issue.recommendation}` },
          locations: [
            {
              physicalLocation: {
                artifactLocation: { uri: issue.filePath.replace(/\\/g, '/') },
                region: {
                  startLine: issue.line,
                  startColumn: issue.column,
                  snippet: { text: issue.snippet },
                },
              },
            },
          ],
        })),
      },
    ],
  };

  return JSON.stringify(sarif, null, 2);
}

function fixCssOutlineInText(
  cssText: string,
  baseOffset: number,
  lineStarts: number[],
  filePath: string,
  appliedFixes: SourceAutoFixEntry[],
): string {
  return cssText.replace(
    /([^{}]+)\{([^{}]*)\}/g,
    (full, selector: string, body: string, offset: number) => {
      if (!selector.includes(':focus')) {
        return full;
      }
      const hasTransparentFallback =
        /\boutline-color\s*:\s*transparent\b/i.test(body) ||
        /\boutline\s*:\s*[^;]*transparent/i.test(body);
      if (hasTransparentFallback) {
        return full;
      }

      const outlineDeclRe = /\boutline\s*:\s*(?:none|0)(?:\s*!important)?\s*;?/i;
      const outlineStyleDeclRe = /\boutline-style\s*:\s*none(?:\s*!important)?\s*;?/i;
      let updatedBody = body;
      let matchedBefore = '';

      if (outlineDeclRe.test(body)) {
        updatedBody = body.replace(outlineDeclRe, (m) => {
          matchedBefore = m.trim();
          return 'outline: 2px solid transparent; outline-offset: 2px;';
        });
      } else if (outlineStyleDeclRe.test(body)) {
        updatedBody = body.replace(outlineStyleDeclRe, (m) => {
          matchedBefore = m.trim();
          return 'outline: 2px solid transparent; outline-offset: 2px;';
        });
      }

      if (updatedBody === body) {
        return full;
      }

      const pos = resolveLineAndColumn(lineStarts, baseOffset + offset);
      appliedFixes.push({
        ruleId: 'src-css-outline-none-no-fallback',
        filePath,
        line: pos.line,
        description: 'Substituído outline: none por fallback compatível com Forced Colors.',
        before: matchedBefore,
        after: 'outline: 2px solid transparent; outline-offset: 2px;',
      });
      return `${selector}{${updatedBody}}`;
    },
  );
}

/**
 * Aplica correções estáticas determinísticas e seguras em arquivos `.jsx`, `.tsx`, `.vue`, `.svelte`, `.html` e `.css`.
 */
export function autoFixMarkupSource(sourceCode: string, filePath: string): SourceAutoFixResult {
  const lineStarts = buildLineStarts(sourceCode);
  const appliedFixes: SourceAutoFixEntry[] = [];
  const lowerPath = filePath.toLowerCase();
  let fixedCode = sourceCode;

  if (lowerPath.endsWith('.css')) {
    fixedCode = fixCssOutlineInText(fixedCode, 0, lineStarts, filePath, appliedFixes);
  } else {
    fixedCode = fixedCode.replace(
      /(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi,
      (_full, openTag: string, body: string, closeTag: string, offset: number) => {
        const updatedBody = fixCssOutlineInText(
          body,
          offset + openTag.length,
          lineStarts,
          filePath,
          appliedFixes,
        );
        return `${openTag}${updatedBody}${closeTag}`;
      },
    );

    fixedCode = fixedCode.replace(
      /\b(tab[Ii]ndex)\s*=\s*(?:"(\d+)"|'(\d+)'|\{\s*(\d+)\s*\})/g,
      (full, attrName: string, dqVal?: string, sqVal?: string, jsxVal?: string, offset = 0) => {
        const val = parseInt(dqVal ?? sqVal ?? jsxVal ?? '0', 10);
        if (Number.isNaN(val) || val <= 0) {
          return full;
        }
        const replacement =
          jsxVal !== undefined
            ? `${attrName}={0}`
            : sqVal !== undefined
              ? `${attrName}='0'`
              : `${attrName}="0"`;
        const pos = resolveLineAndColumn(lineStarts, offset);
        appliedFixes.push({
          ruleId: 'src-positive-tabindex',
          filePath,
          line: pos.line,
          description: `Normalizado ${full} para ${replacement}.`,
          before: full,
          after: replacement,
        });
        return replacement;
      },
    );

    fixedCode = fixedCode.replace(
      /<([a-zA-Z0-9_-]+)\b([^>]*\b(?:autoFocus|autofocus)\b[^>]*)>/g,
      (full, tagName: string, attrs: string, offset: number) => {
        const cleanedAttrs = attrs.replace(
          /\s*\b(?:autoFocus|autofocus)(?:\s*=\s*(?:"[^"]*"|'[^']*'|\{[^}]*\}))?/g,
          '',
        );
        const replacement = `<${tagName}${cleanedAttrs}>`;
        if (replacement !== full) {
          const pos = resolveLineAndColumn(lineStarts, offset);
          appliedFixes.push({
            ruleId: 'src-autofocus-used',
            filePath,
            line: pos.line,
            description: 'Removido atributo autoFocus para preservar a ordem natural de leitura.',
            before: makeSnippet(full),
            after: makeSnippet(replacement),
          });
        }
        return replacement;
      },
    );

    fixedCode = fixedCode.replace(
      /<img\b((?:[^>"']|"[^"]*"|'[^']*'|\{[^}]*\})*)(\/?)>/gi,
      (full, attrs: string, selfClose: string, offset: number) => {
        if (/\balt\s*=/i.test(attrs) || /\{\s*\.\.\./.test(attrs)) {
          return full;
        }
        const isExplicitlyDecorative =
          /\baria-hidden\s*=\s*(?:"true"|'true'|\{\s*true\s*\})/i.test(attrs) ||
          /\brole\s*=\s*(?:"(?:presentation|none)"|'(?:presentation|none)')/i.test(attrs);
        if (!isExplicitlyDecorative) {
          return full;
        }
        const replacement = `<img${attrs.trimEnd()} alt=""${selfClose ? ' /' : ''}>`;
        const pos = resolveLineAndColumn(lineStarts, offset);
        appliedFixes.push({
          ruleId: 'src-img-missing-alt',
          filePath,
          line: pos.line,
          description:
            'Adicionado alt="" em <img> marcada como decorativa (aria-hidden/role=presentation).',
          before: makeSnippet(full),
          after: makeSnippet(replacement),
        });
        return replacement;
      },
    );
  }

  const remainingIssues = lintMarkupSource(fixedCode, filePath);
  return {
    fixedCode,
    appliedFixes,
    remainingIssues,
    changed: fixedCode !== sourceCode,
  };
}
