import { mkdir, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from 'esbuild';
import { buildIssueFixExample } from '../src/analyzers/remediation-guide';
import {
  formatRuleCatalogMarkdown,
  RULE_CATALOG,
  serializeRuleCatalogJson,
} from '../src/analyzers/rule-catalog';
import { buildInterfaceManualHtml } from '../src/docs/manual-html-builder';
import { buildPortalHtml } from './portal-template';

function encodeBookmarklet(bundleCode: string): string {
  // Escapa apenas caracteres reservados de URL/fragmento para manter o bookmarklet compacto
  const encodedBody = bundleCode
    .replace(/%/g, '%25')
    .replace(/#/g, '%23')
    .replace(/\?/g, '%3F')
    .replace(/\r/g, '%0D')
    .replace(/\n/g, '%0A');
  const bookmarkletHref = `javascript:${encodedBody}`;
  const parsedUrl = new URL(bookmarkletHref);
  if (decodeURIComponent(parsedUrl.href.slice('javascript:'.length)) !== bundleCode) {
    throw new Error('Bookmarklet encoding round-trip mismatch against generated bundle.');
  }
  return bookmarkletHref;
}

async function buildBundleText(
  entryPoint: string,
  extraOptions: Record<string, unknown>,
): Promise<string> {
  const result = await build({
    entryPoints: [entryPoint],
    bundle: true,
    minify: true,
    target: ['es2020'],
    write: false,
    ...extraOptions,
  });
  const text = result.outputFiles?.[0]?.text.trim();
  if (!text) {
    throw new Error(`esbuild failed to produce bundled output for ${entryPoint}.`);
  }
  return text;
}

async function main(): Promise<void> {
  const rootDir = process.cwd();
  const distDir = resolve(rootDir, 'dist');
  const esmDir = resolve(distDir, 'esm');
  const extensionLibDir = resolve(rootDir, 'extensions/chrome-devtools/lib');
  await mkdir(distDir, { recursive: true });
  await rm(esmDir, { recursive: true, force: true });
  await mkdir(esmDir, { recursive: true });
  await mkdir(extensionLibDir, { recursive: true });

  const uiOutput = await buildBundleText(resolve(rootDir, 'src/index.ts'), {
    format: 'iife',
    charset: 'ascii',
  });
  const liteOutput = await buildBundleText(resolve(rootDir, 'src/index-lite.ts'), {
    format: 'iife',
    charset: 'ascii',
  });
  const esmLibCode = await buildBundleText(resolve(rootDir, 'src/lib.ts'), {
    format: 'esm',
  });
  const globalLibCode = await buildBundleText(resolve(rootDir, 'src/lib.ts'), {
    format: 'iife',
    globalName: 'WcagAuditor',
    charset: 'ascii',
  });
  const coreDevtoolsCode = await buildBundleText(resolve(rootDir, 'src/entries/devtools-core.ts'), {
    format: 'iife',
    globalName: 'WcagAuditorCore',
    charset: 'ascii',
  });
  const exportersDevtoolsCode = await buildBundleText(
    resolve(rootDir, 'src/entries/devtools-exporters.ts'),
    {
      format: 'iife',
      globalName: 'WcagAuditorExporters',
      charset: 'ascii',
    },
  );

  // Build ESM com code-splitting para carregamento sob demanda (Core, Exporters, Linguagem Simples e Completo)
  await build({
    entryPoints: {
      core: resolve(rootDir, 'src/entries/devtools-core.ts'),
      exporters: resolve(rootDir, 'src/entries/devtools-exporters.ts'),
      'plain-language': resolve(rootDir, 'src/analyzers/plain-language-analyzer.ts'),
      full: resolve(rootDir, 'src/lib.ts'),
    },
    outdir: esmDir,
    bundle: true,
    minify: true,
    splitting: true,
    format: 'esm',
    target: ['es2020'],
  });

  const bookmarkletHref = encodeBookmarklet(uiOutput);
  const liteBookmarkletHref = encodeBookmarklet(liteOutput);
  const catalogMd = formatRuleCatalogMarkdown();
  const catalogJson = serializeRuleCatalogJson();
  const portalHtml = buildPortalHtml(
    uiOutput,
    bookmarkletHref,
    liteBookmarkletHref,
    liteOutput.length,
    RULE_CATALOG.map((r) => {
      const example = buildIssueFixExample({
        id: r.ruleId,
        ruleId: r.ruleId,
        wcagCriterion: r.wcagCriterion,
        wcagLevel: r.wcagLevel === 'AAA' ? 'AA' : r.wcagLevel,
        category: r.category,
        severity: r.severity,
        title: r.title,
        description: r.title,
        recommendation: r.recommendation,
        selector: '#exemplo',
        snippet: '',
      });
      return {
        ruleId: r.ruleId,
        wcagCriterion: r.wcagCriterion,
        wcagLevel: r.wcagLevel,
        category: r.category,
        severity: r.severity,
        title: r.title,
        recommendation: r.recommendation,
        howItAffects: r.howItAffects || '',
        emagRecommendation: r.emagRecommendation || '',
        before: example?.before || '',
        after: example?.after || '',
      };
    }),
  );

  await writeFile(resolve(distDir, 'a11y-auditor.bundle.js'), `${uiOutput}\n`, 'utf8');
  await writeFile(resolve(distDir, 'bookmarklet.txt'), `${bookmarkletHref}\n`, 'utf8');
  await writeFile(resolve(distDir, 'a11y-auditor.lite.js'), `${liteOutput}\n`, 'utf8');
  await writeFile(resolve(distDir, 'bookmarklet-lite.txt'), `${liteBookmarkletHref}\n`, 'utf8');
  await writeFile(resolve(distDir, 'a11y-auditor.lib.mjs'), `${esmLibCode}\n`, 'utf8');
  await writeFile(resolve(distDir, 'a11y-auditor.global.js'), `${globalLibCode}\n`, 'utf8');
  await writeFile(resolve(distDir, 'a11y-auditor.core.js'), `${coreDevtoolsCode}\n`, 'utf8');
  await writeFile(
    resolve(distDir, 'a11y-auditor.exporters.js'),
    `${exportersDevtoolsCode}\n`,
    'utf8',
  );
  await writeFile(resolve(distDir, 'rule-catalog.md'), catalogMd, 'utf8');
  await writeFile(resolve(distDir, 'rule-catalog.json'), `${catalogJson}\n`, 'utf8');
  await writeFile(resolve(distDir, 'index.html'), portalHtml, 'utf8');

  // Sincroniza bundles autocontidos (monolíticos + lazy core/exporters) para a extensão Chrome/Edge DevTools
  await writeFile(resolve(extensionLibDir, 'a11y-auditor.bundle.js'), `${uiOutput}\n`, 'utf8');
  await writeFile(resolve(extensionLibDir, 'a11y-auditor.lite.js'), `${liteOutput}\n`, 'utf8');
  await writeFile(resolve(extensionLibDir, 'a11y-auditor.global.js'), `${globalLibCode}\n`, 'utf8');
  await writeFile(
    resolve(extensionLibDir, 'a11y-auditor.core.js'),
    `${coreDevtoolsCode}\n`,
    'utf8',
  );
  await writeFile(
    resolve(extensionLibDir, 'a11y-auditor.exporters.js'),
    `${exportersDevtoolsCode}\n`,
    'utf8',
  );

  const docsDir = resolve(rootDir, 'docs');
  await mkdir(docsDir, { recursive: true });
  const manualHtml = buildInterfaceManualHtml();
  await writeFile(resolve(docsDir, 'manual-interface.html'), manualHtml, 'utf8');

  console.log(`Bundle UI Completo: ${uiOutput.length} bytes (dist/a11y-auditor.bundle.js)`);
  console.log(`Bookmarklet Completo: ${bookmarkletHref.length} bytes (dist/bookmarklet.txt)`);
  console.log(`Bundle UI Lite: ${liteOutput.length} bytes (dist/a11y-auditor.lite.js)`);
  console.log(`Bookmarklet Lite: ${liteBookmarkletHref.length} bytes (dist/bookmarklet-lite.txt)`);
  console.log(`Biblioteca ESM: ${esmLibCode.length} bytes (dist/a11y-auditor.lib.mjs)`);
  console.log(
    `Biblioteca Global IIFE: ${globalLibCode.length} bytes (dist/a11y-auditor.global.js)`,
  );
  console.log(
    `Lazy Core DevTools: ${coreDevtoolsCode.length} bytes + Exporters Sob Demanda: ${exportersDevtoolsCode.length} bytes (economia inicial vs monolítico: ${globalLibCode.length - coreDevtoolsCode.length} bytes)`,
  );
  console.log(`ESM Code-Split salvo em dist/esm/`);
  console.log(`Catálogo de Regras salvo em dist/rule-catalog.md e dist/rule-catalog.json`);
  console.log(`Portal HTML salvo em dist/index.html (${portalHtml.length} bytes)`);
  console.log(
    `Manual da Interface salvo em docs/manual-interface.html (${manualHtml.length} bytes)`,
  );
}

main().catch((err: unknown) => {
  console.error(err);
  process.exitCode = 1;
});
