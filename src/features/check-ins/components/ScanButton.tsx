"use client";

import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Typography from "@mui/material/Typography";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import ClimberCard from "@/components/climber/ClimberCard";
import ClimberLink from "@/components/climber/ClimberLink";
import StatusPill from "@/components/ui/StatusPill";
import { myCheckIn, recordScan } from "../actions";
import { blockText, type ClimberCheckIn } from "../climber-result";

// The Check in tab's result card and Simulate scan button (#224).
//
// The phone shows what the server saved, never a guess: "Sent to the desk"
// while a scan waits for staff, what's in the way when a check-in can't
// happen, and "You're checked in" only once a check-in is saved. It asks the
// server every few seconds while the tab is open, so a scan of the barcode by
// the desk's camera, or staff checking them in, shows here too.
//
// Simulate scan is demo only: it stands in for the desk's scanner reading this
// climber's code, and says so (#94).
const PROCESSING_MS = 3000;
const POLL_MS = 4000;

type Failed = "scan" | "poll" | null;

export default function ScanButton({ canBuyInApp }: { canBuyInApp: boolean }) {
  const router = useRouter();
  const [result, setResult] = useState<ClimberCheckIn>({ state: "none" });
  const [scanning, setScanning] = useState(false);
  // A connection problem, kept apart from the result: the last answer stays
  // on screen, and Try again repeats what failed (#130).
  const [failed, setFailed] = useState<Failed>(null);
  const scanningRef = useRef(false);
  const lastKey = useRef<string | null>(null);

  // A new answer from the server. The tab's pills (waiver, punches left) come
  // from the server too, so they're refreshed whenever the answer changes.
  const show = useCallback(
    (next: ClimberCheckIn) => {
      setResult(next);
      const key = JSON.stringify(next);
      if (lastKey.current !== null && lastKey.current !== key) router.refresh();
      lastKey.current = key;
    },
    [router],
  );

  const poll = useCallback(async () => {
    if (scanningRef.current) return;
    try {
      const next = await myCheckIn();
      if (scanningRef.current) return;
      show(next);
      setFailed((f) => (f === "poll" ? null : f));
    } catch {
      setFailed((f) => f ?? "poll");
    }
  }, [show]);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const loop = async () => {
      if (document.visibilityState === "visible") await poll();
      if (!stopped) timer = setTimeout(loop, POLL_MS);
    };
    void loop();
    const onVisible = () => {
      if (document.visibilityState === "visible") void poll();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [poll]);

  const scan = useCallback(async () => {
    scanningRef.current = true;
    setScanning(true);
    setFailed(null);
    // The spinner shows for 3 seconds, like a scanner reading the code.
    await new Promise((resolve) => setTimeout(resolve, PROCESSING_MS));
    try {
      show(await recordScan());
    } catch {
      // Offline or the server didn't answer: say so, and keep the screen as
      // it was (#130). The scan may still have been saved before the answer
      // was lost, so the phone says it couldn't confirm, not that it failed. A retry can't check them in twice: the server refuses
      // a second check-in within two hours.
      setFailed("scan");
    } finally {
      scanningRef.current = false;
      setScanning(false);
    }
  }, [show]);

  return (
    <>
      <div role="status" aria-label="Check-in result" className="flex flex-col gap-3">
        {failed ? (
          <Alert
            severity="warning"
            action={
              <Button variant="outlined" color="inherit" size="small" onClick={() => (failed === "scan" ? scan() : poll())}>
                Try again
              </Button>
            }
          >
            {failed === "scan"
              ? "Couldn't reach the gym, so we couldn't confirm your scan. Check your connection and try again."
              : "Couldn't reach the gym to check your status. Check your connection and try again."}
          </Alert>
        ) : null}
        <Result result={result} canBuyInApp={canBuyInApp} />
      </div>

      <Button variant="contained" size="large" fullWidth onClick={scan} disabled={scanning}>
        {scanning ? <CircularProgress size={22} color="inherit" aria-label="Processing" /> : "Simulate scan"}
      </Button>
      <Typography variant="secondary" component="p" sx={{ mt: -2, textAlign: "center" }}>
        Demo only: at the gym, the desk scans your code.
      </Typography>
    </>
  );
}

function Result({ result, canBuyInApp }: { result: ClimberCheckIn; canBuyInApp: boolean }) {
  switch (result.state) {
    case "none":
      return null;
    case "checked_in":
      return (
        <ResultCard pill={{ status: "ok", label: "Checked in" }} title="You're checked in">
          <Typography variant="body">At {result.at}. Have a good climb!</Typography>
        </ResultCard>
      );
    case "already_in":
      return (
        <ResultCard pill={{ status: "ok", label: "Checked in" }} title="You're already checked in">
          <Typography variant="body">
            Since {result.at}. Scanning again doesn&apos;t use another visit.
          </Typography>
        </ResultCard>
      );
    case "waiting":
      // "Sent", not "the desk can see you": the phone can't know whether
      // staff have looked yet (#127).
      return (
        <ResultCard pill={{ status: "warn", label: "Waiting for staff" }} title="Sent to the desk">
          <Typography variant="body">You&apos;re not checked in yet. Front desk staff will check you in.</Typography>
        </ResultCard>
      );
    case "blocked":
      return (
        <ResultCard pill={{ status: "bad", label: "Not checked in" }} title="Can't check you in yet">
          {result.reasons.map((block) => {
            const text = blockText(block, canBuyInApp);
            return (
              <div key={block} className="flex flex-col gap-1">
                <Alert severity="error">
                  <strong>{text.reason}</strong> {text.next}
                </Alert>
                {text.link ? <ClimberLink href={text.link.href}>{text.link.label}</ClimberLink> : null}
              </div>
            );
          })}
          <Typography variant="secondary">
            The desk has your scan. Once this is sorted, they&apos;ll check you in, or scan again.
          </Typography>
        </ResultCard>
      );
    case "cleared":
      return (
        <ResultCard pill={{ status: "bad", label: "Not checked in" }} title="The desk closed your scan">
          <Typography variant="body">You&apos;re not checked in. Ask the front desk staff, or scan again.</Typography>
        </ResultCard>
      );
    case "signed_out":
      return (
        <ResultCard pill={{ status: "bad", label: "Not checked in" }} title="We couldn't find your account">
          <Typography variant="body">Log in again, then scan once more.</Typography>
          <ClimberLink href="/login">Log in</ClimberLink>
        </ResultCard>
      );
  }
}

function ResultCard({
  pill,
  title,
  children,
}: {
  pill: { status: "ok" | "warn" | "bad"; label: string };
  title: string;
  children: React.ReactNode;
}) {
  return (
    <ClimberCard label={title} testId="check-in-result">
      <div className="flex flex-col items-start gap-2">
        <StatusPill status={pill.status} label={pill.label} />
        <Typography variant="cardTitle" component="h2">
          {title}
        </Typography>
      </div>
      {children}
    </ClimberCard>
  );
}
