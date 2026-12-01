import Typography from "@mui/material/Typography";
import ClimberCard from "@/components/climber/ClimberCard";
import ClimberLink from "@/components/climber/ClimberLink";
import IconTile from "@/components/climber/IconTile";
import { WaiverIcon } from "@/components/climber/icons";
import { getSessionClimberId } from "@/features/auth/queries";
import { formatDate } from "@/features/climbers/format";
import LinkButton from "@/features/climbers/components/LinkButton";
import { getWaiverStatus } from "../queries";

// The waiver on the Membership tab: signed and until when, with a link to read it, or the way
// to sign one. Signing comes back here (`next`).
export default async function WaiverCard() {
  const climberId = await getSessionClimberId();
  const waiver: Awaited<ReturnType<typeof getWaiverStatus>> = climberId
    ? await getWaiverStatus(climberId)
    : { status: "missing" };
  const valid = waiver.status === "valid";
  // Running out within a week (#198): say when, and offer to renew it now.
  const renewWhen = valid ? waiver.expiresWhen : undefined;

  return (
    <ClimberCard label="Waiver" testId="waiver-card">
      <div className="flex items-center gap-3">
        <IconTile tone={renewWhen ? "warn" : valid ? "ok" : "bad"}>
          <WaiverIcon />
        </IconTile>
        <div className="flex min-w-0 flex-1 flex-col">
          <Typography variant="body" sx={{ fontWeight: 700 }}>
            {renewWhen
              ? `Waiver runs out ${renewWhen}`
              : valid
                ? "Waiver signed"
                : waiver.status === "expired"
                  ? "Waiver expired"
                  : "No waiver on file"}
          </Typography>
          <Typography variant="secondary">
            {renewWhen
              ? "Renew it now so you're not held up at the desk."
              : valid && waiver.expiresOn
                ? `Good until ${formatDate(waiver.expiresOn, true)}`
                : "Sign it before you climb."}
          </Typography>
        </div>
        {valid && waiver.waiverId ? <ClimberLink href={`/me/waiver/${waiver.waiverId}`}>View</ClimberLink> : null}
      </div>
      {valid && !renewWhen ? null : (
        <LinkButton href="/me/waiver?next=/me/membership" fullWidth>
          {renewWhen ? "Renew the waiver" : waiver.status === "expired" ? "Sign the waiver again" : "Sign the waiver"}
        </LinkButton>
      )}
    </ClimberCard>
  );
}
