import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import type { EmergencyContact, EmergencyContactErrors } from "../emergency-contact";
import { formatPhone } from "../phone";

export default function EmergencyContactFields({
  values,
  errors = {},
}: {
  values: Partial<EmergencyContact>;
  errors?: EmergencyContactErrors;
}) {
  return (
    <>
      <Typography variant="cardTitle">Emergency contact</Typography>
      <TextField
        name="emergencyContactName"
        label="Emergency contact name"
        required
        fullWidth
        autoComplete="off"
        defaultValue={values.emergencyContactName}
        error={Boolean(errors.emergencyContactName)}
        helperText={errors.emergencyContactName}
      />
      <TextField
        name="emergencyContactPhone"
        label="Emergency contact phone number"
        type="tel"
        required
        fullWidth
        autoComplete="off"
        defaultValue={formatPhone(values.emergencyContactPhone ?? "")}
        error={Boolean(errors.emergencyContactPhone)}
        helperText={errors.emergencyContactPhone}
      />
    </>
  );
}
