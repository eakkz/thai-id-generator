import { t } from './i18n';
import { cell, clearChildren, el } from './dom';

/**
 * Maps a logical segment of the 13-digit Thai ID to its display range,
 * i18n keys, Tailwind colour utilities, and byte offsets into the raw string.
 */
interface Segment {
  range: string;
  labelKey: string;
  meaningKey: string;
  chipClass: string;
  start: number; // inclusive 0-based offset into the raw 13-digit string
  end: number; // exclusive
}

const SEGMENTS: readonly Segment[] = [
  {
    range: '1',
    labelKey: 'digits.label.type',
    meaningKey: 'digits.meaning.type',
    chipClass: 'segment-type',
    start: 0,
    end: 1,
  },
  {
    range: '2–5',
    labelKey: 'digits.label.location',
    meaningKey: 'digits.meaning.location',
    chipClass: 'segment-location',
    start: 1,
    end: 5,
  },
  {
    range: '6–10',
    labelKey: 'digits.label.volume',
    meaningKey: 'digits.meaning.volume',
    chipClass: 'segment-volume',
    start: 5,
    end: 10,
  },
  {
    range: '11–12',
    labelKey: 'digits.label.sequence',
    meaningKey: 'digits.meaning.sequence',
    chipClass: 'segment-sequence',
    start: 10,
    end: 12,
  },
  {
    range: '13',
    labelKey: 'digits.label.check',
    meaningKey: 'digits.meaning.check',
    chipClass: 'segment-check',
    start: 12,
    end: 13,
  },
];

const TYPE_CODES = ['1', '2', '3', '4', '5', '6', '7', '8'] as const;

/**
 * Renders the 13-digit segmented breakdown for an ID into the given container.
 *
 * The view consists of three blocks built with safe DOM APIs:
 *
 *  - A CSS-grid row of five colour-coded chips, each carrying its segment of
 *    the raw ID.
 *  - A reference table mapping each position range to its chip, label, and
 *    meaning.
 *  - A person-type code table covering positions 1–8 of digit 1.
 *
 * Re-invoking on the same container replaces previous content.
 *
 * @param container - The block into which the breakdown is rendered.
 * @param rawId - The 13-digit Thai national ID string without separators.
 * @throws {Error} When `rawId` is not exactly 13 digits.
 */
export function renderDigitsBreakdown(container: HTMLElement, rawId: string): void {
  clearDigitsBreakdown(container);

  if (!/^\d{13}$/.test(rawId)) {
    throw new Error('renderDigitsBreakdown requires a 13-digit string');
  }

  const intro = el('p', 'text-sm leading-relaxed text-muted mb-5');
  intro.textContent = t('digits.intro');
  container.appendChild(intro);

  container.appendChild(buildSegmentGrid(rawId));
  container.appendChild(buildReferenceTable(rawId));
  container.appendChild(buildTypeCodesTable());
}

/**
 * Removes every child of the container previously populated by
 * `renderDigitsBreakdown`. Safe to call on an empty container.
 *
 * @param container - The element to empty.
 */
export function clearDigitsBreakdown(container: HTMLElement): void {
  clearChildren(container);
}

function buildSegmentGrid(rawId: string): HTMLElement {
  // grid-cols-13: each column = one digit. Each segment spans `end - start`
  // columns so chip widths stay proportional to their digit count.
  const grid = el(
    'div',
    'grid grid-cols-[repeat(13,minmax(0,1fr))] gap-1 sm:gap-1.5 mb-5',
  );
  grid.dataset.testid = 'digits-segments';

  // Labels are not repeated under the chips: a one-digit column is narrower
  // than any label, so the reference table pairs each label with its chip.
  for (const seg of SEGMENTS) {
    const chip = el(
      'div',
      `flex items-center justify-center rounded-md ring-1 px-1 py-2 sm:py-3 font-mono tabular-nums text-base sm:text-2xl font-bold ${seg.chipClass}`,
    );
    chip.style.gridColumn = `span ${seg.end - seg.start} / span ${seg.end - seg.start}`;
    chip.textContent = rawId.slice(seg.start, seg.end);
    chip.setAttribute('aria-label', `${t(seg.labelKey)}: ${rawId.slice(seg.start, seg.end)}`);
    grid.appendChild(chip);
  }

  return grid;
}

function buildReferenceTable(rawId: string): HTMLElement {
  const wrap = el('div', 'overflow-x-auto rounded-lg border border-app-border mb-5');
  // A narrow screen or 200% text can make the table scroll sideways; a named,
  // focusable region lets keyboard users scroll it (WCAG 2.1.1).
  wrap.tabIndex = 0;
  wrap.setAttribute('role', 'region');
  wrap.setAttribute('aria-label', t('digits.heading'));
  const table = el('table', 'w-full text-sm');

  const thead = document.createElement('thead');
  const headRow = el('tr', 'text-left text-xs uppercase tracking-wide text-muted');
  for (const key of ['digits.col.position', 'digits.col.label', 'digits.col.meaning']) {
    const th = el('th', 'py-2 px-2 sm:px-3 font-semibold');
    th.scope = 'col';
    th.textContent = t(key);
    headRow.appendChild(th);
  }
  thead.appendChild(headRow);
  table.appendChild(thead);

  const tbody = document.createElement('tbody');
  for (const seg of SEGMENTS) {
    const tr = el('tr', 'border-t border-app-border align-top');
    tr.appendChild(cell(seg.range, 'py-2 px-2 sm:px-3 font-mono tabular-nums text-muted whitespace-nowrap'));
    const labelCell = el('td', 'py-2 px-2 sm:px-3 font-semibold');
    // The chip sits above the label in every row, and the label never wraps,
    // so Thai compounds such as "ตรวจสอบ" stay whole.
    const chip = el(
      'span',
      `mb-1 flex w-fit rounded px-1.5 font-mono tabular-nums font-bold ring-1 ${seg.chipClass}`,
    );
    chip.textContent = rawId.slice(seg.start, seg.end);
    const label = el('span', 'whitespace-nowrap');
    label.textContent = t(seg.labelKey);
    labelCell.append(chip, label);
    tr.appendChild(labelCell);
    tr.appendChild(cell(t(seg.meaningKey), 'py-2 px-2 sm:px-3 leading-relaxed text-muted'));
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  wrap.appendChild(table);
  return wrap;
}

function buildTypeCodesTable(): HTMLElement {
  const wrap = el('section', 'rounded-lg border border-app-border');

  // h2, not h3: the summaries above are not headings, so the page outline
  // runs h1 then this heading.
  const heading = el('h2', 'flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted px-3 py-2 border-b border-app-border');
  heading.textContent = t('digits.type.heading');
  wrap.appendChild(heading);

  const list = el('dl', 'grid grid-cols-1 sm:grid-cols-2 gap-x-4');
  for (const code of TYPE_CODES) {
    const row = el(
      'div',
      'flex gap-3 px-3 py-2 border-b border-app-border last:border-b-0 sm:[&:nth-last-child(2)]:border-b-0',
    );
    const dt = el(
      'dt',
      'flex h-7 w-7 shrink-0 items-center justify-center rounded-md segment-type font-mono tabular-nums text-sm font-bold',
    );
    dt.textContent = code;
    const dd = el('dd', 'text-sm text-app leading-relaxed');
    dd.textContent = t(`digits.type.${code}`);
    row.append(dt, dd);
    list.appendChild(row);
  }
  wrap.appendChild(list);
  return wrap;
}

