import { toStoredPhone } from "@/features/climbers/phone";
import type { ClimberInput, FieldErrors } from "@/features/climbers/types";
import { parseClimberInput } from "@/features/climbers/validate";
import { parseEmergencyContact, type EmergencyContact, type EmergencyContactErrors } from "@/features/climbers/emergency-contact";

export type CustomerSignup = {
  email: string;
  password: string;
  profile: ClimberInput & EmergencyContact;
};

export type SignupFieldErrors = FieldErrors & EmergencyContactErrors & {
  password?: string;
  gymName?: string;
  ownerName?: string;
};

export function signupCredentials(formData: FormData) {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const errors: SignupFieldErrors = {};
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = "Enter a valid email address.";
  }
  if (!password) errors.password = "Enter a password.";
  return { email, password, errors };
}

export function parseCustomerSignup(formData: FormData):
  | { ok: true; value: CustomerSignup }
  | { ok: false; errors: SignupFieldErrors; values: ClimberInput & EmergencyContact } {
  const { email, password, errors: credentialErrors } = signupCredentials(formData);
  const parsed = parseClimberInput(formData);
  const contact = parseEmergencyContact(formData);
  const errors = { ...(!parsed.ok ? parsed.errors : {}), ...contact.errors, ...credentialErrors };
  if (!parsed.ok || Object.keys(errors).length > 0) {
    return { ok: false, errors, values: { ...(parsed.ok ? parsed.value : parsed.values), ...contact.values } };
  }
  return {
    ok: true,
    value: {
      email,
      password,
      profile: { ...parsed.value, ...contact.value, phone: toStoredPhone(parsed.value.phone) },
    },
  };
}
