/**
 * Pure pagination planner for invoice PDFs.
 *
 * Pages are built from the template itself (header, table header, footer on
 * every page). Only the line items are split. Totals, notes and signature are
 * kept on the last page.
 */
export interface PlannedPage {
  start: number; // first item index (inclusive)
  end: number; // last item index (exclusive)
  first: boolean;
  last: boolean;
  /** True when the content still does not fit and must be scaled down uniformly. */
  overflow: boolean;
}

/**
 * @param rowCount number of line items
 * @param fits returns true when a page with items [start, end) fits the paper
 */
export function planPages(
  rowCount: number,
  fits: (start: number, end: number, first: boolean, last: boolean) => boolean,
): PlannedPage[] {
  if (rowCount <= 0) {
    return [{ start: 0, end: 0, first: true, last: true, overflow: !fits(0, 0, true, true) }];
  }

  const pages: PlannedPage[] = [];
  let start = 0;
  let guard = 0;

  while (start < rowCount && guard++ < 1000) {
    const first = pages.length === 0;

    if (fits(start, rowCount, first, true)) {
      pages.push({ start, end: rowCount, first, last: true, overflow: false });
      return pages;
    }

    const remaining = rowCount - start;
    // Largest number of rows that fits on a continuation (non-last) page.
    let k = 0;
    for (let n = remaining; n >= 1; n--) {
      if (fits(start, start + n, first, false)) {
        k = n;
        break;
      }
    }
    // Always leave at least one row for the last page (with the totals).
    k = Math.min(k, remaining - 1);

    if (k <= 0) {
      if (remaining === 1) {
        pages.push({ start, end: rowCount, first, last: true, overflow: true });
        return pages;
      }
      // A single row is taller than a page: place it alone and scale it down.
      pages.push({ start, end: start + 1, first, last: false, overflow: true });
      start += 1;
      continue;
    }

    pages.push({ start, end: start + k, first, last: false, overflow: false });
    start += k;
  }

  return pages;
}
