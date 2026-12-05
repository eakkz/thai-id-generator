import { beforeEach, describe, expect, it, vi } from 'vitest';

const registerServiceWorker = vi.fn().mockResolvedValue(undefined);
vi.mock('./sw-register', () => ({
  registerServiceWorker: (...args: unknown[]) => registerServiceWorker(...args),
}));

const { bootstrap } = await import('./main');

const FIXTURE_HTML = `
  <div id="id-display">
  </div>
  <button id="btn-generate" type="button"><span data-i18n="id.generate">Generate</span></button>
  <button id="btn-copy" type="button"><span id="btn-copy-label" data-i18n="id.copy">Copy</span></button>
  <p id="copy-status" role="status" class="sr-only"></p>
  <button id="theme-toggle" type="button" data-i18n-aria="theme.toggle.dark"></button>
  <button id="lang-en" type="button" aria-pressed="true">EN</button>
  <button id="lang-th" type="button" aria-pressed="false">TH</button>
  <details id="algo-details">
    <summary><span data-i18n="algo.heading">How it works</span></summary>
    <div id="algo-body"></div>
  </details>
  <details id="digits-details">
    <summary><span data-i18n="digits.heading">What each digit represents</span></summary>
    <div id="digits-body"></div>
  </details>
`;

function mountFixture(): void {
  const wrap = document.createElement('div');
  wrap.dataset.fixture = 'true';
  for (const node of new DOMParser().parseFromString(FIXTURE_HTML, 'text/html').body.childNodes) {
    wrap.appendChild(document.importNode(node, true));
  }
  document.body.appendChild(wrap);
}

beforeEach(() => {
  mountFixture();
});

describe('bootstrap', () => {
  it('wires Generate to populate the display with a formatted ID', () => {
    bootstrap({ registerSW: false });
    const generate = document.getElementById('btn-generate')!;
    const display = document.getElementById('id-display')!;
    generate.click();
    expect(display.textContent).toMatch(/^[1-8]-\d{4}-\d{5}-\d{2}-\d$/);
  });

  it('shows a formatted ID right after bootstrap', () => {
    bootstrap({ registerSW: false });
    expect(document.getElementById('id-display')!.textContent).toMatch(/^[1-8]-\d{4}-\d{5}-\d{2}-\d$/);
    expect(document.getElementById('digits-body')!.childElementCount).toBeGreaterThan(0);
    expect(document.getElementById('algo-body')!.childElementCount).toBeGreaterThan(0);
  });

  it('wraps each new number in a fresh span so the fade replays', () => {
    bootstrap({ registerSW: false });
    const display = document.getElementById('id-display')!;
    const before = display.querySelector('span');
    document.getElementById('btn-generate')!.click();
    const after = display.querySelector('span');
    expect(after).not.toBeNull();
    expect(after).not.toBe(before);
    expect(display.children).toHaveLength(1);
  });

  it('copies exactly 13 digits with no separators', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    bootstrap({ registerSW: false });
    document.getElementById('btn-generate')!.click();
    const display = document.getElementById('id-display')!.textContent ?? '';
    document.getElementById('btn-copy')!.click();
    await Promise.resolve();
    await Promise.resolve();
    expect(writeText).toHaveBeenCalledTimes(1);
    const copied = writeText.mock.calls[0]![0] as string;
    expect(copied).toMatch(/^\d{13}$/);
    expect(copied).toBe(display.replace(/-/g, ''));
  });

  it('toggles the dark class on the documentElement when theme-toggle is clicked', () => {
    bootstrap({ registerSW: false });
    const toggle = document.getElementById('theme-toggle')!;
    const startsDark = document.documentElement.classList.contains('dark');
    toggle.click();
    expect(document.documentElement.classList.contains('dark')).toBe(!startsDark);
    toggle.click();
    expect(document.documentElement.classList.contains('dark')).toBe(startsDark);
  });

  it('updates aria-pressed when switching languages', () => {
    bootstrap({ registerSW: false });
    const langEn = document.getElementById('lang-en')!;
    const langTh = document.getElementById('lang-th')!;
    langTh.click();
    expect(langTh.getAttribute('aria-pressed')).toBe('true');
    expect(langEn.getAttribute('aria-pressed')).toBe('false');
    langEn.click();
    expect(langEn.getAttribute('aria-pressed')).toBe('true');
    expect(langTh.getAttribute('aria-pressed')).toBe('false');
  });

  it('renders the digit breakdown when Generate is clicked', () => {
    bootstrap({ registerSW: false });
    document.getElementById('btn-generate')!.click();
    const segments = document.querySelectorAll('#digits-body [data-testid="digits-segments"] > div');
    expect(segments.length).toBeGreaterThan(0);
  });

  it('re-renders the algorithm view in the new language after a language switch', () => {
    bootstrap({ registerSW: false });
    document.getElementById('btn-generate')!.click();
    document.getElementById('lang-th')!.click();
    const algoHeaders = Array.from(document.querySelectorAll('#algo-body thead th'));
    expect(algoHeaders.map((h) => h.textContent?.trim())).toEqual(['ตำแหน่ง', 'หลัก', 'น้ำหนัก', 'ผลคูณ']);
  });

  it('reverts the Copy button label after the timeout elapses', async () => {
    vi.useFakeTimers();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    bootstrap({ registerSW: false });
    // The app defaults to Thai; pin English so the label assertions below are
    // language-independent.
    document.getElementById('lang-en')!.click();
    document.getElementById('btn-generate')!.click();
    document.getElementById('btn-copy')!.click();
    await vi.waitFor(() => expect(writeText).toHaveBeenCalled());
    const label = document.getElementById('btn-copy-label')!;
    expect(label.textContent).toBe('Copied');
    vi.advanceTimersByTime(1600);
    expect(label.textContent).toBe('Copy');
  });

  it('registers the service worker by default and skips it when opted out', () => {
    registerServiceWorker.mockClear();
    bootstrap();
    expect(registerServiceWorker).toHaveBeenCalledTimes(1);

    document.body.replaceChildren();
    mountFixture();
    registerServiceWorker.mockClear();
    bootstrap({ registerSW: false });
    expect(registerServiceWorker).not.toHaveBeenCalled();
  });

  it('mounts the update banner when the service worker reports a new version', () => {
    registerServiceWorker.mockImplementationOnce((onUpdate: (apply: () => Promise<void>) => void) => {
      onUpdate(async () => {});
      return Promise.resolve();
    });
    bootstrap();
    expect(document.getElementById('pwa-update-banner')).not.toBeNull();
  });

  it('withholds the Copied label when the clipboard API rejects', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('blocked'));
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });
    bootstrap({ registerSW: false });
    // The app defaults to Thai; pin English so the unchanged-label assertion
    // is language-independent.
    document.getElementById('lang-en')!.click();
    document.getElementById('btn-generate')!.click();
    document.getElementById('btn-copy')!.click();
    await vi.waitFor(() => expect(writeText).toHaveBeenCalled());
    // A failed copy must not report success.
    expect(document.getElementById('btn-copy-label')!.textContent).toBe('Copy');
  });

  it('announces a successful copy through the status region', async () => {
    vi.useFakeTimers();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    bootstrap({ registerSW: false });
    document.getElementById('lang-en')!.click();
    document.getElementById('btn-generate')!.click();
    const copy = document.getElementById('btn-copy')!;
    copy.click();
    await vi.waitFor(() => expect(writeText).toHaveBeenCalled());
    const status = document.getElementById('copy-status')!;
    await vi.waitFor(() => expect(status.textContent).toBe('Copied'));
    expect(copy.dataset.copied).toBe('true');
    vi.advanceTimersByTime(1600);
    expect(copy.dataset.copied).toBeUndefined();
    expect(status.textContent).toBe('');
  });

  it('shows a visible failure message and selects the number when the clipboard rejects', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('blocked'));
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    bootstrap({ registerSW: false });
    document.getElementById('lang-en')!.click();
    document.getElementById('btn-generate')!.click();
    document.getElementById('btn-copy')!.click();
    const status = document.getElementById('copy-status')!;
    await vi.waitFor(() =>
      expect(status.textContent).toBe('Copy failed. Select the number and copy it yourself.'),
    );
    expect(status.classList.contains('sr-only')).toBe(false);
    expect(document.getSelection()?.toString().replace(/-/g, '')).toMatch(/^\d{13}$/);
  });

  it('clears the copy status on language switch and on generate', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('blocked'));
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    bootstrap({ registerSW: false });
    document.getElementById('btn-generate')!.click();
    const status = document.getElementById('copy-status')!;
    const fail = async (): Promise<void> => {
      document.getElementById('btn-copy')!.click();
      await vi.waitFor(() => expect(status.textContent).not.toBe(''));
    };
    await fail();
    document.getElementById('lang-th')!.click();
    expect(status.textContent).toBe('');
    expect(status.classList.contains('sr-only')).toBe(true);
    await fail();
    document.getElementById('btn-generate')!.click();
    expect(status.textContent).toBe('');
    expect(status.classList.contains('sr-only')).toBe(true);
  });

  it('resets the Copied state when Generate replaces the number', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    bootstrap({ registerSW: false });
    document.getElementById('lang-en')!.click();
    document.getElementById('btn-generate')!.click();
    const copy = document.getElementById('btn-copy')!;
    copy.click();
    await vi.waitFor(() => expect(copy.dataset.copied).toBe('true'));
    document.getElementById('btn-generate')!.click();
    expect(document.getElementById('btn-copy-label')!.textContent).toBe('Copy');
    expect(copy.dataset.copied).toBeUndefined();
  });

  it('resets the Copied state on language switch', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    bootstrap({ registerSW: false });
    document.getElementById('lang-en')!.click();
    document.getElementById('btn-generate')!.click();
    const copy = document.getElementById('btn-copy')!;
    copy.click();
    await vi.waitFor(() => expect(copy.dataset.copied).toBe('true'));
    document.getElementById('lang-th')!.click();
    expect(document.getElementById('btn-copy-label')!.textContent).toBe('คัดลอก');
    expect(copy.dataset.copied).toBeUndefined();
  });

  it('keeps the failure message when a rejected copy follows a successful one', async () => {
    vi.useFakeTimers();
    const writeText = vi
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('blocked'));
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    bootstrap({ registerSW: false });
    document.getElementById('lang-en')!.click();
    document.getElementById('btn-generate')!.click();
    const copy = document.getElementById('btn-copy')!;
    const status = document.getElementById('copy-status')!;
    copy.click();
    await vi.waitFor(() => expect(copy.dataset.copied).toBe('true'));
    copy.click();
    await vi.waitFor(() => expect(status.classList.contains('sr-only')).toBe(false));
    expect(document.getElementById('btn-copy-label')!.textContent).toBe('Copy');
    expect(copy.dataset.copied).toBeUndefined();
    vi.advanceTimersByTime(1600);
    expect(status.textContent).toBe('Copy failed. Select the number and copy it yourself.');
  });

  it('shows the failure message when the Clipboard API is missing', async () => {
    const original = navigator.clipboard;
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: undefined });
    try {
      bootstrap({ registerSW: false });
      document.getElementById('lang-en')!.click();
      document.getElementById('btn-copy')!.click();
      const status = document.getElementById('copy-status')!;
      await vi.waitFor(() => expect(status.classList.contains('sr-only')).toBe(false));
      expect(status.textContent).toBe('Copy failed. Select the number and copy it yourself.');
    } finally {
      Object.defineProperty(navigator, 'clipboard', { configurable: true, value: original });
    }
  });

  it('copies the selected number by hand as raw digits', () => {
    bootstrap({ registerSW: false });
    const display = document.getElementById('id-display')!;
    document.getSelection()!.selectAllChildren(display);
    const setData = vi.fn();
    const event = new Event('copy', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', { value: { setData } });
    display.firstElementChild!.dispatchEvent(event);
    expect(setData).toHaveBeenCalledWith('text/plain', display.textContent!.replaceAll('-', ''));
    expect(event.defaultPrevented).toBe(true);
  });

  it('keeps the default copy when the selection reaches past the number', () => {
    bootstrap({ registerSW: false });
    const display = document.getElementById('id-display')!;
    document.getSelection()!.selectAllChildren(document.body);
    const setData = vi.fn();
    const event = new Event('copy', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', { value: { setData } });
    display.firstElementChild!.dispatchEvent(event);
    expect(setData).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
  });
});
