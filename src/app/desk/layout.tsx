import Link from "next/link";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import AppVersion from "@/components/ui/AppVersion";
import Logo from "@/components/ui/Logo";
import NavLink from "@/components/ui/NavLink";
import LogoutButton from "@/features/auth/components/LogoutButton";
import DeskArrivals, { DeskArrivalPlacement } from "@/features/check-ins/components/DeskArrivals";
import DeskCamera from "@/features/check-ins/components/DeskCamera";
import { requireStaff } from "@/features/auth/staff";
import { canSeeMetrics } from "@/features/metrics/queries";
import { isPosEnabled } from "@/features/pos/queries";
import { getDeskBranding } from "@/features/gyms/branding";
import GymBrand from "@/features/gyms/components/GymBrand";

export default function DeskLayout({ children }: LayoutProps<"/desk">) {
  return (
    <Suspense>
      <StaffOnly>
        <DeskArrivalPlacement>
          <div className="flex min-w-0 flex-1 flex-col">
            <nav className="flex flex-wrap items-center gap-x-1 gap-y-2 border-b p-4">
              <Link href="/desk" aria-label="Elevate home" className="mr-4 flex">
                <Logo />
              </Link>
              <Suspense fallback={null}>
                <DeskBrand />
              </Suspense>
              <div className="order-last flex w-full min-w-0 items-center gap-1 overflow-x-auto whitespace-nowrap p-1 xl:order-none xl:w-auto xl:flex-1">
                <NavLink href="/desk" exact>
                  Check-in
                </NavLink>
                <Suspense fallback={null}>
                  <PosLink />
                </Suspense>
                <NavLink href="/desk/customers">Customers</NavLink>
                <NavLink href="/desk/events">Calendar</NavLink>
                <NavLink href="/desk/waivers">Waivers</NavLink>
                <Suspense fallback={null}>
                  <MetricsLink />
                </Suspense>
                <Suspense fallback={null}>
                  <SettingsLink />
                </Suspense>
              </div>
              {/* On every desk page, so a scan shows wherever staff are (#127, #225).
                  The scanner lives here, not floating over the page (#293). */}
              <div className="ml-auto flex flex-wrap items-center gap-2">
                <DeskCamera />
                <DeskArrivals />
                <LogoutButton />
              </div>
            </nav>
            <main className="p-4 sm:p-6">{children}</main>
            <AppVersion />
          </div>
        </DeskArrivalPlacement>
      </StaffOnly>
    </Suspense>
  );
}

async function DeskBrand() {
  const gym = await getDeskBranding();
  return <div className="mr-4 max-w-narrow"><GymBrand name={gym.name} logoDataUrl={gym.logoDataUrl} /></div>;
}

async function SettingsLink() {
  return (await getDeskBranding()).canEdit ? <NavLink href="/desk/settings">Settings</NavLink> : null;
}

// Keeps anyone who isn't staff from seeing the desk at all. Not the only
// check: a layout doesn't re-run on navigation, so the desk queries and
// actions check too (features/auth/staff.ts).
async function StaffOnly({ children }: { children: ReactNode }) {
  // Request time only: the Supabase check reads the clock.
  await connection();
  await requireStaff();
  return children;
}

// Managers and owners see how Elevate is doing (#251); desk staff don't.
async function MetricsLink() {
  return (await canSeeMetrics()) ? <NavLink href="/desk/metrics">Metrics</NavLink> : null;
}

// Only gyms that sell passes in Elevate get the POS (see features/pos).
async function PosLink() {
  return (await isPosEnabled()) ? <NavLink href="/desk/pos">POS</NavLink> : null;
}
