import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import PageFrame from "@/components/ui/PageFrame";
import { createClimberAtDesk } from "@/features/climbers/actions";
import ClimberForm from "@/features/climbers/components/ClimberForm";
import CustomersBackLink from "@/features/climbers/components/CustomersBackLink";

export default function NewClimberPage({ searchParams }: PageProps<"/desk/customers/new">) {
  return (
    <PageFrame width="narrow" title="New customer" back={<CustomersBackLink searchParams={searchParams} />}>
      <Card variant="outlined" sx={{ width: "100%", borderRadius: 3 }}>
        <CardContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 5 }}>
            Same form a new customer fills in on /join.
          </Typography>
          <ClimberForm action={createClimberAtDesk} submitLabel="Create account" />
        </CardContent>
      </Card>
    </PageFrame>
  );
}
