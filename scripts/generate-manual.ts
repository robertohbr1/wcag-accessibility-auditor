import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { buildInterfaceManualHtml } from '../src/docs/manual-html-builder';

async function main(): Promise<void> {
  const docsDir = resolve(process.cwd(), 'docs');
  await mkdir(docsDir, { recursive: true });
  const html = buildInterfaceManualHtml();
  const outPath = resolve(docsDir, 'manual-interface.html');
  await writeFile(outPath, html, 'utf8');
  console.log(`Manual da Interface salvo em docs/manual-interface.html (${html.length} bytes)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
