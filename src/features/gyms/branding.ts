import { connection } from "next/server";
import { cache } from "react";
import { getStaffContext, requireStaff } from "@/features/auth/staff";
import { isManagerRole } from "@/features/auth/roles";
import { db } from "@/lib/db";

export const getDeskBranding = cache(async () => {
  await connection();
  await requireStaff();
  const staff = await getStaffContext();
  if (!staff) throw new Error("Staff context missing after requireStaff");
  const gym = await db.gym.findUniqueOrThrow({
    where: { id: staff.gymId },
    select: { name: true, logoDataUrl: true },
  });
  return { ...gym, canEdit: isManagerRole(staff.role) };
});
