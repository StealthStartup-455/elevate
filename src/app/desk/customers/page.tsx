import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import { Suspense } from "react";
import PageFrame from "@/components/ui/PageFrame";
import ClimberTable from "@/features/climbers/components/ClimberTable";
import LinkButton from "@/features/climbers/components/LinkButton";
import { membershipCell } from "@/features/climbers/membership-cell";
import { listClimbers } from "@/features/climbers/queries";
import { getStaffContext } from "@/features/auth/staff";
import { getRevokedClimberIds } from "@/features/pos/revoke";

export default function ClimbersPage() {
  return (
    <PageFrame title="Customers" actions={<LinkButton href="/desk/customers/new">Add customer</LinkButton>}>
      <Suspense fallback={<Typography variant="secondary">Loading customers…</Typography>}>
        <ClimberList />
      </Suspense>
    </PageFrame>
  );
}

async function ClimberList() {
  const climbers = await listClimbers();
  // An ended membership staff revoked says "Revoked", not "Expired" (#241, #257).
  const staff = await getStaffContext();
  const revoked = staff
    ? await getRevokedClimberIds(
        staff.gymId,
        climbers.filter((c) => c.membershipStatus === "expired").map((c) => c.id),
      )
    : new Set<string>();

  return (
    <Card variant="outlined" sx={{ borderRadius: 3 }}>
      <CardContent>
        <Typography variant="cardTitle" sx={{ mb: 3 }}>
          All customers
        </Typography>
        <ClimberTable
          rows={climbers.map((c) => ({
            id: c.id,
            name: `${c.firstName} ${c.lastName}`,
            phone: c.phone,
            dateOfBirth: c.dateOfBirth,
            waiverStatus: c.waiverStatus,
            membership: membershipCell(
              c.membershipStatus,
              c.membershipRenewsOn,
              c.membershipRecurring,
              revoked.has(c.id),
            ),
          }))}
        />
      </CardContent>
    </Card>
  );
}
