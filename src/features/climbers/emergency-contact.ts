import { toStoredPhone } from "./phone";

export type EmergencyContact = {
  emergencyContactName: string;
  emergencyContactPhone: string;
};

export type EmergencyContactErrors = Partial<Record<keyof EmergencyContact, string>>;

export function parseEmergencyContact(formData: FormData) {
  const text = (name: keyof EmergencyContact) => {
    const value = formData.get(name);
    return typeof value === "string" ? value.trim() : "";
  };
  const values: EmergencyContact = {
    emergencyContactName: text("emergencyContactName"),
    emergencyContactPhone: text("emergencyContactPhone"),
  };
  const errors: EmergencyContactErrors = {};
  if (!values.emergencyContactName) errors.emergencyContactName = "Enter an emergency contact's name.";
  else if (values.emergencyContactName.length > 120)
    errors.emergencyContactName = "Use 120 characters or fewer.";

  const digits = values.emergencyContactPhone.replace(/\D/g, "");
  if (!values.emergencyContactPhone)
    errors.emergencyContactPhone = "Enter an emergency contact's phone number.";
  else if (digits.length < 10 || digits.length > 15)
    errors.emergencyContactPhone = "Enter a valid phone number, including area code.";

  return {
    values,
    errors,
    value: { ...values, emergencyContactPhone: toStoredPhone(values.emergencyContactPhone) },
  };
}
