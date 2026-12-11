import type { WaiverStatus } from "./types";

// Paging and sorting for the desk's Customers list (#303). The list loads
// every customer once (search forgives typos, so it needs them all), then
// shows CUSTOMERS_PAGE_SIZE a page, like the Check-in list.

export const CUSTOMERS_PAGE_SIZE = 25;

export type CustomerSort = "name" | "waiver";

export const CUSTOMER_SORTS: { value: CustomerSort; label: string }[] = [
  { value: "name", label: "Name, A to Z" },
  { value: "waiver", label: "Waiver, needs attention first" },
];

// Missing first, then expired: the ones staff need to chase.
const WAIVER_ORDER: Record<WaiverStatus, number> = { missing: 0, expired: 1, valid: 2 };

export function parseSort(value: string | null | undefined): CustomerSort {
  return value === "waiver" ? "waiver" : "name";
}

/** A whole number from 1 up; anything else is page 1. */
export function parsePage(value: string | null | undefined): number {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1 ? n : 1;
}

/**
 * Rows in the chosen order. `rows` arrive A to Z (the server sorts), and the
 * sort is stable, so customers with the same waiver status stay A to Z.
 */
export function sortCustomers<T extends { waiverStatus: WaiverStatus }>(rows: T[], sort: CustomerSort): T[] {
  if (sort === "name") return rows;
  return [...rows].sort((a, b) => WAIVER_ORDER[a.waiverStatus] - WAIVER_ORDER[b.waiverStatus]);
}

export type CustomerPage<T> = {
  rows: T[];
  /** The page shown: the one asked for, or the last page if it is past the end. */
  page: number;
  pageCount: number;
  /** "26–50 of 112", or "0 customers" */
  range: string;
};

export function pageOfCustomers<T>(rows: T[], asked: number): CustomerPage<T> {
  const total = rows.length;
  const pageCount = Math.max(1, Math.ceil(total / CUSTOMERS_PAGE_SIZE));
  const page = Math.min(Math.max(1, asked), pageCount);
  const start = (page - 1) * CUSTOMERS_PAGE_SIZE;
  const shown = rows.slice(start, start + CUSTOMERS_PAGE_SIZE);
  const range =
    total === 0 ? "0 customers" : `${start + 1}–${start + shown.length} of ${total}`;
  return { rows: shown, page, pageCount, range };
}
