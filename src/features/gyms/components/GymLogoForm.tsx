"use client";

import { useActionState } from "react";
import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import DisabledReason from "@/components/ui/DisabledReason";
import { saveGymLogo, type BrandingState } from "../branding-actions";
import GymBrand from "./GymBrand";

export default function GymLogoForm({ name, logoDataUrl }: { name: string; logoDataUrl: string | null }) {
  const [state, action, pending] = useActionState<BrandingState, FormData>(saveGymLogo, {});
  const save = (
    <Button type="submit" name="intent" value="upload" variant="contained" disabled={pending}>
      {pending ? "Saving..." : logoDataUrl ? "Replace logo" : "Upload logo"}
    </Button>
  );
  const remove = (
    <Button type="submit" name="intent" value="remove" variant="outlined" color="error" disabled={pending}>
      Remove logo
    </Button>
  );
  return (
    <form action={action} className="flex flex-col gap-3">
      <GymBrand name={name} logoDataUrl={logoDataUrl} />
      {!logoDataUrl && <Typography variant="secondary">No logo uploaded. Your gym name still appears on every desk page.</Typography>}
      <TextField
        type="file"
        name="logo"
        label="Gym logo"
        slotProps={{
          inputLabel: { shrink: true },
          htmlInput: { accept: "image/png,image/jpeg,image/webp", "aria-describedby": "logo-help" },
          formHelperText: { id: "logo-help" },
        }}
        helperText="PNG, JPEG or WebP, up to 512 KB. Resized to fit 256 by 256 pixels."
      />
      <div aria-live="polite">
        {state.error && <Alert severity="error">{state.error}</Alert>}
        {state.success && <Alert severity="success">{state.success}</Alert>}
      </div>
      <div className="flex flex-wrap gap-2">
        {pending ? <DisabledReason reason="Saving the gym logo.">{save}</DisabledReason> : save}
        {logoDataUrl && (pending ? <DisabledReason reason="Saving the gym logo.">{remove}</DisabledReason> : remove)}
      </div>
    </form>
  );
}
