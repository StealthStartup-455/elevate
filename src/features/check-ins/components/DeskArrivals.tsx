"use client";

import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import Popover from "@mui/material/Popover";
import Typography from "@mui/material/Typography";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import StatusPill from "@/components/ui/StatusPill";
import LabelChips from "@/features/labels/components/LabelChips";
import { finishDeskScan, waitingDeskScans, type DeskScan } from "../actions";
import { playScanSound } from "../scan-sound";
import { dismissScanError, useScanErrors, type ScanError } from "../scan-errors";
import { initials, newArrivals, scanResult } from "../scan-toast";

// Front desk arrivals (#225). When a climber scans on /me, every open desk
// shows a small toast with their name, picture (or
// initials) and whether their scan checked them in (#273) or what stops them,
// plus a ding or a buzz.
// The toast never opens a dialog, takes focus or changes what staff are doing,
// and it goes away after 10 seconds or when dismissed.
//
// Dismissing a toast only hides it. The scan keeps waiting in the database
// (#127) and stays in the nav's Arrivals list until staff check the
// climber in (checkInClimber clears it on every desk) or clear it there.
// In the desk layout's nav, so it runs on every desk page.

const POLL_MS = 2500;
const TOAST_MS = 10_000;
// A rush shows the newest few; the rest wait in Arrivals.
const MAX_TOASTS = 3;
// Staff labels under the name (#157); the rest are "+N more", all on the panel.
const ARRIVAL_LABELS = 3;
// Scans this browser tab has already announced, so a reload doesn't ding again.
const SEEN_KEY = "elevate.desk.seenScans";

const ArrivalOutlet = createContext<{
  target: HTMLDivElement | null;
  setTarget?: (element: HTMLDivElement | null) => void;
}>({ target: null });

// Keep polling in the persistent nav, but let Check-in show notices in its page flow.
export function DeskArrivalPlacement({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<HTMLDivElement | null>(null);
  return <ArrivalOutlet.Provider value={{ target, setTarget }}>{children}</ArrivalOutlet.Provider>;
}

export function DeskArrivalOutlet() {
  const { setTarget } = useContext(ArrivalOutlet);
  return <div ref={setTarget} className="contents" />;
}

function loadSeen(): Set<string> {
  try {
    return new Set(JSON.parse(sessionStorage.getItem(SEEN_KEY) ?? "[]") as string[]);
  } catch {
    return new Set();
  }
}

function saveSeen(seen: Set<string>) {
  try {
    sessionStorage.setItem(SEEN_KEY, JSON.stringify([...seen].slice(-100)));
  } catch {
    // Storage blocked: the worst case is one repeat toast after a reload.
  }
}

export default function DeskArrivals() {
  const router = useRouter();
  // Don't interrupt an open Check-in panel with new arrival notices.
  const pathname = usePathname();
  const climberParam = useSearchParams().get("climber");
  const isCheckIn = pathname === "/desk";
  const panelOpen = isCheckIn && !!climberParam;
  const { target } = useContext(ArrivalOutlet);
  const errors = useScanErrors();
  const [waiting, setWaiting] = useState<DeskScan[]>([]);
  const [toasts, setToasts] = useState<string[]>([]); // scan ids, oldest first
  const [listAnchor, setListAnchor] = useState<HTMLElement | null>(null);
  const seen = useRef<Set<string> | null>(null);
  // What the waiting scans looked like at the last poll, so the Check-in
  // page's arrival rows (#221) follow a new scan, a resolved blocker or a
  // cleared arrival without a reload.
  const lastWaiting = useRef<string | null>(null);
  const onCheckInPage = useRef(isCheckIn);
  useEffect(() => {
    onCheckInPage.current = isCheckIn;
  }, [isCheckIn]);
  const listRef = useRef<HTMLUListElement>(null);
  // Arrivals lists only people staff still need to deal with: a repeat scan by
  // someone already checked in gets a toast, then clears itself (#225).
  const pending = waiting.filter((s) => !s.climber.checkedInAt);
  // Closes by itself once nobody is waiting (the button goes too).
  const listOpen = !!listAnchor && pending.length > 0;
  // Something sits where the toasts go. Toasts showing then are dropped, not
  // held back to pop up later: everyone waiting is in Arrivals.
  const covered = listOpen || panelOpen;
  const coveredRef = useRef(covered);
  useEffect(() => {
    coveredRef.current = covered;
  }, [covered]);
  const [wasCovered, setWasCovered] = useState(covered);
  if (covered !== wasCovered) {
    setWasCovered(covered);
    if (covered) setToasts([]);
  }

  useEffect(() => {
    seen.current ??= loadSeen();
    let stopped = false;
    async function poll() {
      if (document.visibilityState !== "visible") return;
      try {
        const scans = await waitingDeskScans();
        if (stopped) return;
        setWaiting(scans);
        const shape = scans
          .map((s) => {
            const r = scanResult(s.climber);
            return `${s.scanId}:${r.ready ? 1 : 0}:${r.alreadyIn ? 1 : 0}`;
          })
          .join(",");
        const changed = lastWaiting.current !== null && shape !== lastWaiting.current;
        lastWaiting.current = shape;
        const fresh = newArrivals(scans, seen.current!);
        if (fresh.length === 0) {
          if (changed && onCheckInPage.current) router.refresh();
          return;
        }
        for (const s of fresh) seen.current!.add(s.scanId);
        saveSeen(seen.current!);
        // No toasts while the panel or the Arrivals list is open: the
        // arrival is in Arrivals, and the sound still plays.
        if (!coveredRef.current) {
          // Keep only the newest few. One pushed out is dropped rather than
          // held back, or it would pop up again late (it's in Arrivals).
          setToasts((t) => [...t, ...fresh.map((s) => s.scanId)].slice(-MAX_TOASTS));
        }
        // One sound per new arrival, spaced out so two arrivals are two sounds:
        // a ding for someone their scan checked in (#273) or who is ready, a
        // buzz for someone who isn't. None for a repeat scan: nothing to do.
        const results = fresh.map((s) => scanResult(s.climber));
        results
          .filter((r) => r.checkedInNow || !r.alreadyIn)
          .forEach((r, i) => playScanSound(r.checkedInNow || r.ready ? "ding" : "buzz", i * 0.6));
        // Their scan saved a check-in: the Check-in page's list of today's
        // visits shows it without a reload.
        if (results.some((r) => r.checkedInNow) || (changed && onCheckInPage.current)) router.refresh();
      } catch {
        // Offline or the server didn't answer: try again on the next tick.
      }
    }
    void poll();
    const id = setInterval(poll, POLL_MS);
    return () => {
      stopped = true;
      clearInterval(id);
    };
  }, [router]);

  // Nobody waiting: forget the list's anchor so the next arrival's toast shows.
  if (listAnchor && pending.length === 0) setListAnchor(null);

  function dismiss(scanId: string) {
    setToasts((t) => t.filter((id) => id !== scanId));
  }

  function open(scan: DeskScan) {
    closeToast(scan);
    setListAnchor(null);
    router.push(`/desk?climber=${scan.climber.id}`);
  }

  // Clearing from Arrivals deals with the scan on every desk, like the old Close.
  function clear(scan: DeskScan) {
    dismiss(scan.scanId);
    setWaiting((w) => w.filter((s) => s.scanId !== scan.scanId));
    // The Clear button just pressed goes away: keep the keyboard in the list,
    // so Tab and Escape still work.
    listRef.current?.focus();
    finishDeskScan(scan.scanId, "closed").catch(() => {});
  }

  // A toast closed (✕ or after 10 seconds). A repeat scan by someone already
  // checked in is then dealt with too, so it doesn't wait anywhere.
  function closeToast(scan: DeskScan) {
    dismiss(scan.scanId);
    if (scan.climber.checkedInAt) finishDeskScan(scan.scanId, "closed").catch(() => {});
  }

  // A toast whose scan was dealt with (checked in here or on another desk) goes.
  // Hidden while the Arrivals list is open: the list already shows everyone,
  // and the toasts would sit on top of it.
  const shown = covered ? [] : toasts
    .map((id) => waiting.find((s) => s.scanId === id))
    .filter((s): s is DeskScan => !!s)
    .slice(-MAX_TOASTS);

  const notices = errors.length > 0 || shown.length > 0 ? (
    <Box
      className={isCheckIn
        ? "flex w-full flex-col gap-2 sm:w-80 sm:self-end"
        : "fixed right-4 top-16 flex w-80 max-w-full flex-col gap-2"}
      sx={isCheckIn ? undefined : { zIndex: (theme) => theme.zIndex.snackbar }}
    >
      {errors.map((error) => (
        <ErrorToast
          key={error.id}
          error={error}
          onTryManual={() => {
            dismissScanError(error.id);
            router.push(`/desk?checkin=${encodeURIComponent(error.text || "1")}`);
          }}
        />
      ))}
      {shown.map((scan) => (
        <ArrivalToast
          key={scan.scanId}
          scan={scan}
          onOpen={() => open(scan)}
          onDismiss={() => closeToast(scan)}
        />
      ))}
    </Box>
  ) : null;

  return (
    <>
      {/* Only while someone is waiting, so there's never a disabled button here. */}
      {pending.length > 0 ? (
        <Button
          variant="outlined"
          color="secondary"
          size="small"
          aria-haspopup="dialog"
          aria-expanded={listOpen}
          onClick={(e) => setListAnchor(e.currentTarget)}
        >
          Arrivals ({pending.length})
        </Button>
      ) : null}
      <Popover
        anchorEl={listAnchor}
        open={listOpen}
        onClose={() => setListAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
      >
        <Box component="ul" ref={listRef} tabIndex={-1} aria-label="Waiting arrivals" className="flex w-80 max-w-full flex-col gap-3 p-3">
          {pending.map((scan) => {
            const result = scanResult(scan.climber);
            return (
              <Box component="li" key={scan.scanId} className="flex items-center gap-3">
                <Avatar alt="">{initials(scan.climber.name)}</Avatar>
                <Box className="flex min-w-0 flex-1 flex-col gap-1">
                  <Typography variant="body">{scan.climber.name}</Typography>
                  <LabelChips labels={scan.climber.labels} max={ARRIVAL_LABELS} />
                  <Typography variant="secondary">{result.reasons[0] ?? result.label}</Typography>
                </Box>
                <Button size="small" variant="outlined" onClick={() => open(scan)}>
                  Open
                </Button>
                <Button size="small" variant="outlined" onClick={() => clear(scan)}>
                  Clear
                </Button>
              </Box>
            );
          })}
        </Box>
      </Popover>

      {isCheckIn ? target && createPortal(notices, target) : notices}
    </>
  );
}

function ArrivalToast({
  scan,
  onOpen,
  onDismiss,
}: {
  scan: DeskScan;
  onOpen: () => void;
  onDismiss: () => void;
}) {
  const result = scanResult(scan.climber);
  const [paused, setPaused] = useState(false);
  // The parent re-renders on every poll with a new onDismiss. Reading it from
  // a ref keeps those re-renders from restarting the 10-second timer.
  const dismissRef = useRef(onDismiss);
  useEffect(() => {
    dismissRef.current = onDismiss;
  });

  // Goes after 10 seconds, but not while the pointer or keyboard is on it.
  useEffect(() => {
    if (paused) return;
    const id = setTimeout(() => dismissRef.current(), TOAST_MS);
    return () => clearTimeout(id);
  }, [paused]);

  return (
    <Paper
      role="status"
      aria-live="polite"
      elevation={6}
      className="flex gap-3 p-3"
      sx={{
        borderLeft: 4,
        // Yellow when something stops them (waiver, membership): staff can sort it out.
        borderColor: result.ready || result.alreadyIn ? "success.main" : "warning.main",
      }}
      // Moving the pointer onto it pauses; a toast that appears under a
      // pointer resting there doesn't, or it would never go.
      onPointerMove={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      {/* No profile photos yet: initials stand in, and the name is always written out. */}
      <Avatar alt="">{initials(scan.climber.name)}</Avatar>
      <Box className="flex min-w-0 flex-1 flex-col gap-1">
        <Typography variant="cardTitle" component="p">
          {scan.climber.name}
        </Typography>
        <LabelChips labels={scan.climber.labels} max={ARRIVAL_LABELS} />
        <Box>
          <StatusPill status={result.ready || result.alreadyIn ? "ok" : "warn"} label={result.label} />
        </Box>
        {result.reasons.map((r) => (
          <Typography key={r} variant="body">
            {r}
          </Typography>
        ))}
        {result.nextStep ? <Typography variant="secondary">{result.nextStep}</Typography> : null}
        <Box className="mt-1">
          <Button size="small" variant="outlined" onClick={onOpen}>
            Open check-in
          </Button>
        </Box>
      </Box>
      <IconButton size="small" aria-label={`Dismiss ${scan.climber.name}`} onClick={onDismiss} className="self-start">
        <span aria-hidden="true">✕</span>
      </IconButton>
    </Paper>
  );
}

// A barcode the desk camera couldn't use (#272): red, one short line, and a way
// to Check in with the same text typed in. Goes after 10 seconds.
function ErrorToast({ error, onTryManual }: { error: ScanError; onTryManual: () => void }) {
  useEffect(() => {
    playScanSound("buzz");
    const id = setTimeout(() => dismissScanError(error.id), TOAST_MS);
    return () => clearTimeout(id);
  }, [error.id]);

  return (
    <Paper
      role="alert"
      elevation={6}
      className="flex gap-3 p-3"
      sx={{ borderLeft: 4, borderColor: "error.main" }}
    >
      <Box className="flex min-w-0 flex-1 flex-col gap-1">
        <Typography variant="cardTitle" component="p">
          Can&apos;t scan
        </Typography>
        <Typography variant="body">{error.message}</Typography>
        <Box className="mt-1">
          <Button size="small" variant="outlined" onClick={onTryManual}>
            Try Manual Check In
          </Button>
        </Box>
      </Box>
      <IconButton size="small" aria-label="Dismiss scan error" onClick={() => dismissScanError(error.id)} className="self-start">
        <span aria-hidden="true">✕</span>
      </IconButton>
    </Paper>
  );
}
