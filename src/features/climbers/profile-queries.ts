import { getCurrentUser } from "@/features/auth/queries";
import { getDemoClimberId } from "@/features/auth/session";
import { getStaffContext, requireStaff } from "@/features/auth/staff";
import { db } from "@/lib/db";
import type { AccountProfile, StaffCustomerDetails } from "./profile";

export async function getAccountProfile(): Promise<AccountProfile | null> {
  const demoId = await getDemoClimberId();
  const user = demoId ? null : await getCurrentUser();
  if (!demoId && !user) return null;
  const profile = demoId
    ? await db.climber.findUnique({
        where: { id: demoId },
        select: {
          firstName: true, lastName: true, phone: true,
          emergencyContactName: true, emergencyContactPhone: true,
        },
      })
    : user?.customerProfile;
  if (demoId && !profile) return null;
  return {
    firstName: profile?.firstName ?? "",
    lastName: profile?.lastName ?? "",
    phone: profile?.phone ?? "",
    emergencyContactName: profile?.emergencyContactName ?? "",
    emergencyContactPhone: profile?.emergencyContactPhone ?? "",
  };
}

export async function getStaffCustomerDetails(climberId: string): Promise<StaffCustomerDetails | null> {
  await requireStaff();
  const staff = await getStaffContext();
  if (!staff) return null;
  const profile = await db.climber.findFirst({
    where: { id: climberId, gymId: staff.gymId },
    select: { emergencyContactName: true, emergencyContactPhone: true, staffNotes: true },
  });
  return profile ? {
    emergencyContactName: profile.emergencyContactName ?? "",
    emergencyContactPhone: profile.emergencyContactPhone ?? "",
    staffNotes: profile.staffNotes,
  } : null;
}
