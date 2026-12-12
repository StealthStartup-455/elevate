import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import { Suspense } from "react";
import PageFrame from "@/components/ui/PageFrame";
import ClimberTable from "@/features/climbers/components/ClimberTable";
import LinkButton from "@/features/climbers/components/LinkButton";
import { listClimbers } from "@/features/climbers/queries";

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
          }))}
        />
      </CardContent>
    </Card>
  );
}
