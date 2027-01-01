import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildInterfaceManualHtml } from '../src/docs/manual-html-builder';

async function tryExportPdf(htmlPath: string, pdfPath: string): Promise<void> {
  try {
    const pwModuleName = 'playwright';
    const pw = (await import(pwModuleName)) as {
      chromium?: {
        launch: () => Promise<{
          newPage: () => Promise<{
            goto: (url: string, opts: { waitUntil: 'load' }) => Promise<void>;
            pdf: (opts: {
              path: string;
              format: string;
              printBackground: boolean;
              margin: { top: string; right: string; bottom: string; left: string };
            }) => Promise<void>;
          }>;
          close: () => Promise<void>;
        }>;
      };
    };
    if (!pw.chromium) {
      throw new Error('Pacote playwright encontrado sem exportação chromium.');
    }
    const browser = await pw.chromium.launch();
    try {
      const page = await browser.newPage();
      await page.goto(pathToFileURL(htmlPath).href, { waitUntil: 'load' });
      await page.pdf({
        path: pdfPath,
        format: 'A4',
        printBackground: true,
        margin: { top: '12mm', right: '10mm', bottom: '12mm', left: '10mm' },
      });
      console.log(`Manual em PDF salvo em docs/manual-interface.pdf`);
    } finally {
      await browser.close();
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    console.warn(
      `PDF opcional não gerado (Playwright/Chromium indisponível: ${msg}).\n` +
        `Para gerar o PDF via CLI: instale playwright e execute "npx playwright install chromium && npm run docs:manual:pdf",\n` +
        `ou abra docs/manual-interface.html no navegador e clique em "Imprimir / Salvar como PDF".`,
    );
  }
}

async function main(): Promise<void> {
  const docsDir = resolve(process.cwd(), 'docs');
  await mkdir(docsDir, { recursive: true });
  const html = buildInterfaceManualHtml();
  const outPath = resolve(docsDir, 'manual-interface.html');
  await writeFile(outPath, html, 'utf8');
  console.log(`Manual da Interface salvo em docs/manual-interface.html (${html.length} bytes)`);

  if (process.argv.includes('--pdf')) {
    await tryExportPdf(outPath, resolve(docsDir, 'manual-interface.pdf'));
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
