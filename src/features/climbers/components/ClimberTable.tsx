"use client";

import Box from "@mui/material/Box";
import IconButton from "@mui/material/IconButton";
import MenuItem from "@mui/material/MenuItem";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableContainer from "@mui/material/TableContainer";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import MuiLink from "@mui/material/Link";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import DisabledReason from "@/components/ui/DisabledReason";
import StatusPill from "@/components/ui/StatusPill";
import {
  CUSTOMER_SORTS,
  customerListSummary,
  pageOfCustomers,
  parsePage,
  parseSort,
  sortCustomers,
  type CustomerSort,
} from "../customer-list";
import type { MembershipCell } from "../membership-cell";
import { searchScore } from "../search";
import type { WaiverStatus } from "../types";
import WaiverBadge from "./WaiverBadge";

export type ClimberRow = {
  id: string;
  name: string;
  phone: string;
  dateOfBirth: string;
  waiverStatus: WaiverStatus;
  membership: MembershipCell;
};

function PageArrow({
  onClick,
  label,
  reason,
  children,
}: {
  onClick: (() => void) | null;
  label: string;
  reason: string;
  children: string;
}) {
  if (onClick) {
    return (
      <IconButton onClick={onClick} aria-label={label} color="secondary" sx={{ lineHeight: 1 }}>
        {children}
      </IconButton>
    );
  }
  return (
    <DisabledReason reason={reason}>
      <IconButton aria-label={label} disabled color="secondary" sx={{ lineHeight: 1 }}>
        {children}
      </IconButton>
    </DisabledReason>
  );
}

// Every climber, 25 a page (#303), A to Z (the server sorts) or by waiver,
// with search across all of them. ?sort= and ?page= hold the state, so Back
// from a customer returns to the same page. Changing them updates the URL in
// the browser only: the list is already loaded, so nothing goes to the server.
// Rows open the climber.
export default function ClimberTable({ rows }: { rows: ClimberRow[] }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const sort = parseSort(params.get("sort"));
  const [query, setQuery] = useState("");
  const searching = query.trim() !== "";

  const visible = useMemo(() => {
    if (!searching) return sortCustomers(rows, sort);
    return rows
      .map((row) => ({ row, score: searchScore(row, query) }))
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score)
      .map(({ row }) => row);
  }, [rows, query, searching, sort]);

  const shown = pageOfCustomers(visible, parsePage(params.get("page")));

  function setUrl(next: { sort?: CustomerSort; page?: number }) {
    const url = new URLSearchParams(params.toString());
    const nextSort = next.sort ?? sort;
    if (nextSort === "name") url.delete("sort");
    else url.set("sort", nextSort);
    if (!next.page || next.page === 1) url.delete("page");
    else url.set("page", String(next.page));
    const search = url.toString();
    window.history.replaceState(null, "", search ? `${pathname}?${search}` : pathname);
  }

  const sortSelect = (
    <TextField
      select
      size="small"
      label="Sort by"
      value={sort}
      disabled={searching}
      onChange={(e) => setUrl({ sort: parseSort(e.target.value), page: 1 })}
      sx={{ minWidth: 240 }}
    >
      {CUSTOMER_SORTS.map((s) => (
        <MenuItem key={s.value} value={s.value}>
          {s.label}
        </MenuItem>
      ))}
    </TextField>
  );

  return (
    <Box>
      <div className="flex flex-wrap items-center gap-3">
        <TextField
          size="small"
          type="search"
          label="Search name or phone"
          placeholder="Typos are OK"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            // New results start on their first page.
            if (shown.page !== 1) setUrl({ page: 1 });
          }}
          sx={{ width: "100%", maxWidth: { sm: 320 } }}
        />
        {searching ? (
          <DisabledReason reason="Search results show the best match first.">{sortSelect}</DisabledReason>
        ) : (
          sortSelect
        )}
      </div>

      <TableContainer sx={{ mt: 3 }}>
        <Table size="small" aria-label="Customers">
          <TableHead>
            <TableRow>
              <TableCell>Name</TableCell>
              <TableCell sx={{ display: { xs: "none", sm: "table-cell" } }}>Phone</TableCell>
              <TableCell sx={{ display: { xs: "none", md: "table-cell" } }}>Born</TableCell>
              <TableCell>Waiver</TableCell>
              <TableCell>Membership</TableCell>
              <TableCell>
                <span className="sr-only">Actions</span>
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {shown.rows.map((row) => (
              <TableRow key={row.id} hover>
                <TableCell>
                  <MuiLink component={Link} href={`/desk/customers/${row.id}`}>
                      {row.name}
                    </MuiLink>
                </TableCell>
                <TableCell sx={{ display: { xs: "none", sm: "table-cell" }, whiteSpace: "nowrap" }}>
                  {row.phone}
                </TableCell>
                <TableCell sx={{ display: { xs: "none", md: "table-cell" }, whiteSpace: "nowrap" }}>
                  {row.dateOfBirth}
                </TableCell>
                <TableCell>
                  <WaiverBadge status={row.waiverStatus} />
                </TableCell>
                <TableCell sx={{ whiteSpace: "nowrap" }}>
                  <StatusPill status={row.membership.status} label={row.membership.label} />
                  {row.membership.line && (
                    <Typography variant="secondary" component="span" sx={{ display: "block" }}>
                      {row.membership.line}
                    </Typography>
                  )}
                </TableCell>
                <TableCell align="right">
                  {/* Opens the climber's page in the form (#89). */}
                  <MuiLink
                    component={Link}
                    href={`/desk/customers/${row.id}?edit=1`}
                    aria-label={`Edit ${row.name}`}
                  >
                    Edit
                  </MuiLink>
                </TableCell>
              </TableRow>
            ))}
            {visible.length === 0 && (
              <TableRow>
                <TableCell colSpan={6}>
                  {rows.length === 0 ? "No customers yet." : "No customers match."}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-3">
        <Typography variant="secondary">
          {customerListSummary(shown, visible.length, rows.length, searching)}
        </Typography>
        <nav aria-label="Pages" className="flex items-center gap-1">
          <PageArrow
            onClick={shown.page > 1 ? () => setUrl({ page: shown.page - 1 }) : null}
            label="Previous page"
            reason="This is the first page."
          >
            ‹
          </PageArrow>
          <Typography variant="body" component="span">
            Page {shown.page} of {shown.pageCount}
          </Typography>
          <PageArrow
            onClick={shown.page < shown.pageCount ? () => setUrl({ page: shown.page + 1 }) : null}
            label="Next page"
            reason="This is the last page."
          >
            ›
          </PageArrow>
        </nav>
      </div>
    </Box>
  );
}
