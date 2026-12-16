"use client";

import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Link from "@mui/material/Link";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import NextLink from "next/link";
import { useId, useRef, useState, useTransition } from "react";
import DisabledReason from "@/components/ui/DisabledReason";
import StatusPill from "@/components/ui/StatusPill";
import { useBackdropClose } from "@/components/ui/useBackdropClose";
import { useDeskDialogOpen } from "@/features/check-ins/desk-dialogs";
import { formatDate } from "@/features/climbers/format";
import {
  addClassAttendee,
  findClassAttendeeCandidates,
  removeClassAttendee,
  type CalendarResult,
  type ClassAttendeeCandidate,
} from "../../actions";
import type { DeskCalendarItem } from "../../desk-calendar";

const OFFLINE = "Couldn't reach the server. Check the connection and try again.";

// Open class (#267): from a class on the desk calendar, see who is signed up,
// add someone (search a climber) and remove someone. Desk staff and managers
// can; editing the class itself (time, places, who teaches) is not here. The
// list comes from the calendar's own data, which refreshes after every change,
// so what shows is always what is saved.
export default function ClassAttendees({ item, compact = false }: { item: DeskCalendarItem; compact?: boolean }) {
  const { classInfo } = item;
  const [open, setOpen] = useState(false);
  // Hold the scan popup while the class is open (#92, #127).
  useDeskDialogOpen(open);
  const titleId = useId();
  const onClose = useBackdropClose(open, () => setOpen(false));
  if (!classInfo || item.kind !== "class") return null;

  return (
    <>
      <Button
        variant="outlined"
        size="small"
        onClick={() => setOpen(true)}
        aria-label={`Open class: ${item.title}`}
        sx={compact ? { flexShrink: 0, whiteSpace: "nowrap", py: 0, minHeight: 0 } : undefined}
      >
        Open class
      </Button>
      {open ? (
        <Dialog open onClose={onClose} fullWidth maxWidth="sm" aria-labelledby={titleId}>
          <DialogTitle id={titleId}>{item.title}</DialogTitle>
          <DialogContent className="flex flex-col gap-3">
            <Attendees item={item} />
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setOpen(false)}>Done</Button>
          </DialogActions>
        </Dialog>
      ) : null}
    </>
  );
}

function Attendees({ item }: { item: DeskCalendarItem }) {
  const { classInfo } = item;
  const [error, setError] = useState<string | null>(null);
  // Which climber's change is in flight, so only that row's button waits.
  const [busyId, setBusyId] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  if (!classInfo) return null;
  const signedUp = new Set(classInfo.signedUp.map((s) => s.climberId));
  const full = classInfo.signedUp.length >= classInfo.capacity;

  function change(climberId: string, run: () => Promise<CalendarResult>, done?: () => void) {
    setError(null);
    setBusyId(climberId);
    startTransition(async () => {
      try {
        const result = await run();
        if (result.ok) done?.();
        else setError(result.message);
      } catch {
        setError(OFFLINE);
      } finally {
        setBusyId(null);
      }
    });
  }

  return (
    <>
      <Typography variant="secondary">
        {item.time}
        {classInfo.instructor ? ` · with ${classInfo.instructor}` : ""}
      </Typography>
      <div className="flex flex-wrap items-center gap-2">
        <Typography variant="body">
          {classInfo.signedUp.length} of {classInfo.capacity} places taken
        </Typography>
        {item.canceled ? <StatusPill status="bad" label="Canceled" /> : full ? <StatusPill status="warn" label="Full" /> : null}
      </div>
      {error ? <Alert severity="error">{error}</Alert> : null}

      {classInfo.signedUp.length === 0 ? (
        <Typography variant="secondary">Nobody is signed up yet.</Typography>
      ) : (
        <ul aria-label={`Signed up for ${item.title}`} className="flex flex-col divide-y divide-line">
          {classInfo.signedUp.map((s) => (
            <li key={s.climberId} className="flex items-center justify-between gap-2 py-1">
              <Link component={NextLink} href={`/desk/customers/${s.climberId}`}>
                {s.name}
              </Link>
              {item.canceled ? null : (
                <Button
                  variant="outlined"
                  color="error"
                  size="small"
                  loading={pending && busyId === s.climberId}
                  disabled={pending}
                  aria-label={`Remove ${s.name} from ${item.title}`}
                  onClick={() => change(s.climberId, () => removeClassAttendee(item.id, s.climberId))}
                >
                  Remove
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}

      {item.canceled ? (
        <Typography variant="secondary">This class was canceled, so nobody can be added.</Typography>
      ) : (
        <AddAttendee
          classId={item.id}
          signedUp={signedUp}
          full={full}
          disabled={pending}
          busyId={pending ? busyId : null}
          onAdd={(candidate, done) => change(candidate.id, () => addClassAttendee(item.id, candidate.id), done)}
        />
      )}
    </>
  );
}

function AddAttendee({
  classId,
  signedUp,
  full,
  disabled,
  busyId,
  onAdd,
}: {
  classId: string;
  signedUp: Set<string>;
  full: boolean;
  disabled: boolean;
  busyId: string | null;
  onAdd: (candidate: ClassAttendeeCandidate, done: () => void) => void;
}) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<ClassAttendeeCandidate[]>([]);
  const [searched, setSearched] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const [, startSearch] = useTransition();
  // Only the newest search may show its results.
  const latest = useRef(0);

  function search(value: string) {
    setQuery(value);
    const request = ++latest.current;
    if (value.trim() === "") {
      setResults([]);
      setSearched(false);
      return;
    }
    startSearch(async () => {
      try {
        const found = await findClassAttendeeCandidates(value);
        if (request !== latest.current) return;
        setResults(found);
        setSearched(true);
        setSearchError(false);
      } catch {
        if (request === latest.current) setSearchError(true);
      }
    });
  }

  return (
    <div className="flex flex-col gap-2" data-class={classId}>
      <TextField
        type="search"
        label="Add attendee"
        placeholder="Name or phone"
        value={query}
        onChange={(e) => search(e.target.value)}
        slotProps={{ htmlInput: { autoComplete: "off" } }}
      />
      {searchError ? <Alert severity="error">{OFFLINE}</Alert> : null}
      {searched && results.length === 0 ? <Typography variant="secondary">No climbers match.</Typography> : null}
      {results.length > 0 ? (
        <ul aria-label="Matching climbers" className="flex flex-col divide-y divide-line">
          {results.map((c) => {
            const already = signedUp.has(c.id);
            return (
              <li key={c.id} className="flex items-center justify-between gap-2 py-1">
                <div className="flex min-w-0 flex-col">
                  <Typography variant="body" sx={{ overflowWrap: "anywhere" }}>
                    {c.name}
                  </Typography>
                  <Typography variant="secondary">
                    {[c.phone, `Born ${formatDate(c.dateOfBirth, true)}`].filter(Boolean).join(" · ")}
                  </Typography>
                </div>
                {already ? (
                  <StatusPill status="ok" label="Signed up" />
                ) : full ? (
                  <DisabledReason reason="The class is full.">
                    <Button variant="outlined" size="small" disabled aria-label={`Add ${c.name}`}>
                      Add
                    </Button>
                  </DisabledReason>
                ) : (
                  <Button
                    variant="outlined"
                    size="small"
                    loading={busyId === c.id}
                    disabled={disabled}
                    aria-label={`Add ${c.name}`}
                    onClick={() => onAdd(c, () => search(""))}
                  >
                    Add
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
