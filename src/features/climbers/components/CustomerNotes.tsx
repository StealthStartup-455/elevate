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
import { MAX_STAFF_NOTES_LENGTH, type CustomerNotesState, type EmergencyContactState, type StaffCustomerDetails } from "../profile";
import { saveCustomerEmergencyContact, saveCustomerNotes } from "../profile-actions";
import EmergencyContactFields from "./EmergencyContactFields";
import type { EmergencyContact } from "../emergency-contact";

export default function CustomerNotes({
  climberId, details, onChanged,
}: {
  climberId: string;
  details: StaffCustomerDetails;
  onChanged?: () => Promise<void>;
}) {
  const [dirty, setDirty] = useState(false);
  const [editingContact, setEditingContact] = useState(false);
  const [savedContact, setSavedContact] = useState<EmergencyContact>();
  const [contactState, contactAction, contactPending] = useActionState<EmergencyContactState, FormData>(
    async (prev, formData) => {
      const result = await saveCustomerEmergencyContact(climberId, prev, formData);
      if (result.status === "success") {
        setSavedContact(result.values);
        setEditingContact(false);
        await onChanged?.();
      }
      return result;
    },
    { status: "idle" },
  );
  const contact = savedContact ?? details;
  const contactValues = contactState.values ?? details;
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
  const button = <Button type="submit" variant="contained" disabled={pending}>{pending ? "Saving…" : "Save notes"}</Button>;
  const contactButton = <Button type="submit" variant="outlined" disabled={contactPending}>{contactPending ? "Saving…" : "Save emergency contact"}</Button>;
  const cancelButton = <Button variant="outlined" disabled={contactPending} onClick={() => setEditingContact(false)}>Cancel</Button>;
  return (
    <Card className="shrink-0">
      <CardContent className="flex flex-col gap-3">
        {editingContact ? (
          <form action={contactAction} noValidate className="flex flex-col gap-3" data-climber-profile-editing="true" key={JSON.stringify(contactValues)}>
            <EmergencyContactFields values={contactValues} errors={contactState.errors} />
            {contactState.status === "error" && contactState.message ? <Alert severity="error">{contactState.message}</Alert> : null}
            {contactPending ? <DisabledReason reason="Saving the emergency contact.">{contactButton}</DisabledReason> : contactButton}
            {contactPending ? <DisabledReason reason="Saving the emergency contact.">{cancelButton}</DisabledReason> : cancelButton}
          </form>
        ) : (
          <div className="flex flex-col items-start gap-1">
            <Typography variant="cardTitle">Emergency contact</Typography>
            {contact.emergencyContactName && contact.emergencyContactPhone ? (
              <>
                <Typography variant="body">{contact.emergencyContactName}</Typography>
                <Typography variant="body">{formatPhone(contact.emergencyContactPhone)}</Typography>
              </>
            ) : <Typography variant="secondary">No emergency contact provided.</Typography>}
            {contactState.status === "success" ? <Alert severity="success">{contactState.message}</Alert> : null}
            <Button variant="outlined" onClick={() => setEditingContact(true)}>Edit emergency contact</Button>
          </div>
        )}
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
