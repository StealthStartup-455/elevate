import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import Typography from "@mui/material/Typography";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { completeCustomerProfile } from "@/features/auth/actions";
import { getCurrentUser } from "@/features/auth/queries";
import { getDemoClimberId } from "@/features/auth/session";
import ClimberForm from "@/features/climbers/components/ClimberForm";

export default function CustomerProfilePage() {
  return (
    <Suspense fallback={<Typography variant="secondary">Loading profile…</Typography>}>
      <ProfileSetup />
    </Suspense>
  );
}

async function ProfileSetup() {
  await connection();
  if (await getDemoClimberId()) redirect("/me/settings");
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (user.customerProfile) redirect("/me/settings");

  return (
    <>
      <Typography variant="pageTitle">Complete your profile</Typography>
      <Card>
        <CardContent className="flex flex-col gap-3">
          <Typography variant="body">
            Add your details before joining a gym. You only need to do this once.
          </Typography>
          <ClimberForm action={completeCustomerProfile} submitLabel="Save profile" />
        </CardContent>
      </Card>
    </>
  );
}
