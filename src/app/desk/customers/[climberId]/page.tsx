import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import PageFrame, { PageHeader } from "@/components/ui/PageFrame";
import StatusPill, { type Status } from "@/components/ui/StatusPill";
import { isManager, requireStaff } from "@/features/auth/staff";
import CustomersBackLink from "@/features/climbers/components/CustomersBackLink";
import ClimberDetails from "@/features/climbers/components/ClimberDetails";
import DeskWaiverPanel from "@/features/climbers/components/DeskWaiverPanel";
import LinkButton from "@/features/climbers/components/LinkButton";
import RemoveClimber from "@/features/climbers/components/RemoveClimber";
import RevokeMembership from "@/features/climbers/components/RevokeMembership";
import WaiverStep from "@/features/climbers/components/WaiverStep";
import { membershipDateLine, revokedLine } from "@/features/climbers/format";
import { getClimber } from "@/features/climbers/queries";
import { getStaffCustomerDetails } from "@/features/climbers/profile-queries";
import CustomerNotes from "@/features/climbers/components/CustomerNotes";
import type { MembershipStatus } from "@/features/climbers/types";
import ClimberLabels from "@/features/labels/components/ClimberLabels";
import { getClimberLabels } from "@/features/labels/queries";
import { getMembershipRevoke } from "@/features/pos/revoke";
import { getGymById } from "@/lib/gym";
import { getStaffWaiverPanel } from "@/features/waivers/queries";

const MEMBERSHIP: Record<MembershipStatus, { status: Status; label: string }> = {
  active: { status: "ok", label: "Active" },
  paused: { status: "warn", label: "Paused" },
  expired: { status: "bad", label: "Expired" },
  none: { status: "neutral", label: "No membership" },
};

export default function ClimberPage({
  params,
  searchParams,
}: PageProps<"/desk/customers/[climberId]">) {
  // One back link for the loading header and the loaded one.
  const back = <CustomersBackLink searchParams={searchParams} />;
  return (
    <PageFrame width="narrow">
      <Suspense
        fallback={
          <>
            <PageHeader title="Customer" back={back} />
            <Typography variant="secondary">Loading…</Typography>
          </>
        }
      >
        <ClimberCard params={params} searchParams={searchParams} back={back} />
      </Suspense>
    </PageFrame>
  );
}

async function ClimberCard({
  params,
  searchParams,
  back,
}: Pick<PageProps<"/desk/customers/[climberId]">, "params" | "searchParams"> & { back: ReactNode }) {
  const { climberId } = await params;
  // ?added=1: staff just created this climber at the desk (#88).
  const query = await searchParams;
  const justAdded = query.added === "1";
  // ?edit=1: opened from the climber table's Edit link (#89).
  const startEditing = query.edit === "1";
  // getClimber is shared with /me, so it doesn't check for staff itself.
  // connection() first: the Supabase check reads the clock.
  await connection();
  await requireStaff();
  const climber = await getClimber(climberId);
  if (!climber) notFound();
  const [waiver, gym, labels, manager, customerDetails] = await Promise.all([
    getStaffWaiverPanel(climber.id),
    getGymById(climber.gymId),
    // Staff only (#157), so not on Climber, which /me reads too.
    getClimberLabels(climber.id),
    isManager(),
    getStaffCustomerDetails(climber.id),
  ]);
  // Revoking is for managers and owners (#254); desk staff don't see the button.
  const canRevoke = manager && (climber.membershipStatus === "active" || climber.membershipStatus === "paused");
  // Why it was revoked, for staff only (#241); getClimber leaves it out because /me reads it too.
  const revoked = gym ? await getMembershipRevoke(gym, climber) : null;
  const membership = MEMBERSHIP[climber.membershipStatus];
  const membershipLine = revoked
    ? revokedLine(revoked)
    : membershipDateLine(climber.membershipStatus, climber.membershipRenewsOn, climber.membershipRecurring);

  return (
    <>
    <PageHeader
      title={`${climber.firstName} ${climber.lastName}`}
      back={back}
      actions={
        // Straight to the POS with this climber picked (#148).
        <LinkButton href={`/desk/pos?climber=${climber.id}`} variant="outlined" color="error">
          Open in POS
        </LinkButton>
      }
    />
    <Card variant="outlined" sx={{ width: "100%", borderRadius: 3 }}>
      <CardContent>
        {justAdded ? (
          <Alert severity="success" sx={{ mb: 4 }}>
            Climber added.
            {climber.waiverStatus !== "valid" ? " Next, their waiver." : null}
          </Alert>
        ) : null}
        <Typography variant="secondary">
          Username{" "}
          <Box component="span" sx={{ fontFamily: "var(--font-mono)", color: "text.primary" }}>
            {climber.username}
          </Box>
        </Typography>

        <Box sx={{ mt: 4 }}>
          <ClimberDetails
            // Remount with fresh details when the climber changes.
            key={climber.id}
            climberId={climber.id}
            startEditing={startEditing}
            details={{
              firstName: climber.firstName,
              lastName: climber.lastName,
              studentId: climber.studentId ?? "",
              phone: climber.phone,
              email: climber.email,
              dateOfBirth: climber.dateOfBirth,
            }}
          >
            <div className="flex flex-col gap-3">
              <DeskWaiverPanel waiver={waiver} climberId={climber.id} />
              <div className="flex flex-wrap items-center gap-3">
                <Typography variant="secondary">Membership</Typography>
                <StatusPill status={membership.status} label={membership.label} />
                {membershipLine ? (
                  // No date while paused (#124); "Runs until" for a one-off plan (#132).
                  <Typography
                    variant="secondary"
                    color={climber.membershipStatus === "expired" ? "error" : undefined}
                  >
                    {membershipLine}
                  </Typography>
                ) : null}
              </div>
              {canRevoke ? (
                <RevokeMembership
                  key={`revoke-${climber.id}`}
                  climberId={climber.id}
                  climberName={`${climber.firstName} ${climber.lastName}`}
                />
              ) : null}
              <ClimberLabels climberId={climber.id} labels={labels ?? []} />
            </div>
            {climber.waiverStatus !== "valid" ? (
              <WaiverStep
                climberId={climber.id}
                laterHref={justAdded ? "/desk/customers" : undefined}
              />
            ) : null}
          </ClimberDetails>
        </Box>

        <Box sx={{ mt: 6 }}>
          <RemoveClimber
            key={`remove-${climber.id}`}
            climberId={climber.id}
            climberName={`${climber.firstName} ${climber.lastName}`}
          />
        </Box>
      </CardContent>
    </Card>
    {customerDetails ? <CustomerNotes key={climber.id} climberId={climber.id} details={customerDetails} /> : null}
    </>
  );
}
