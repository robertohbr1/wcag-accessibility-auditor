import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { build } from 'esbuild';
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

async function main(): Promise<void> {
  const rootDir = process.cwd();
  const distDir = resolve(rootDir, 'dist');
  await mkdir(distDir, { recursive: true });

  const uiBuild = await build({
    entryPoints: [resolve(rootDir, 'src/index.ts')],
    bundle: true,
    minify: true,
    format: 'iife',
    target: ['es2020'],
    charset: 'ascii',
    write: false,
  });

  const uiOutput = uiBuild.outputFiles?.[0]?.text.trim();
  if (!uiOutput) {
    throw new Error('esbuild failed to produce bundled output for src/index.ts.');
  }

  const bookmarkletHref = encodeBookmarklet(uiOutput);
  const portalHtml = buildPortalHtml(uiOutput, bookmarkletHref);

  await writeFile(resolve(distDir, 'a11y-auditor.bundle.js'), `${uiOutput}\n`, 'utf8');
  await writeFile(resolve(distDir, 'bookmarklet.txt'), `${bookmarkletHref}\n`, 'utf8');
  await writeFile(resolve(distDir, 'index.html'), portalHtml, 'utf8');

  const esmLibBuild = await build({
    entryPoints: [resolve(rootDir, 'src/lib.ts')],
    bundle: true,
    minify: true,
    format: 'esm',
    target: ['es2020'],
    write: false,
  });
  const esmLibCode = esmLibBuild.outputFiles?.[0]?.text;
  if (!esmLibCode) {
    throw new Error('esbuild failed to produce ESM library output for src/lib.ts.');
  }
  await writeFile(resolve(distDir, 'a11y-auditor.lib.mjs'), esmLibCode, 'utf8');

  const globalLibBuild = await build({
    entryPoints: [resolve(rootDir, 'src/lib.ts')],
    bundle: true,
    minify: true,
    format: 'iife',
    globalName: 'WcagAuditor',
    target: ['es2020'],
    charset: 'ascii',
    write: false,
  });
  const globalLibCode = globalLibBuild.outputFiles?.[0]?.text;
  if (!globalLibCode) {
    throw new Error('esbuild failed to produce global IIFE library output for src/lib.ts.');
  }
  await writeFile(resolve(distDir, 'a11y-auditor.global.js'), globalLibCode, 'utf8');

  console.log(`Bundle UI gerado: ${uiOutput.length} bytes (dist/a11y-auditor.bundle.js)`);
  console.log(`Bookmarklet gerado: ${bookmarkletHref.length} bytes (dist/bookmarklet.txt)`);
  console.log(`Biblioteca ESM gerada: ${esmLibCode.length} bytes (dist/a11y-auditor.lib.mjs)`);
  console.log(
    `Biblioteca Global IIFE gerada: ${globalLibCode.length} bytes (dist/a11y-auditor.global.js)`,
  );
  console.log(`Portal HTML salvo em dist/index.html (${portalHtml.length} bytes)`);
}

main().catch((err: unknown) => {
  console.error(err);
  process.exitCode = 1;
});
