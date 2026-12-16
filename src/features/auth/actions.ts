"use server";

import { redirect } from "next/navigation";
import { randomUUID } from "node:crypto";
import { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { getGym } from "@/lib/gym";
import { DESK_USERNAME, findClimberIdByEmail, findClimberIdByUsername, MANAGER_USERNAME } from "./mock-users";
import { logEvent } from "@/lib/log";
import { createClient } from "@/lib/supabase/server";
import { isDemoMode } from "./demo-mode";
import { verifyDemoPassword } from "./demo-credentials";
import { findAccount, findDemoStaffAccount, getCurrentUser } from "./queries";
import { parseCustomerSignup, type CustomerSignup, type SignupFieldErrors } from "./signup";
import { pendingGymInput } from "@/features/gyms/validate";
import { provisionGym } from "@/features/gyms/provision";
import { parseClimberInput } from "@/features/climbers/validate";
import type { FormState } from "@/features/climbers/types";
import { createWithUsername } from "@/features/climbers/new-username";
import { storedStudentId } from "@/features/climbers/student-id";
import { toStoredPhone } from "@/features/climbers/phone";
import {
  clearSession,
  setActiveClimberSession,
  setDeskSession,
  setSession,
} from "./session";

export type LoginState = { error?: string };
export type SignupState = {
  error?: string;
  success?: string;
  errors?: SignupFieldErrors;
  values?: Partial<Record<keyof SignupFieldErrors, string>>;
};

// Same message for a wrong email and a wrong password, so nobody can use the
// form to find out who has an account.
const LOGIN_ERROR = "Unknown email or password.";

// Email and password through Supabase. Staff go to /desk, climbers to /me.
export async function login(
  _prev: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");

  // Demo usernames have no "@".
  if (isDemoMode() && !email.includes("@")) return demoLogin(email, password);
  if (isDemoMode()) {
    const demoStaff = await findDemoStaffAccount(email);
    if (demoStaff) {
      if (!(await verifyDemoPassword(password, demoStaff.demoPasswordHash))) {
        logEvent("login_failed", { reason: "wrong_password" });
        return { error: LOGIN_ERROR };
      }
      await clearSession();
      await setDeskSession(demoStaff);
      logEvent("login_succeeded", { role: "desk", gymId: demoStaff.gymId, source: "demo_owner" });
      redirect("/desk");
    }
    // A demo climber can type their email instead of the username (#128). The
    // password is the same as the username rule: the email again. Anything else
    // carries on to the real login below.
    if (password.trim().toLowerCase() === email) {
      const climberId = await findClimberIdByEmail(email);
      if (climberId) return startDemoClimberSession(climberId);
    }
  }

  if (!email || !password) {
    logEvent("login_failed", { reason: "missing_fields" });
    return { error: LOGIN_ERROR };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    logEvent("login_failed", { reason: error.code ?? "supabase_error" });
    return { error: LOGIN_ERROR };
  }

  const account = await findAccount(data.user.id);
  // A leftover demo cookie would win over the real login (getSessionClimberId).
  await clearSession();

  if (account.staff) {
    logEvent("login_succeeded", { role: "desk", staffId: account.staff.id });
    redirect("/desk");
  }
  const pendingGym = pendingGymInput(data.user.user_metadata?.pendingGym);
  if (pendingGym && data.user.email_confirmed_at) {
    const result = await provisionGym(data.user.id, pendingGym);
    if ("error" in result) return result;
    redirect("/desk");
  }
  if (account.climberIds.length === 0) {
    logEvent("login_succeeded", { role: "customer_without_gym" });
    redirect("/me/explore");
  }
  await setActiveClimberSession(account.climberIds[0]);
  logEvent("login_succeeded", { role: "climber", climberId: account.climberIds[0] });
  redirect("/me");
}

export async function signUpCustomer(
  _prev: SignupState,
  formData: FormData,
): Promise<SignupState> {
  const parsed = parseCustomerSignup(formData);
  if (!parsed.ok) {
    return {
      error: "Check the highlighted fields.",
      errors: parsed.errors,
      values: parsed.values,
    };
  }
  const signup = parsed.value;
  if (isDemoMode()) return demoCustomerSignup(signup);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: signup.email,
    password: signup.password,
    options: {
      data: {
        firstName: signup.profile.firstName,
        lastName: signup.profile.lastName,
        studentId: signup.profile.studentId,
        phone: signup.profile.phone,
        email: signup.profile.email,
        dateOfBirth: signup.profile.dateOfBirth,
      },
    },
  });
  if (error || !data.user) {
    logEvent("signup_failed", { kind: "customer", reason: error?.code ?? "supabase_error" });
    return { error: "We couldn't create your account. Try a different email address.", values: signup.profile };
  }
  if (data.user.identities?.length === 0) {
    return { error: "An account with that email already exists. Log in instead.", values: signup.profile };
  }
  // A prior demo login otherwise wins over the new Supabase session in
  // getSessionClimberId(), sending the person back to the demo gym.
  await clearSession();
  if (!data.session) {
    return { success: "Check your email to confirm your account, then log in to find your gym." };
  }
  logEvent("signup_succeeded", { kind: "customer" });
  redirect("/me/explore");
}

async function demoCustomerSignup(signup: CustomerSignup): Promise<SignupState> {
  const gym = await getGym();
  const climber = await createWithUsername(gym.id, signup.profile.firstName, signup.profile.lastName, (username) =>
    db.climber.create({
      data: {
        gymId: gym.id,
        username,
        authUserId: `demo-customer-${randomUUID()}`,
        firstName: signup.profile.firstName,
        lastName: signup.profile.lastName,
        studentId: storedStudentId(signup.profile.studentId),
        phone: toStoredPhone(signup.profile.phone),
        email: signup.email,
        dateOfBirth: new Date(`${signup.profile.dateOfBirth}T00:00:00Z`),
        onboardingComplete: false,
      },
      select: { id: true },
    }),
  ).catch((error: unknown) => {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== "P2002") throw error;
    logEvent("signup_failed", { kind: "customer", reason: "student_id_taken" });
    return null;
  });
  if (!climber) {
    return {
      error: "Check the highlighted fields.",
      errors: { studentId: "Another climber already has this student ID. Check it or ask the front desk." },
      values: signup.profile,
    };
  }
  await clearSession();
  await setSession(climber.id);
  logEvent("signup_succeeded", { kind: "customer", source: "demo", climberId: climber.id });
  redirect("/me/explore");
}

export async function completeCustomerProfile(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const parsed = parseClimberInput(formData);
  if (!parsed.ok) {
    return { status: "error", message: "Check the highlighted fields.", errors: parsed.errors, values: parsed.values };
  }
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ data: parsed.value });
  if (error) {
    logEvent("customer_profile_failed", { reason: error.code ?? "supabase_error" });
    return { status: "error", message: "We couldn't save your profile. Try again.", values: parsed.value };
  }
  redirect("/me/explore");
}

// Static demo login, no real auth: the password must equal the username.
// A climber from the database goes to /me, "desk" and "manager" go to /desk.
async function demoLogin(username: string, rawPassword: string): Promise<LoginState> {
  const password = rawPassword.trim().toLowerCase();

  if (!username || password !== username) {
    logEvent("login_failed", { reason: "wrong_password" });
    return { error: LOGIN_ERROR };
  }

  if (username === DESK_USERNAME) {
    logEvent("login_succeeded", { role: "desk" });
    await clearSession();
    await setDeskSession();
    redirect("/desk");
  }
  if (username === MANAGER_USERNAME) {
    logEvent("login_succeeded", { role: "manager" });
    await clearSession();
    await setDeskSession(undefined, "manager");
    redirect("/desk");
  }

  const climberId = await findClimberIdByUsername(username);
  if (!climberId) {
    logEvent("login_failed", { reason: "unknown_user" });
    return { error: LOGIN_ERROR };
  }
  return startDemoClimberSession(climberId);
}

async function startDemoClimberSession(climberId: string): Promise<never> {
  logEvent("login_succeeded", { role: "climber", climberId });

  // Drop a leftover desk cookie too, or this browser keeps desk access (#142).
  await clearSession();
  await setSession(climberId);
  redirect("/me");
}

// Ends both the demo session and the Supabase one, then back to log in.
export async function logout(): Promise<void> {
  await clearSession();
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
