import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import LinkArrow from "@/components/ui/LinkArrow";
import StatusPill from "@/components/ui/StatusPill";
import { isDemoMode } from "@/features/auth/demo-mode";
import { getSessionClimberId } from "@/features/auth/queries";
import LinkButton from "@/features/climbers/components/LinkButton";
import { getClimber, hasJoinedGym } from "@/features/climbers/queries";

export default function RegistrationPage() {
  return (
    <Suspense fallback={<Typography variant="secondary">Loading registration…</Typography>}>
      <RegistrationDetails />
    </Suspense>
  );
}

async function RegistrationDetails() {
  // The gym-scoped customer read includes Prisma timestamps, so defer it
  // until a request arrives under cache components.
  await connection();
  const climberId = await getSessionClimberId();
  if (!climberId) redirect("/me/explore");
  const climber = await getClimber(climberId);
  if (!climber || !(await hasJoinedGym(climber.id))) redirect("/me/explore");
  const waiverSigned = climber.waiverStatus === "valid";
  const waiverExpired = climber.waiverStatus === "expired";

  return (
    <>
      <Typography variant="pageTitle">You&apos;re registered</Typography>
      <Card>
        <CardContent className="flex flex-col items-start gap-3">
          <StatusPill status="ok" label="Gym joined" />
          <Typography variant="body">
            Welcome, {climber.firstName}. {waiverSigned
              ? "Your waiver is signed."
              : waiverExpired
                ? "You need a current waiver before you climb."
                : "Sign the waiver to finish getting ready to climb."}
          </Typography>
          {isDemoMode() && (
            <Typography variant="secondary">
              Your demo login: <span className="font-mono">{climber.username}</span>. Type it in the Email box;
              the password is the same.
            </Typography>
          )}
          {!waiverSigned && (
            <LinkButton href="/me/waiver?next=/me" size="large">
              {waiverExpired ? "Renew waiver" : "Sign waiver"}
            </LinkButton>
          )}
          <LinkArrow href="/me">Go to dashboard</LinkArrow>
        </CardContent>
      </Card>
    </>
  );
}
