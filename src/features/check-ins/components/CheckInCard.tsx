import Typography from "@mui/material/Typography";
import ClimberCard from "@/components/climber/ClimberCard";
import ClimberLink from "@/components/climber/ClimberLink";
import ExploreInvite from "@/components/climber/ExploreInvite";
import { SunIcon } from "@/components/climber/icons";
import StatusPill from "@/components/ui/StatusPill";
import { getSessionClimberId } from "@/features/auth/queries";
import ClimberBarcode from "@/features/climbers/components/ClimberBarcode";
import { getMyMembership, hasJoinedGym, type Membership } from "@/features/climbers/queries";
import { isOnlinePurchaseEnabled } from "@/features/purchase/queries";
import ScanButton from "./ScanButton";

// What gets them in today, as the desk sees it: a membership, else a day pass, else a punch card.
function passPill(m: Membership): { status: "ok" | "warn" | "bad"; label: string } {
  if (m.status === "active") return { status: "ok", label: "Membership active" };
  if (m.hasDayPass) return { status: "ok", label: "Day pass today" };
  if (m.punchesLeft > 0) return { status: "ok", label: `Punch card · ${m.punchesLeft} left` };
  if (m.status === "paused") return { status: "warn", label: "Membership paused" };
  if (m.status === "expired") return { status: "bad", label: "Membership expired" };
  return { status: "bad", label: "No membership" };
}

const WAIVER_PILL = {
  valid: { status: "ok", label: "Waiver signed" },
  expired: { status: "bad", label: "Waiver expired" },
  missing: { status: "bad", label: "No waiver" },
} as const;

// The Check in tab: the code the desk scans, big, with who it belongs to and whether they're
// set to climb. The desk sorts out anything missing when they scan, so nothing here blocks it.
// Under the code, what happened to their latest scan (ScanButton).
export default async function CheckInCard() {
  // Signed in, but still a demo sign-up that hasn't joined a gym yet (#301):
  // there's no code to show, so don't claim "No membership / No waiver" at a
  // gym they don't belong to.
  const climberId = await getSessionClimberId();
  if (climberId && !(await hasJoinedGym(climberId))) {
    return <ExploreInvite message="Join a gym to get your check-in code." />;
  }

  const [membership, canBuyInApp] = await Promise.all([getMyMembership(), isOnlinePurchaseEnabled()]);
  const pass = passPill(membership);

  return (
    <>
      <ClimberCard label="Your check-in code">
        <div className="flex flex-col items-center gap-4 text-center">
          {membership.studentId ? (
            <ClimberBarcode value={membership.studentId} width={300} />
          ) : (
            <Typography variant="secondary">
              You don&apos;t have a student ID on file, so there is no barcode. Tell the front desk your name or phone number.
            </Typography>
          )}
          <div className="flex flex-col gap-1">
            <Typography variant="cardTitle" component="p" sx={{ fontSize: "1.375rem" }}>
              {membership.firstName} {membership.lastName}
            </Typography>
            {membership.studentId ? (
              <Typography variant="body" sx={{ fontFamily: "var(--font-plex-mono)", letterSpacing: "0.06em", color: "text.secondary" }}>
                {membership.studentId}
              </Typography>
            ) : null}
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <StatusPill status={pass.status} label={pass.label} />
            <StatusPill {...WAIVER_PILL[membership.waiverStatus]} />
          </div>
          {membership.waiverStatus !== "valid" ? (
            <ClimberLink href="/me/waiver?next=/me/check-in">Sign the waiver</ClimberLink>
          ) : null}
        </div>
      </ClimberCard>

      {/* The result of their latest scan, right under the code (#224). */}
      <ScanButton canBuyInApp={canBuyInApp} />

      <div className="flex items-center gap-3 px-1">
        <Typography component="span" sx={{ color: "text.secondary", display: "flex" }}>
          <SunIcon />
        </Typography>
        <Typography variant="secondary">Turn your screen brightness up if the scanner has trouble reading it.</Typography>
      </div>
    </>
  );
}
