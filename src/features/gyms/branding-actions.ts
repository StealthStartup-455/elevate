"use server";

import { revalidatePath } from "next/cache";
import { getStaffContext } from "@/features/auth/staff";
import { isManagerRole } from "@/features/auth/roles";
import { db } from "@/lib/db";
import { forgetGym } from "@/lib/gym";
import { logEvent } from "@/lib/log";
import { parseGymLogo } from "./logo";

export type BrandingState = { error?: string; success?: string };

export async function saveGymLogo(_prev: BrandingState, form: FormData): Promise<BrandingState> {
  const staff = await getStaffContext();
  if (!staff || !isManagerRole(staff.role)) {
    return { error: "Only managers and owners can change the gym logo." };
  }
  const remove = form.get("intent") === "remove";
  let logoDataUrl: string | null = null;
  if (!remove) {
    const parsed = await parseGymLogo(form.get("logo"));
    if ("error" in parsed) return parsed;
    logoDataUrl = parsed.logoDataUrl;
  }
  await db.gym.update({ where: { id: staff.gymId }, data: { logoDataUrl } });
  forgetGym();
  revalidatePath("/desk", "layout");
  logEvent("gym_logo_changed", { gymId: staff.gymId, removed: remove });
  return { success: remove ? "Gym logo removed." : "Gym logo saved." };
}
