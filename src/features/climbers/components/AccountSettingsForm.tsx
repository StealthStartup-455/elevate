"use client";

import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useActionState } from "react";
import DisabledReason from "@/components/ui/DisabledReason";
import { formatPhone } from "../phone";
import type { AccountProfile, AccountProfileState } from "../profile";
import { updateAccountProfile } from "../profile-actions";
import EmergencyContactFields from "./EmergencyContactFields";

export default function AccountSettingsForm({ profile }: { profile: AccountProfile }) {
  const [state, action, pending] = useActionState<AccountProfileState, FormData>(
    updateAccountProfile, { status: "idle" },
  );
  const values = state.values ?? profile;
  const button = (
    <Button type="submit" variant="contained" disabled={pending}>
      {pending ? "Saving…" : "Save account settings"}
    </Button>
  );
  return (
    <form action={action} noValidate className="flex flex-col gap-3" key={JSON.stringify(values)}>
      <Typography variant="secondary">
        Your name, phone and emergency contact are shared across the gyms you join.
      </Typography>
      {([
        ["firstName", "First name", "given-name"],
        ["lastName", "Last name", "family-name"],
        ["phone", "Phone number", "tel"],
      ] as const).map(([name, label, autoComplete]) => (
        <TextField
          key={name}
          name={name}
          label={label}
          autoComplete={autoComplete}
          type={name === "phone" ? "tel" : "text"}
          required
          fullWidth
          defaultValue={name === "phone" ? formatPhone(values.phone) : values[name]}
          error={Boolean(state.errors?.[name])}
          helperText={state.errors?.[name]}
        />
      ))}
      <EmergencyContactFields values={values} errors={state.errors} />
      {state.message ? <Alert severity={state.status === "success" ? "success" : "error"}>{state.message}</Alert> : null}
      {pending ? <DisabledReason reason="Saving your account settings.">{button}</DisabledReason> : button}
    </form>
  );
}
