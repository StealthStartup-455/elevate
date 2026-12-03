"use client";

import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import type { ReactNode } from "react";

export type BusyBar = {
  /** Typical climbers that hour; null when the gym is closed then (no bar). */
  value: number | null;
  /** Shade 0 (quiet) to 4 (busy). */
  level: number;
  now?: boolean;
  /** The hour the bar stands for, shown on hover or tap: "6 PM". */
  hour?: string;
};

type Props = {
  bars: BusyBar[];
  /** The value a full-height bar stands for. */
  max: number;
  /** Bar area height in px: 72 for today's chart, 32 for a day's strip. */
  height?: number;
  /** What a screen reader hears instead of every bar: "Usually busiest around 6 PM". */
  label: string;
  /** Label the first and last open hours above their bars, for a strip with no hour axis (#243). */
  ends?: boolean;
};

// With fewer open hours than this, the two end labels would run into each other on a phone,
// so only the first one shows.
const MIN_BARS_FOR_BOTH_ENDS = 4;

// How busy the gym usually is, hour by hour, as bars shaded quiet to busy. The current hour
// is drawn in the text color so it stands out without relying on hue. Hovering or tapping a
// bar says which hour it is (#243); the whole column is the target, so short bars are easy to hit.
export default function BusyBars({ bars, max, height = 72, label, ends = false }: Props) {
  const columns = `repeat(${bars.length}, minmax(0, 1fr))`;
  const open = bars.flatMap((bar, i) => (bar.value !== null && bar.hour ? [i] : []));
  const first = open[0];
  const last = open[open.length - 1];

  return (
    <Box role="img" aria-label={label} sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
      {ends && first !== undefined ? (
        // Both labels sit in one row: the first starts at its bar, the last ends at its bar.
        <Box aria-hidden="true" sx={{ display: "grid", gridTemplateColumns: columns, columnGap: "3px" }}>
          <EndLabel column={`${first + 1} / -1`} align="left">
            {bars[first].hour}
          </EndLabel>
          {last - first + 1 >= MIN_BARS_FOR_BOTH_ENDS ? (
            <EndLabel column={`1 / ${last + 2}`} align="right">
              {bars[last].hour}
            </EndLabel>
          ) : null}
        </Box>
      ) : null}

      <Box sx={{ height, display: "grid", gridTemplateColumns: columns, gap: "3px" }}>
        {bars.map((bar, i) => {
          const column = (
            <Box key={i} sx={{ display: "flex", alignItems: "flex-end" }}>
              <Box
                sx={{
                  width: "100%",
                  height: bar.value === null ? 0 : Math.max(4, Math.round((bar.value / max) * height)),
                  borderRadius: 1,
                  bgcolor: bar.value === null ? "transparent" : bar.now ? "heatNow" : `heat.${bar.level}`,
                }}
              />
            </Box>
          );
          // A closed hour draws no bar, so there is nothing to point at.
          if (bar.value === null || !bar.hour) return column;
          return (
            // describeChild: the hour describes the bar rather than naming it, so no aria-label
            // lands on a plain div inside the chart. A tap opens it at once (the default waits
            // for a long press).
            <Tooltip key={i} title={bar.hour} placement="top" describeChild disableInteractive enterTouchDelay={0}>
              {column}
            </Tooltip>
          );
        })}
      </Box>
    </Box>
  );
}

function EndLabel({ column, align, children }: { column: string; align: "left" | "right"; children: ReactNode }) {
  return (
    <Typography
      variant="label"
      sx={{ gridRow: 1, gridColumn: column, textAlign: align, whiteSpace: "nowrap", color: "text.secondary" }}
    >
      {children}
    </Typography>
  );
}
