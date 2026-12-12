import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense, type ReactNode } from "react";
import ClimberTheme from "@/components/climber/ClimberTheme";
import TabBar, { TabBarView } from "@/components/climber/TabBar";
import { getSessionClimberId } from "@/features/auth/queries";
import { isStaff } from "@/features/auth/staff";
import CurrentGymSwitcher from "@/features/gyms/components/CurrentGymSwitcher";

// The climber app: its own phone look (STYLE_GUIDE.md, "Climber app") and a bottom tab bar
// including Account settings. Customer logout is available inside Account settings only.
export default function MeLayout({ children }: LayoutProps<"/me">) {
  return (
    <Suspense fallback={null}>
      <ClimberApp>{children}</ClimberApp>
    </Suspense>
  );
}

async function ClimberApp({ children }: { children: ReactNode }) {
  await connection();
  if (!(await getSessionClimberId()) && await isStaff()) redirect("/desk");

  return (
    <ClimberTheme>
      <main className="mx-auto flex w-full max-w-narrow flex-1 flex-col gap-4 px-5 pb-8 pt-6">
        <div className="flex flex-wrap items-center gap-2">
          <Suspense fallback={null}>
            <CurrentGymSwitcher />
          </Suspense>
        </div>
        {children}
      </main>
      {/* The tab bar reads the URL to mark the current tab; until then, the same bar unmarked. */}
      <Suspense fallback={<TabBarView active={null} />}>
        <TabBar />
      </Suspense>
    </ClimberTheme>
  );
}
