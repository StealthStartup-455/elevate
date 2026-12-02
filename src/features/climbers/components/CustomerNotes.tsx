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
  const [notesDraft, setNotesDraft] = useState<string | null>(null);
  const [editingContact, setEditingContact] = useState(false);
  const [contactMessage, setContactMessage] = useState<string>();
  if (notesDraft !== null && notesDraft === details.staffNotes) setNotesDraft(null);
  const dirty = notesDraft !== null && notesDraft !== details.staffNotes;
  const [state, action, pending] = useActionState<CustomerNotesState, FormData>(
    async (prev, formData) => {
      const result = await saveCustomerNotes(climberId, prev, formData);
      if (result.status === "success") {
        await onChanged?.();
        setNotesDraft(null);
      }
      return result;
    },
    { status: "idle" },
  );
  const button = <Button type="submit" variant="contained" disabled={pending}>{pending ? "Saving…" : "Save notes"}</Button>;
  return (
    <Card className="shrink-0">
      <CardContent className="flex flex-col gap-3">
        {editingContact ? (
          <ContactEditor
            climberId={climberId}
            contact={details}
            onCancel={() => setEditingContact(false)}
            onSaved={async (message) => {
              await onChanged?.();
              setContactMessage(message);
              setEditingContact(false);
            }}
          />
        ) : (
          <div className="flex flex-col items-start gap-1">
            <Typography variant="cardTitle">Emergency contact</Typography>
            {details.emergencyContactName && details.emergencyContactPhone ? (
              <>
                <Typography variant="body">{details.emergencyContactName}</Typography>
                <Typography variant="body">{formatPhone(details.emergencyContactPhone)}</Typography>
              </>
            ) : <Typography variant="secondary">No emergency contact provided.</Typography>}
            {contactMessage ? <Alert severity="success">{contactMessage}</Alert> : null}
            <Button variant="outlined" onClick={() => {
              setContactMessage(undefined);
              setEditingContact(true);
            }}>Edit emergency contact</Button>
          </div>
        )}
        <form
          action={action}
          noValidate
          className="flex flex-col gap-3"
          data-climber-profile-editing={dirty ? "true" : undefined}
        >
          <Typography variant="cardTitle">Staff notes</Typography>
          <TextField
            name="staffNotes"
            label="Customer notes"
            multiline
            minRows={3}
            fullWidth
            value={notesDraft ?? details.staffNotes}
            onChange={(event) => setNotesDraft(event.target.value)}
            helperText={`Only staff at this gym can see these notes. Maximum ${MAX_STAFF_NOTES_LENGTH.toLocaleString("en-CA")} characters.`}
          />
          {state.message ? <Alert severity={state.status === "success" ? "success" : "error"}>{state.message}</Alert> : null}
          {pending ? <DisabledReason reason="Saving customer notes.">{button}</DisabledReason> : button}
        </form>
      </CardContent>
    </Card>
  );
}

function ContactEditor({
  climberId, contact, onCancel, onSaved,
}: {
  climberId: string;
  contact: EmergencyContact;
  onCancel: () => void;
  onSaved: (message: string | undefined) => Promise<void>;
}) {
  const [initialValues] = useState(contact);
  const [state, action, pending] = useActionState<EmergencyContactState, FormData>(
    async (prev, formData) => {
      const result = await saveCustomerEmergencyContact(climberId, prev, formData);
      if (result.status === "success") await onSaved(result.message);
      return result;
    },
    { status: "idle" },
  );
  const values = state.values ?? initialValues;
  const save = <Button type="submit" variant="outlined" disabled={pending}>{pending ? "Saving…" : "Save emergency contact"}</Button>;
  const cancel = <Button variant="outlined" disabled={pending} onClick={onCancel}>Cancel</Button>;
  return (
    <form action={action} noValidate className="flex flex-col gap-3" data-climber-profile-editing="true" key={JSON.stringify(values)}>
      <EmergencyContactFields values={values} errors={state.errors} />
      {state.status === "error" && state.message ? <Alert severity="error">{state.message}</Alert> : null}
      {pending ? <DisabledReason reason="Saving the emergency contact.">{save}</DisabledReason> : save}
      {pending ? <DisabledReason reason="Saving the emergency contact.">{cancel}</DisabledReason> : cancel}
    </form>
  );
}
