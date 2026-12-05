import { parseEmergencyContact, type EmergencyContact, type EmergencyContactErrors } from "./emergency-contact";
import { toStoredPhone } from "./phone";
import type { ClimberInput } from "./types";
import { validatePersonalDetails } from "./validate";

export type AccountProfile = Pick<ClimberInput, "firstName" | "lastName" | "phone"> & EmergencyContact;
export type AccountProfileErrors = Partial<Record<keyof AccountProfile, string>>;
export type AccountProfileState = {
  status: "idle" | "error" | "success";
  message?: string;
  errors?: AccountProfileErrors;
  values?: AccountProfile;
};

export type StaffCustomerDetails = EmergencyContact & { staffNotes: string };
export type CustomerNotesState = {
  status: "idle" | "error" | "success";
  message?: string;
  notes?: string;
};
export type EmergencyContactState = {
  status: "idle" | "error" | "success";
  message?: string;
  errors?: EmergencyContactErrors;
  values?: EmergencyContact;
};

export const MAX_STAFF_NOTES_LENGTH = 5000;

export function parseAccountProfile(formData: FormData) {
  const text = (name: "firstName" | "lastName" | "phone") => {
    const value = formData.get(name);
    return typeof value === "string" ? value.trim() : "";
  };
  const contact = parseEmergencyContact(formData);
  const values: AccountProfile = {
    firstName: text("firstName"),
    lastName: text("lastName"),
    phone: text("phone"),
    ...contact.values,
  };
  const errors: AccountProfileErrors = {
    ...validatePersonalDetails(values),
    ...contact.errors,
  };
  return {
    values,
    errors,
    value: { ...values, ...contact.value, phone: toStoredPhone(values.phone) },
  };
}
