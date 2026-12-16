"use client";

import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import IconButton from "@mui/material/IconButton";
import Link from "@mui/material/Link";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type { SxProps, Theme } from "@mui/material/styles";
import NextLink from "next/link";
import { useState } from "react";
import DisabledReason from "@/components/ui/DisabledReason";
import StatusPill, { type Status } from "@/components/ui/StatusPill";
import type { MembershipCell } from "@/features/climbers/membership-cell";
import type { WaiverStatus } from "@/features/climbers/types";
import LabelChips from "@/features/labels/components/LabelChips";
import type { LabelView } from "@/features/labels/types";
import type { ArrivalRow } from "../arrival-rows";
import type { Badge, Label, Tone } from "../day";
import BadgePill from "./BadgePill";
import Tinted from "./Tinted";
import { useClimberPanel } from "./ClimberPanel";

// One row as the page hands it over: plain values, already formatted on the
// server in the gym's time zone.
export type DeskTableRow = {
  id: string;
  climberId: string;
  name: string;
  time: string;
  badge: Badge;
  waiver: Label;
  waiverStatus: WaiverStatus;
  message: Label;
  /** Their membership now (#257). */
  membership: MembershipCell;
  /** Staff labels (#157), shown beside the name. */
  labels: LabelView[];
};

// A scanned climber who isn't checked in (#221), with the scan time formatted
// on the server in the gym's time zone.
export type DeskArrivalRow = ArrivalRow & { time: string };

// A row stays one line high with a couple of labels; the rest are "+N more"
// (every label is on the climber's panel, a click away).
const ROW_LABELS = 2;

type Paging = {
  /** "1–25 of 64" */
  range: string;
  page: number;
  pageCount: number;
  prevHref: string | null;
  nextHref: string | null;
};

// The waiver is a status, so it's a pill like everywhere else on the desk.
const PILL = { ok: "ok", normal: "ok", warning: "warn", error: "bad" } as const satisfies Record<Tone, Status>;

function RowMenu({ row }: { row: { climberId: string; name: string } }) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  return (
    <>
      <IconButton
        // A text glyph, not an icon: keep the row as short as the text.
        sx={{ lineHeight: 1 }}
        aria-label={`More for ${row.name}`}
        aria-haspopup="menu"
        aria-expanded={anchor ? "true" : undefined}
        onClick={(e) => setAnchor(e.currentTarget)}
      >
        ···
      </IconButton>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        <MenuItem component={NextLink} href={`/desk/customers/${row.climberId}`}>
          Open climber
        </MenuItem>
      </Menu>
    </>
  );
}

// The climber's name: a plain click opens their panel beside the table (with
// their waiver, passes and Check in); Cmd/Ctrl-click still opens the full
// profile in a new tab.
function ClimberLink({ climberId, name }: { climberId: string; name: string }) {
  const panel = useClimberPanel();
  return (
    <Link
      component={NextLink}
      href={`/desk/customers/${climberId}`}
      sx={{ fontWeight: 600 }}
      onClick={(e) => {
        if (!panel || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        panel.openClimber(climberId);
      }}
    >
      {name}
    </Link>
  );
}

// Red, with a stripe down the left edge, while the arrival is blocked. The red
// stays when the row is selected or hovered, so opening the climber's panel
// doesn't hide it; a wider stripe marks the open one. The pill (✕ Can't
// check in) and the reasons say it in words.
const BLOCKED_ROW: SxProps<Theme> = {
  "&, &.Mui-selected, &.Mui-selected:hover, &.MuiTableRow-hover:hover": { backgroundColor: "error.soft" },
  "& td:first-of-type": { boxShadow: (theme) => `inset 4px 0 0 ${theme.vars.palette.error.main}` },
  // The open climber's row: a wider stripe, still red.
  "&.Mui-selected td:first-of-type": { boxShadow: (theme) => `inset 8px 0 0 ${theme.vars.palette.error.main}` },
};

// A scanned climber who isn't checked in (#221). Not a visit: no badge or
// waiver columns, just whether they can check in, why not, and what to do.
function ArrivalTableRow({ row, selected }: { row: DeskArrivalRow; selected: boolean }) {
  const panel = useClimberPanel();
  return (
    <TableRow
      hover
      selected={selected}
      data-arrival={row.blocked ? "blocked" : "ready"}
      sx={row.blocked ? BLOCKED_ROW : undefined}
    >
      <TableCell sx={{ whiteSpace: "nowrap" }}>
        <Typography variant="body" component="span">
          {row.time}
        </Typography>
        <Typography variant="secondary" component="span" sx={{ display: "block" }}>
          Scanned
        </Typography>
      </TableCell>
      <TableCell>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <ClimberLink climberId={row.climberId} name={row.name} />
          <LabelChips labels={row.labels} max={ROW_LABELS} />
        </div>
      </TableCell>
      <TableCell sx={{ whiteSpace: "nowrap" }}>
        <StatusPill status={row.blocked ? "bad" : "ok"} label={row.label} />
      </TableCell>
      <TableCell colSpan={3}>
        {row.blocked ? (
          <div className="flex flex-col gap-1">
            <Typography variant="body" component="span" sx={{ color: "error.main", fontWeight: 600 }}>
              {row.reasons.join(" · ")}
            </Typography>
            {row.nextStep && (
              <Typography variant="secondary" component="span">
                {row.nextStep}
              </Typography>
            )}
          </div>
        ) : (
          <Typography variant="secondary" component="span">
            Scanned in, not checked in yet
          </Typography>
        )}
      </TableCell>
      <TableCell align="right" sx={{ whiteSpace: "nowrap" }}>
        {panel && (
          <Button size="small" variant="outlined" onClick={() => panel.openClimber(row.climberId)}>
            {row.blocked ? "Resolve" : "Check in"}
            <span className="sr-only"> {row.name}</span>
          </Button>
        )}
        <RowMenu row={row} />
      </TableCell>
    </TableRow>
  );
}

function PageArrow({ href, label, reason, children }: { href: string | null; label: string; reason: string; children: string }) {
  if (href) {
    return (
      <IconButton component={NextLink} href={href} aria-label={label} color="secondary" sx={{ lineHeight: 1 }}>
        {children}
      </IconButton>
    );
  }
  return (
    <DisabledReason reason={reason}>
      <IconButton aria-label={label} disabled sx={{ lineHeight: 1 }}>
        {children}
      </IconButton>
    </DisabledReason>
  );
}

// The day's check-ins on the Check-in page. "Filter list" narrows the rows on
// this page by name; paging, the day and the counts come from the server.
export default function DeskDayTable({
  title,
  rows,
  arrivals = [],
  paging,
}: {
  title: string;
  rows: DeskTableRow[];
  /** Scanned climbers not checked in, shown first (#221). */
  arrivals?: DeskArrivalRow[];
  paging: Paging;
}) {
  const [filter, setFilter] = useState("");
  const panel = useClimberPanel();
  const words = filter.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (name: string) => words.every((w) => name.toLowerCase().includes(w));
  const shown = rows.filter((r) => matches(r.name));
  const shownArrivals = arrivals.filter((a) => matches(a.name));

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2 p-3">
        <Typography variant="cardTitle">{title}</Typography>
        <TextField
          type="search"
          placeholder="Filter list"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          slotProps={{ htmlInput: { "aria-label": "Filter this page by name" } }}
        />
      </div>
      {/* relative: the sr-only "Actions" header is absolutely positioned, and
          without it that span escapes this scroll box and widens the whole page
          on a phone (which also pushed the climber panel off screen). */}
      <div className="relative overflow-x-auto">
        <Table size="small" aria-label={title}>
          <TableHead>
            <TableRow>
              <TableCell>Time</TableCell>
              <TableCell>Climber</TableCell>
              <TableCell>Badge</TableCell>
              <TableCell>Membership</TableCell>
              <TableCell>Waiver</TableCell>
              <TableCell>Message</TableCell>
              <TableCell align="right">
                <span className="sr-only">Actions</span>
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {shownArrivals.map((row) => (
              <ArrivalTableRow key={row.scanId} row={row} selected={panel?.openId === row.climberId} />
            ))}
            {shown.map((row) => (
              // The open climber's rows stay highlighted while the panel is open.
              <TableRow key={row.id} hover selected={panel?.openId === row.climberId}>
                <TableCell sx={{ whiteSpace: "nowrap" }}>{row.time}</TableCell>
                <TableCell>
                  {/* The labels sit beside the name, and wrap under it in a narrow column. */}
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <ClimberLink climberId={row.climberId} name={row.name} />
                    <LabelChips labels={row.labels} max={ROW_LABELS} />
                  </div>
                </TableCell>
                <TableCell>
                  <BadgePill badge={row.badge} />
                </TableCell>
                <TableCell sx={{ whiteSpace: "nowrap" }}>
                  <StatusPill status={row.membership.status} label={row.membership.label} />
                  {row.membership.line && (
                    <Typography variant="secondary" component="span" sx={{ display: "block" }}>
                      {row.membership.line}
                    </Typography>
                  )}
                </TableCell>
                <TableCell sx={{ whiteSpace: "nowrap" }}>
                  {/* Valid and Expired are text-only here, as requested (STYLE_GUIDE.md). */}
                  <StatusPill
                    status={PILL[row.waiver.tone]}
                    label={row.waiver.text}
                    showIcon={row.waiver.tone !== "normal" && row.waiverStatus !== "expired"}
                  />
                </TableCell>
                <TableCell>
                  <Tinted label={row.message} />
                </TableCell>
                <TableCell align="right">
                  <RowMenu row={row} />
                </TableCell>
              </TableRow>
            ))}
            {shown.length === 0 && shownArrivals.length === 0 && (
              <TableRow>
                <TableCell colSpan={7}>
                  <Typography variant="secondary" sx={{ py: 3 }}>
                    {rows.length === 0 && arrivals.length === 0
                      ? "No check-ins on this day."
                      : `No one on this page matches "${filter.trim()}".`}
                  </Typography>
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 p-3">
        <Typography variant="secondary">{paging.range}</Typography>
        <nav aria-label="Pages" className="flex items-center gap-1">
          <PageArrow href={paging.prevHref} label="Previous page" reason="This is the first page.">
            ‹
          </PageArrow>
          <Typography variant="body" component="span">
            Page {paging.page} of {paging.pageCount}
          </Typography>
          <PageArrow href={paging.nextHref} label="Next page" reason="This is the last page.">
            ›
          </PageArrow>
        </nav>
      </div>
    </Card>
  );
}
