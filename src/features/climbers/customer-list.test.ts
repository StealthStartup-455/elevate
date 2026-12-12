import { describe, expect, it } from "vitest";
import { CUSTOMERS_PAGE_SIZE, customerListSummary, pageOfCustomers, parsePage, parseSort, sortCustomers } from "./customer-list";
import type { WaiverStatus } from "./types";

const row = (id: number, waiverStatus: WaiverStatus = "valid") => ({ id: String(id), waiverStatus });

describe("customer list paging", () => {
  const rows = Array.from({ length: 60 }, (_, i) => row(i + 1));

  it("shows the first page", () => {
    const p = pageOfCustomers(rows, 1);
    expect(p.rows).toHaveLength(CUSTOMERS_PAGE_SIZE);
    expect(p.rows[0].id).toBe("1");
    expect(p.pageCount).toBe(3);
    expect(p.range).toBe("1–25 of 60");
  });

  it("shows a short last page", () => {
    const p = pageOfCustomers(rows, 3);
    expect(p.rows.map((r) => r.id)).toEqual(Array.from({ length: 10 }, (_, i) => String(51 + i)));
    expect(p.range).toBe("51–60 of 60");
  });

  it("shows the last page for a page past the end", () => {
    expect(pageOfCustomers(rows, 9).page).toBe(3);
  });

  it("has one empty page when there is no one", () => {
    expect(pageOfCustomers([], 1)).toEqual({ rows: [], page: 1, pageCount: 1, range: "0 customers" });
  });
});

describe("customer list URL values", () => {
  it("reads a page number and falls back to 1", () => {
    expect(parsePage("2")).toBe(2);
    expect(parsePage(null)).toBe(1);
    expect(parsePage("0")).toBe(1);
    expect(parsePage("-3")).toBe(1);
    expect(parsePage("1.5")).toBe(1);
    expect(parsePage("abc")).toBe(1);
  });

  it("reads the sort and falls back to name", () => {
    expect(parseSort("waiver")).toBe("waiver");
    expect(parseSort("name")).toBe("name");
    expect(parseSort("other")).toBe("name");
    expect(parseSort(null)).toBe("name");
  });
});

describe("customer list sorting", () => {
  const rows = [row(1, "valid"), row(2, "expired"), row(3, "missing"), row(4, "valid"), row(5, "missing")];

  it("keeps the server's A to Z order by name", () => {
    expect(sortCustomers(rows, "name")).toBe(rows);
  });

  it("puts missing, then expired waivers first, A to Z within each", () => {
    expect(sortCustomers(rows, "waiver").map((r) => r.id)).toEqual(["3", "5", "2", "1", "4"]);
  });
});

describe("customer list summary", () => {
  const all = Array.from({ length: 103 }, (_, i) => row(i + 1));

  it("shows the range when not searching", () => {
    expect(customerListSummary(pageOfCustomers(all, 1), 103, 103, false)).toBe("1–25 of 103");
    expect(customerListSummary(pageOfCustomers([], 1), 0, 0, false)).toBe("0 customers");
  });

  it("says how many a search matched out of everyone", () => {
    const hits = all.slice(0, 40);
    expect(customerListSummary(pageOfCustomers(hits, 1), 40, 103, true)).toBe("1–25 of 40 matches (103 customers)");
    expect(customerListSummary(pageOfCustomers(hits.slice(0, 1), 1), 1, 103, true)).toBe("1–1 of 1 match (103 customers)");
  });

  it("says plainly when a search matches nobody", () => {
    expect(customerListSummary(pageOfCustomers([], 1), 0, 103, true)).toBe("No matches among 103 customers");
    expect(customerListSummary(pageOfCustomers([], 1), 0, 1, true)).toBe("No matches among 1 customer");
  });
});
