import { AuditIssue, IssueFixExample } from '../types/audit';

function snippetOr(issue: AuditIssue, fallback: string): string {
  return issue.snippet && issue.snippet.trim() ? issue.snippet.trim() : fallback;
}

/**
 * Exemplos práticos Antes/Depois para todas as 6 regras adicionadas na v8.0.
 */
export const FIX_EXAMPLE_BUILDERS_V8: Record<string, (issue: AuditIssue) => IssueFixExample> = {
  'carousel-autoplay-missing-controls': (issue) => ({
    before: snippetOr(issue, '<div class="carousel" data-autoplay="true"><button>›</button></div>'),
    after:
      '<section class="carousel" aria-roledescription="carrossel" aria-label="Destaques">\n  <button type="button" aria-label="Pausar carrossel">Pausar</button>\n  <button type="button" aria-label="Slide anterior">‹</button>\n  <button type="button" aria-label="Próximo slide">›</button>\n</section>',
  }),
  'cookie-consent-banner-inaccessible': (issue) => ({
    before: snippetOr(
      issue,
      '<div class="cookie-banner">Usamos cookies. <span onclick="aceitar()">Aceitar</span></div>',
    ),
    after:
      '<aside role="dialog" aria-label="Preferências de cookies" class="cookie-banner">\n  <p>Usamos cookies essenciais.</p>\n  <button type="button">Aceitar todos</button>\n  <button type="button">Recusar opcionais</button>\n</aside>',
  }),
  'file-upload-dropzone-inaccessible': (issue) => ({
    before: snippetOr(
      issue,
      '<div class="dropzone"><input type="file" style="display:none">Arraste seu PDF aqui</div>',
    ),
    after:
      '<div class="dropzone">\n  <input id="anexo" type="file" class="sr-only">\n  <button type="button" onclick="document.getElementById(\'anexo\').click()">Selecionar arquivo</button>\n  <span>ou arraste aqui</span>\n</div>',
  }),
  'rich-text-editor-missing-semantics': (issue) => ({
    before: snippetOr(issue, '<div class="editor" contenteditable="true"><p></p></div>'),
    after:
      '<div class="editor" contenteditable="true" role="textbox" aria-multiline="true" aria-label="Descrição do parecer"><p></p></div>',
  }),
  'loading-indicator-not-announced': (issue) => ({
    before: snippetOr(issue, '<div class="spinner"></div>'),
    after:
      '<div role="status" aria-live="polite" aria-busy="true">\n  <span class="spinner" aria-hidden="true"></span>\n  <span class="sr-only">Carregando resultados...</span>\n</div>',
  }),
  'portal-search-missing-landmark': (issue) => ({
    before: snippetOr(
      issue,
      '<form action="/busca"><input type="search" placeholder="Buscar no portal"></form>',
    ),
    after:
      '<form role="search" aria-label="Buscar no portal" action="/busca"><input type="search" aria-label="Termo de busca" placeholder="Buscar no portal"></form>',
  }),
};
