import Typography from "@mui/material/Typography";
import { connection } from "next/server";
import { Suspense } from "react";
import { VersionLink } from "@/components/ui/AppVersion";
import ExploreInvite from "@/components/climber/ExploreInvite";
import CustomerBusyness from "@/features/analytics/components/CustomerBusyness";
import { isDemoMode } from "@/features/auth/demo-mode";
import { getSessionClimberId } from "@/features/auth/queries";
import ReadyToClimb from "@/features/climbers/components/ReadyToClimb";
import { getMyMembership, hasJoinedGym } from "@/features/climbers/queries";
import EventBanner from "@/features/events/components/EventBanner";
import SetChanges from "@/features/events/components/SetChanges";

// Home tab: who's signed in, an event coming up, anything stopping them climbing, then
// whether the gym is open and how busy it is, the week's hours and the set changes (#101).
export default function HomePage() {
  return (
    <Suspense fallback={<Typography variant="pageTitle">Home</Typography>}>
      <HomeContent />
    </Suspense>
  );
}

async function HomeContent() {
  // Membership data reaches Prisma timestamps, so this must run after a real
  // request rather than during the cache-component prerender.
  await connection();
  const climberId = await getSessionClimberId();
  if (!climberId) {
    return (
      <>
        <Typography variant="pageTitle">Welcome to Elevate</Typography>
        <ExploreInvite message="Find a gym whenever you're ready to start climbing." />
      </>
    );
  }
  // Signed in, but still a demo sign-up that hasn't joined a gym yet (#301):
  // don't show them a gym's events, busyness and hours as if they belonged.
  if (!(await hasJoinedGym(climberId))) {
    return (
      <>
        <Typography variant="pageTitle">Welcome to Elevate</Typography>
        <ExploreInvite message="Join a gym to see its events, busyness and hours." />
      </>
    );
  }
  const membership = await getMyMembership();
  return (
    <>
      <Greeting membership={membership} />
      {/* Only there while an event is coming up. */}
      <Suspense fallback={null}>
        <EventBanner />
      </Suspense>
      <Suspense fallback={null}>
        <ReadyToClimb />
      </Suspense>
      <Suspense fallback={<Typography variant="secondary">Loading hours…</Typography>}>
        <CustomerBusyness gymId={membership.gymId} />
      </Suspense>
      <Suspense fallback={null}>
        <SetChanges />
      </Suspense>
      {/* Where climbers find the version, rather than a footer on every page (#103). */}
      <Typography variant="secondary" component="p" sx={{ textAlign: "center" }}>
        About: Elevate <VersionLink />
      </Typography>
    </>
  );
}

// Who is signed in, for someone sharing a phone or switching between logins (#144).
function Greeting({
  membership,
}: {
  membership: Awaited<ReturnType<typeof getMyMembership>>;
}) {
  const { firstName, lastName } = membership;
  return (
    <div className="flex flex-col gap-1">
      <Typography variant="pageTitle">Hi, {firstName}</Typography>
      <Typography variant="secondary">
        Signed in as {firstName} {lastName}
      </Typography>
      {/* Nothing else tells a new member what to type to log in (#128). */}
      {isDemoMode() && <DemoLogin username={membership.username} />}
    </div>
  );
}

// The demo login, for the demos and the class feedback session, where the
// username is also the password. Real sign-in doesn't use it.
function DemoLogin({ username }: { username: string }) {
  return (
    <Typography variant="secondary">
      Your demo login: <span className="font-mono">{username}</span>
    </Typography>
  );
}
