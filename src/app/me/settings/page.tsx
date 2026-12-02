import Typography from "@mui/material/Typography";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import ClimberCard from "@/components/climber/ClimberCard";
import LinkArrow from "@/components/ui/LinkArrow";
import AccountSettingsForm from "@/features/climbers/components/AccountSettingsForm";
import { getAccountProfile } from "@/features/climbers/profile-queries";
import LogoutButton from "@/features/auth/components/LogoutButton";

export default function AccountSettingsPage() {
  return (
    <div className="flex flex-col gap-4">
      <Typography variant="pageTitle">Account settings</Typography>
      <Suspense fallback={<Typography variant="secondary">Loading account settings…</Typography>}>
        <Settings />
      </Suspense>
      <LinkArrow href="/me/membership">Back to membership</LinkArrow>
    </div>
  );
}

async function Settings() {
  await connection();
  const profile = await getAccountProfile();
  if (!profile) redirect("/login");
  return (
    <>
      <ClimberCard title="Your details">
        <AccountSettingsForm profile={profile} />
      </ClimberCard>
      <LogoutButton />
    </>
  );
}
