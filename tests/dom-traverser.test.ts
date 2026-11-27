import { beforeEach, describe, expect, it } from 'vitest';
import { runAccessibilityAudit } from '../src/analyzers/audit-runner';
import { collectAuditableElements } from '../src/dom/dom-traverser';
import { buildUniqueSelector } from '../src/dom/element-inspector';
import { AUDITOR_HOST_ID } from '../src/types/audit';

describe('dom-traverser', () => {
  beforeEach(() => {
    document.documentElement.setAttribute('lang', 'pt-BR');
    document.title = 'Portal Corporativo';
    document.body.innerHTML = '';
  });

  it('collects elements across open Shadow DOM and same-origin iframes while skipping auditor host and blocked frames', () => {
    const host = document.createElement('x-widget');
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = '<button id="shadow-btn" type="button"></button>';

    const auditorHost = document.createElement('div');
    auditorHost.id = AUDITOR_HOST_ID;
    const auditorShadow = auditorHost.attachShadow({ mode: 'open' });
    auditorShadow.innerHTML = '<button id="auditor-btn" type="button">Interno</button>';

    const sameOriginFrame = document.createElement('iframe');
    sameOriginFrame.title = 'Conteúdo interno';
    const blockedFrame = document.createElement('iframe');
    blockedFrame.title = 'Externo bloqueado';
    Object.defineProperty(blockedFrame, 'contentDocument', {
      get: () => {
        throw new Error('Blocked a frame with origin from accessing a cross-origin frame.');
      },
    });

    document.body.append(host, auditorHost, sameOriginFrame, blockedFrame);

    const frameDoc = sameOriginFrame.contentDocument;
    if (frameDoc) {
      frameDoc.body.innerHTML = '<img id="frame-img" src="logo.png">';
    }

    const elements = collectAuditableElements(document);
    const ids = elements.map((el) => el.id).filter(Boolean);

    expect(ids).toContain('shadow-btn');
    expect(ids).toContain('frame-img');
    expect(ids).not.toContain('auditor-btn');
  });

  it('builds >>> selectors for Shadow DOM and >> selectors for same-origin iframes', () => {
    const card = document.createElement('div');
    card.id = 'card-host';
    const shadow = card.attachShadow({ mode: 'open' });
    shadow.innerHTML = '<button id="inner-action" type="button">Ok</button>';

    const frame = document.createElement('iframe');
    frame.id = 'sub-frame';
    frame.title = 'Subsistema';
    document.body.append(card, frame);

    const shadowBtn = shadow.getElementById('inner-action')!;
    expect(buildUniqueSelector(shadowBtn)).toBe('#card-host >>> #inner-action');

    const frameDoc = frame.contentDocument;
    if (frameDoc) {
      frameDoc.body.innerHTML = '<p id="frame-text">Texto</p>';
      const frameText = frameDoc.getElementById('frame-text')!;
      expect(buildUniqueSelector(frameText)).toBe('#sub-frame >> #frame-text');
    }
  });

  it('audits contrast, missing alt, and unnamed buttons inside Shadow DOM and same-origin iframes', () => {
    const widget = document.createElement('div');
    widget.id = 'wc-box';
    const shadow = widget.attachShadow({ mode: 'open' });
    shadow.innerHTML = `
      <p id="shadow-low" style="color: #94a3b8; background-color: #ffffff; font-size: 14px;">Contraste fraco no Shadow</p>
      <button id="shadow-empty-btn" type="button"></button>
    `;

    const frame = document.createElement('iframe');
    frame.id = 'child-frame';
    frame.title = 'Formulário embarcado';
    document.body.innerHTML = '<main><h1>Início</h1></main>';
    document.body.querySelector('main')!.append(widget, frame);

    const frameDoc = frame.contentDocument;
    if (frameDoc) {
      frameDoc.body.innerHTML = '<img id="frame-no-alt" src="banner.png">';
    }

    const report = runAccessibilityAudit(document, window);

    expect(
      report.issues.some(
        (i) => i.ruleId === 'color-contrast-minimum' && i.selector === '#wc-box >>> #shadow-low',
      ),
    ).toBe(true);
    expect(
      report.issues.some(
        (i) => i.ruleId === 'button-name-missing' && i.selector === '#wc-box >>> #shadow-empty-btn',
      ),
    ).toBe(true);
    expect(
      report.issues.some(
        (i) => i.ruleId === 'img-alt-missing' && i.selector === '#child-frame >> #frame-no-alt',
      ),
    ).toBe(true);
  });

  it('supports scopeRoot, excludedSelectors, and Shadow DOM <slot> assignedElements without duplication', () => {
    document.body.innerHTML = `
      <section id="outside-sec"><img id="outside-img" src="out.png"></section>
      <section id="target-sec">
        <div class="skip-third-party"><img id="excluded-img" src="3p.png"></div>
        <x-slot-card id="slot-host">
          <button id="slotted-btn" slot="actions" type="button">Ação do slot</button>
        </x-slot-card>
      </section>
    `;

    const slotHost = document.getElementById('slot-host')!;
    const shadow = slotHost.attachShadow({ mode: 'open' });
    shadow.innerHTML = '<div class="wrap"><slot name="actions"></slot></div>';

    const scopedElements = collectAuditableElements(document, {
      scopeRoot: document.getElementById('target-sec')!,
      excludedSelectors: ['.skip-third-party'],
    });
    const ids = scopedElements.map((el) => el.id).filter(Boolean);

    expect(ids).toContain('target-sec');
    expect(ids).toContain('slotted-btn');
    expect(ids.filter((id) => id === 'slotted-btn')).toHaveLength(1);
    expect(ids).not.toContain('outside-img');
    expect(ids).not.toContain('excluded-img');
  });
});
