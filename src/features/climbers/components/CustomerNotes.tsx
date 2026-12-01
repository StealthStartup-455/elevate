"use client";

import Alert from "@mui/material/Alert";
import Button from "@mui/material/Button";
import Card from "@mui/material/Card";
import CardContent from "@mui/material/CardContent";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useActionState, useState } from "react";
import DisabledReason from "@/components/ui/DisabledReason";
import { formatPhone } from "../phone";
import { MAX_STAFF_NOTES_LENGTH, type CustomerNotesState, type StaffCustomerDetails } from "../profile";
import { saveCustomerNotes } from "../profile-actions";

export default function CustomerNotes({
  climberId, details, onChanged,
}: {
  climberId: string;
  details: StaffCustomerDetails;
  onChanged?: () => Promise<void>;
}) {
  const [dirty, setDirty] = useState(false);
  const [state, action, pending] = useActionState<CustomerNotesState, FormData>(
    async (prev, formData) => {
      const result = await saveCustomerNotes(climberId, prev, formData);
      if (result.status === "success") {
        setDirty(false);
        await onChanged?.();
      }
      return result;
    },
    { status: "idle" },
  );
  const button = <Button type="submit" variant="contained" disabled={pending}>{pending ? "Saving..." : "Save notes"}</Button>;
  return (
    <Card className="shrink-0">
      <CardContent className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <Typography variant="cardTitle">Emergency contact</Typography>
          {details.emergencyContactName && details.emergencyContactPhone ? (
            <>
              <Typography variant="body">{details.emergencyContactName}</Typography>
              <Typography variant="body">{formatPhone(details.emergencyContactPhone)}</Typography>
            </>
          ) : <Typography variant="secondary">No emergency contact provided.</Typography>}
        </div>
        <form
          action={action}
          noValidate
          className="flex flex-col gap-3"
          data-climber-profile-editing={dirty ? "true" : undefined}
          key={JSON.stringify([climberId, state.notes])}
        >
          <Typography variant="cardTitle">Staff notes</Typography>
          <TextField
            name="staffNotes"
            label="Customer notes"
            multiline
            minRows={3}
            fullWidth
            defaultValue={state.notes ?? details.staffNotes}
            onChange={() => setDirty(true)}
            helperText={`Only staff at this gym can see these notes. Maximum ${MAX_STAFF_NOTES_LENGTH.toLocaleString("en-CA")} characters.`}
          />
          {state.message ? <Alert severity={state.status === "success" ? "success" : "error"}>{state.message}</Alert> : null}
          {pending ? <DisabledReason reason="Saving customer notes.">{button}</DisabledReason> : button}
        </form>
      </CardContent>
    </Card>
  );
}
