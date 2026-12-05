import './style.css';
import { generateThaiId, formatThaiId } from './generator';
import { initLang, setLang, t, applyTranslations, getLang, type Lang } from './i18n';
import { initTheme, toggleTheme, getTheme } from './theme';
import { log } from './logger';
import { registerServiceWorker } from './sw-register';
import { renderAlgorithmTrace } from './algorithm-view';
import { renderDigitsBreakdown } from './digits-view';
import { clearChildren, el } from './dom';
import { showUpdateBanner } from './update-banner';

/** Options accepted by `bootstrap`. */
export interface BootstrapOptions {
  /**
   * When `true` (default), the service worker is registered via
   * `registerServiceWorker`. Tests pass `false` to skip the registration so
   * the `virtual:pwa-register` module never resolves in the test environment.
   */
  registerSW?: boolean;
}

const COPY_RESET_MS = 1500;

/**
 * Wires the DOM elements declared in `index.html` to the application's
 * generators, renderers, and platform integrations.
 *
 * `bootstrap` is invoked once per page load. It assumes that the DOM tree from
 * `index.html` is already present; calling it before `DOMContentLoaded` throws
 * because the `byId` lookups expect every required element to exist.
 *
 * The function:
 *
 *  1. Reads stored theme and language preferences and applies them to the
 *     document.
 *  2. Registers click handlers for the generate, copy, theme, and language
 *     controls.
 *  3. Generates the first ID, so a visitor can copy without pressing
 *     Generate, and renders both explanation panels for it.
 *  4. Registers the service worker (unless `registerSW: false`) and mounts the
 *     update banner when a new version is available.
 *
 * @param options - Optional bootstrap configuration. See `BootstrapOptions`.
 * @throws {Error} When any required DOM element is missing.
 */
export function bootstrap(options: BootstrapOptions = {}): void {
  const { registerSW = true } = options;

  const idDisplay = byId<HTMLDivElement>('id-display');
  const btnGenerate = byId<HTMLButtonElement>('btn-generate');
  const btnCopy = byId<HTMLButtonElement>('btn-copy');
  const btnCopyLabel = byId<HTMLSpanElement>('btn-copy-label');
  const copyStatus = byId<HTMLParagraphElement>('copy-status');
  const themeToggle = byId<HTMLButtonElement>('theme-toggle');
  const langEn = byId<HTMLButtonElement>('lang-en');
  const langTh = byId<HTMLButtonElement>('lang-th');
  const algoBody = byId<HTMLDivElement>('algo-body');
  const digitsBody = byId<HTMLDivElement>('digits-body');

  // The current 13-digit raw value, without separators, used by Copy and the
  // language-switch handler so re-renders stay synchronised with the display.
  let currentRawId = '';
  let copyResetTimer: number | undefined;

  function setIdDisplay(raw: string): void {
    currentRawId = raw;
    // A fresh span per ID restarts the CSS fade-in (`#id-display > span` in
    // `src/style.css`), which confirms that Generate produced a new number.
    clearChildren(idDisplay);
    const value = el('span', '');
    value.textContent = formatThaiId(raw);
    idDisplay.appendChild(value);
  }

  // The status region announces copy results to assistive technology. A
  // success stays visually hidden because the button label already changes;
  // a failure is shown so sighted users learn to copy the selected number by
  // hand.
  function setCopyStatus(text: string, visible: boolean): void {
    copyStatus.textContent = text;
    copyStatus.classList.toggle('sr-only', !visible);
  }

  // Returns the Copy button to its idle label and icon and cancels a pending
  // reset, so "Copied" never outlives the copy it reports: a new number, a
  // language switch, or a failed copy each end it at once.
  function resetCopyButton(): void {
    if (copyResetTimer !== undefined) window.clearTimeout(copyResetTimer);
    copyResetTimer = undefined;
    btnCopyLabel.textContent = t('id.copy');
    delete btnCopy.dataset.copied;
  }

  function onGenerate(): void {
    resetCopyButton();
    setCopyStatus('', false);
    const raw = generateThaiId();
    setIdDisplay(raw);
    renderAlgorithmTrace(algoBody, raw.slice(0, 12));
    renderDigitsBreakdown(digitsBody, raw);
  }

  async function onCopy(): Promise<void> {
    // The clipboard receives the raw 13-digit number so downstream form fields
    // and validators accept it without further parsing. `navigator.clipboard` is
    // Baseline Widely Available and the app ships only over HTTPS, so no
    // deprecated `execCommand` fallback is carried. A rejection is surfaced for
    // observability and the success label is withheld so the UI never reports a
    // copy that did not happen.
    try {
      await navigator.clipboard.writeText(currentRawId);
    } catch (err) {
      log.warn('navigator.clipboard.writeText rejected', err);
      resetCopyButton();
      setCopyStatus(t('id.copyFailed'), true);
      document.getSelection()?.selectAllChildren(idDisplay);
      return;
    }
    resetCopyButton();
    btnCopyLabel.textContent = t('id.copied');
    btnCopy.dataset.copied = 'true';
    setCopyStatus(t('id.copied'), false);
    copyResetTimer = window.setTimeout(() => {
      resetCopyButton();
      setCopyStatus('', false);
    }, COPY_RESET_MS);
  }

  function onToggleTheme(): void {
    toggleTheme();
    updateThemeToggleAria();
  }

  function updateThemeToggleAria(): void {
    const isDark = getTheme() === 'dark';
    const key = isDark ? 'theme.toggle.light' : 'theme.toggle.dark';
    themeToggle.dataset.i18nAria = key;
    themeToggle.setAttribute('aria-label', t(key));
  }

  function selectLang(lang: Lang): void {
    setLang(lang);
    resetCopyButton();
    setCopyStatus('', false);
    langEn.setAttribute('aria-pressed', String(lang === 'en'));
    langTh.setAttribute('aria-pressed', String(lang === 'th'));
    updateThemeToggleAria();
    renderAlgorithmTrace(algoBody, currentRawId.slice(0, 12));
    renderDigitsBreakdown(digitsBody, currentRawId);
  }

  initTheme();
  const initialLang = initLang();
  langEn.setAttribute('aria-pressed', String(initialLang === 'en'));
  langTh.setAttribute('aria-pressed', String(initialLang === 'th'));
  applyTranslations();
  updateThemeToggleAria();

  btnGenerate.addEventListener('click', onGenerate);
  btnCopy.addEventListener('click', () => {
    void onCopy();
  });
  // A hand copy of the number, the fallback after a failed Copy, drops the
  // dashes so form fields limited to 13 characters accept the paste.
  // Selections that reach past the number keep the browser's default copy.
  idDisplay.addEventListener('copy', (event) => {
    const selection = document.getSelection();
    if (!selection || !event.clipboardData) return;
    if (!idDisplay.contains(selection.anchorNode) || !idDisplay.contains(selection.focusNode)) return;
    event.clipboardData.setData('text/plain', selection.toString().replaceAll('-', ''));
    event.preventDefault();
  });
  themeToggle.addEventListener('click', onToggleTheme);
  langEn.addEventListener('click', () => selectLang('en'));
  langTh.addEventListener('click', () => selectLang('th'));

  onGenerate();

  if (registerSW) {
    void registerServiceWorker((applyUpdate) => {
      log.info('new service worker version available; showing reload banner');
      showUpdateBanner(applyUpdate);
    });
  }

  log.info('bootstrap complete', { lang: getLang(), theme: getTheme() });
}

function byId<T extends HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Missing element #${id}`);
  return node as T;
}

/* v8 ignore start */
// Auto-bootstrap when loaded as the browser entry point. This branch is
// excluded from coverage because it only fires in real browsers, never in
// the Vitest happy-dom environment (which sets `import.meta.env.VITEST`).
if (typeof document !== 'undefined' && !import.meta.env?.VITEST) {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => bootstrap());
  } else {
    bootstrap();
  }
}
/* v8 ignore stop */
