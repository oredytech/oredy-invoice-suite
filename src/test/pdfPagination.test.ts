import { describe, it, expect } from 'vitest';
import { planPages } from '@/lib/pdfPagination';

// Simple model: page height 100, header+footer 40, first-page client block 10,
// last-page totals/signature 25, each row 5.
const makeFits = (rowHeight = 5) => (start: number, end: number, first: boolean, last: boolean) =>
  40 + (first ? 10 : 0) + (last ? 25 : 0) + (end - start) * rowHeight <= 100;

describe('planPages', () => {
  it('keeps a short invoice on a single page', () => {
    const pages = planPages(5, makeFits());
    expect(pages).toHaveLength(1);
    expect(pages[0]).toMatchObject({ start: 0, end: 5, first: true, last: true, overflow: false });
  });

  it('keeps an invoice whose items exactly fill the page on one page', () => {
    // 40 + 10 + 25 + 5*5 = 100
    expect(planPages(5, makeFits())).toHaveLength(1);
  });

  it('only creates a second page when the items table is long', () => {
    const pages = planPages(6, makeFits());
    expect(pages).toHaveLength(2);
    expect(pages[0].last).toBe(false);
    expect(pages[1].last).toBe(true);
  });

  it('never loses or duplicates an item and puts totals on the last page only', () => {
    const pages = planPages(40, makeFits());
    const covered = pages.flatMap((p) => Array.from({ length: p.end - p.start }, (_, i) => p.start + i));
    expect(covered).toEqual(Array.from({ length: 40 }, (_, i) => i));
    expect(pages.filter((p) => p.last)).toHaveLength(1);
    expect(pages[pages.length - 1].last).toBe(true);
    expect(pages.every((p) => p.end > p.start)).toBe(true);
    expect(pages.every((p) => !p.overflow)).toBe(true);
  });

  it('fills continuation pages as much as possible', () => {
    const pages = planPages(40, makeFits());
    // first page: 100-40-10 = 50 → 10 rows; middle pages: 60 → 12 rows
    expect(pages[0].end - pages[0].start).toBe(10);
    expect(pages[1].end - pages[1].start).toBe(12);
  });

  it('flags a page as overflowing instead of looping when a row is taller than a page', () => {
    const pages = planPages(2, makeFits(200));
    expect(pages.length).toBeGreaterThan(0);
    expect(pages.some((p) => p.overflow)).toBe(true);
    expect(pages[pages.length - 1].end).toBe(2);
  });
});
