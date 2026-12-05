import { beforeEach, describe, expect, it } from 'vitest';
import { applyTranslations, getLang, initLang, setLang, t } from './i18n';

beforeEach(() => {
  // `tests/setup.ts` clears storage between tests; `initLang()` resets the
  // module-level language to its clean default before each case.
  initLang();
});

describe('t', () => {
  it('returns the EN string for a known key', () => {
    setLang('en');
    expect(t('id.generate')).toBe('New number');
  });

  it('returns the TH string after setLang("th")', () => {
    setLang('th');
    expect(t('id.generate')).toBe('สุ่มใหม่');
  });

  it('translates the warning and copy-failure keys in both languages', () => {
    for (const lang of ['en', 'th'] as const) {
      setLang(lang);
      for (const key of ['warning.summary', 'warning.more', 'id.copyFailed']) {
        expect(t(key)).not.toBe(key);
      }
    }
    setLang('th');
    expect(t('warning.summary')).toBe('เลขสมมติเพื่อการศึกษา ห้ามใช้แอบอ้างหรือกรอกเอกสารจริง');
    expect(t('id.copyFailed')).toBe('คัดลอกไม่สำเร็จ เลือกหมายเลขแล้วคัดลอกเอง');
    setLang('en');
    expect(t('warning.summary')).toBe(
      'Sample number for learning. Never use it to impersonate anyone or on real forms.',
    );
    expect(t('id.copyFailed')).toBe('Copy failed. Select the number and copy it yourself.');
  });

  it('falls back to the key when not found in the table', () => {
    expect(t('does.not.exist')).toBe('does.not.exist');
  });
});

describe('setLang', () => {
  it('persists the selection to localStorage', () => {
    setLang('th');
    expect(localStorage.getItem('thai-id-lang')).toBe('th');
  });

  it('updates document.documentElement.lang', () => {
    setLang('th');
    expect(document.documentElement.lang).toBe('th');
    setLang('en');
    expect(document.documentElement.lang).toBe('en');
  });

  it('exposes the current value via getLang', () => {
    setLang('th');
    expect(getLang()).toBe('th');
  });
});

describe('initLang', () => {
  it('respects a value persisted in localStorage', () => {
    localStorage.setItem('thai-id-lang', 'th');
    expect(initLang()).toBe('th');
    expect(document.documentElement.lang).toBe('th');
  });

  it('respects a persisted English selection over the Thai default', () => {
    localStorage.setItem('thai-id-lang', 'en');
    expect(initLang()).toBe('en');
    expect(document.documentElement.lang).toBe('en');
  });

  it('defaults to Thai when no storage entry exists', () => {
    expect(initLang()).toBe('th');
    expect(document.documentElement.lang).toBe('th');
  });

  it('ignores invalid stored values and falls back to Thai', () => {
    localStorage.setItem('thai-id-lang', 'fr');
    expect(initLang()).toBe('th');
  });
});

describe('applyTranslations', () => {
  it('writes textContent for elements with data-i18n', () => {
    setLang('en');
    const node = document.createElement('span');
    node.dataset.i18n = 'id.copy';
    document.body.appendChild(node);
    applyTranslations();
    expect(node.textContent).toBe('Copy');
  });

  it('writes aria-label for elements with data-i18n-aria', () => {
    setLang('en');
    const node = document.createElement('button');
    node.dataset.i18nAria = 'theme.toggle.dark';
    document.body.appendChild(node);
    applyTranslations();
    expect(node.getAttribute('aria-label')).toBe('Switch to dark mode');
  });

  it('writes title for elements with data-i18n-title', () => {
    setLang('en');
    const node = document.createElement('a');
    node.dataset.i18nTitle = 'footer.source';
    document.body.appendChild(node);
    applyTranslations();
    expect(node.getAttribute('title')).toBe('Source on GitHub');
  });

  it('updates translations on language change', () => {
    const node = document.createElement('span');
    node.dataset.i18n = 'id.generate';
    document.body.appendChild(node);
    setLang('en');
    expect(node.textContent).toBe('New number');
    setLang('th');
    expect(node.textContent).toBe('สุ่มใหม่');
  });

  it('skips elements whose i18n attribute value is empty', () => {
    setLang('en');
    const span = document.createElement('span');
    span.setAttribute('data-i18n', '');
    const button = document.createElement('button');
    button.setAttribute('data-i18n-aria', '');
    const link = document.createElement('a');
    link.setAttribute('data-i18n-title', '');
    document.body.append(span, button, link);
    expect(() => applyTranslations()).not.toThrow();
    expect(span.textContent).toBe('');
    expect(button.hasAttribute('aria-label')).toBe(false);
    expect(link.hasAttribute('title')).toBe(false);
  });
});
