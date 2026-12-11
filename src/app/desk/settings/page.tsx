import { Suspense } from "react";
import Alert from "@mui/material/Alert";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import PageFrame from "@/components/ui/PageFrame";
import { getDeskBranding } from "@/features/gyms/branding";
import GymLogoForm from "@/features/gyms/components/GymLogoForm";

export default function SettingsPage() {
  return (
    <PageFrame width="narrow" title="Gym settings">
      <Suspense fallback={<Typography variant="body">Loading gym settings...</Typography>}>
        <GymSettings />
      </Suspense>
    </PageFrame>
  );
}

async function GymSettings() {
  const gym = await getDeskBranding();
  if (!gym.canEdit) return <Alert severity="info">Only managers and owners can change gym settings.</Alert>;
  return (
    <Card>
      <CardContent className="flex flex-col gap-3">
        <Typography variant="cardTitle">Gym logo</Typography>
        <Typography variant="secondary">Your logo and gym name appear throughout the front-desk dashboard.</Typography>
        <GymLogoForm name={gym.name} logoDataUrl={gym.logoDataUrl} />
      </CardContent>
    </Card>
  );
}
