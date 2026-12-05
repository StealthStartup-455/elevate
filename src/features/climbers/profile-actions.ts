"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/features/auth/queries";
import { getDemoClimberId } from "@/features/auth/session";
import { getStaffContext, requireStaff } from "@/features/auth/staff";
import { db } from "@/lib/db";
import { logEvent } from "@/lib/log";
import { createClient } from "@/lib/supabase/server";
import { parseEmergencyContact } from "./emergency-contact";
import { MAX_STAFF_NOTES_LENGTH, parseAccountProfile, type AccountProfileState, type CustomerNotesState, type EmergencyContactState } from "./profile";

export async function updateAccountProfile(
  _prev: AccountProfileState,
  formData: FormData,
): Promise<AccountProfileState> {
  const demoId = await getDemoClimberId();
  const user = demoId ? null : await getCurrentUser();
  if (!demoId && !user) redirect("/login");
  const parsed = parseAccountProfile(formData);
  if (Object.keys(parsed.errors).length) {
    logEvent("account_profile_invalid", { fields: Object.keys(parsed.errors).sort().join(",") });
    return { status: "error", message: "Check the highlighted fields.", errors: parsed.errors, values: parsed.values };
  }

  if (demoId) {
    const saved = await db.$transaction(async (tx) => {
      const source = await tx.climber.findUnique({ where: { id: demoId }, select: { authUserId: true } });
      if (!source) return false;
      const authUserId = source.authUserId ?? `demo-customer-${demoId}`;
      await tx.climber.updateMany({
        where: { OR: [{ id: demoId }, { authUserId }] },
        data: { ...parsed.value, authUserId },
      });
      return true;
    });
    if (!saved) return { status: "error", message: "Your customer profile could not be found.", values: parsed.values };
  } else if (user) {
    if (user.climberIds.length) {
      const result = await db.climber.updateMany({
        where: { authUserId: user.authUserId },
        data: parsed.value,
      });
      if (!result.count) return { status: "error", message: "Your customer profile could not be found.", values: parsed.values };
    } else {
      const supabase = await createClient();
      const { error } = await supabase.auth.updateUser({ data: parsed.value });
      if (error) {
        logEvent("account_profile_failed", { reason: error.code ?? "supabase_error" });
        return { status: "error", message: "We couldn't save your account settings. Try again.", values: parsed.values };
      }
    }
  }

  revalidatePath("/me", "layout");
  revalidatePath("/desk", "layout");
  logEvent("account_profile_updated", { source: demoId ? "demo" : "customer" });
  return { status: "success", message: "Account settings saved.", values: parsed.value };
}

export async function saveCustomerNotes(
  climberId: string,
  _prev: CustomerNotesState,
  formData: FormData,
): Promise<CustomerNotesState> {
  await requireStaff();
  const staff = await getStaffContext();
  if (!staff) return { status: "error", message: "You need to be signed in as staff." };
  const raw = formData.get("staffNotes");
  if (typeof raw !== "string" || raw.length > MAX_STAFF_NOTES_LENGTH) {
    return {
      status: "error",
      message: `Use ${MAX_STAFF_NOTES_LENGTH.toLocaleString("en-CA")} characters or fewer for notes.`,
      notes: typeof raw === "string" ? raw : "",
    };
  }

  const notes = raw.trim();
  const result = await db.climber.updateMany({
    where: { id: climberId, gymId: staff.gymId },
    data: { staffNotes: notes },
  });
  if (!result.count) return { status: "error", message: "Customer not found.", notes };
  revalidatePath("/desk");
  revalidatePath(`/desk/customers/${climberId}`);
  logEvent("customer_notes_updated", { gymId: staff.gymId, climberId, staffId: staff.id });
  return { status: "success", message: "Notes saved.", notes };
}

export async function saveCustomerEmergencyContact(
  climberId: string,
  _prev: EmergencyContactState,
  formData: FormData,
): Promise<EmergencyContactState> {
  await requireStaff();
  const staff = await getStaffContext();
  if (!staff) return { status: "error", message: "You need to be signed in as staff." };
  const parsed = parseEmergencyContact(formData);
  if (Object.keys(parsed.errors).length) {
    logEvent("customer_contact_invalid", { gymId: staff.gymId, fields: Object.keys(parsed.errors).sort().join(",") });
    return { status: "error", message: "Check the highlighted fields.", errors: parsed.errors, values: parsed.values };
  }
  const result = await db.climber.updateMany({
    where: { id: climberId, gymId: staff.gymId },
    data: parsed.value,
  });
  if (!result.count) return { status: "error", message: "Customer not found.", values: parsed.values };
  revalidatePath("/me", "layout");
  revalidatePath("/desk");
  revalidatePath(`/desk/customers/${climberId}`);
  logEvent("customer_contact_updated", { gymId: staff.gymId, climberId, staffId: staff.id });
  return { status: "success", message: "Emergency contact saved.", values: parsed.value };
}
