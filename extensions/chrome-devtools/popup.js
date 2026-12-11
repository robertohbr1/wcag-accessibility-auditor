async function injectBundle(file) {
  const msg = document.getElementById('msg');
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.id) {
      msg.textContent = 'Nenhuma aba ativa encontrada.';
      return;
    }
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: [file],
    });
    msg.textContent = 'Auditor alternado na página.';
  } catch (err) {
    msg.textContent = err instanceof Error ? err.message : String(err);
  }
}

document
  .getElementById('inject-full')
  .addEventListener('click', () => void injectBundle('lib/a11y-auditor.bundle.js'));
document
  .getElementById('inject-lite')
  .addEventListener('click', () => void injectBundle('lib/a11y-auditor.lite.js'));
