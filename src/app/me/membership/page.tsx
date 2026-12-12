import Typography from "@mui/material/Typography";
import { Suspense } from "react";
import ExploreInvite from "@/components/climber/ExploreInvite";
import { getSessionClimberId } from "@/features/auth/queries";
import { getMyMembership, hasJoinedGym } from "@/features/climbers/queries";
import PlanCard from "@/features/purchase/components/PlanCard";
import PurchaseHistory from "@/features/purchase/components/PurchaseHistory";
import PurchaseOptions from "@/features/purchase/components/PurchaseOptions";
import { getPurchasePage } from "@/features/purchase/queries";
import WaiverCard from "@/features/waivers/components/WaiverCard";

// Membership tab: the plan, the waiver,
// buying passes, rentals and chalk (when the gym sells in the app, elevate-docs#58), purchase
// history (#101).
export default function MembershipPage() {
  return (
    <Suspense fallback={<Typography variant="pageTitle">Membership</Typography>}>
      <Membership />
    </Suspense>
  );
}

async function Membership() {
  // Signed in, but still a demo sign-up that hasn't joined a gym yet (#301):
  // don't list the gym's passes and memberships, with a working checkout, as
  // if they belonged to it.
  const climberId = await getSessionClimberId();
  if (climberId && !(await hasJoinedGym(climberId))) {
    return (
      <>
        <Typography variant="pageTitle">Membership</Typography>
        <ExploreInvite message="Join a gym to see your membership, and buy a pass." />
      </>
    );
  }

  // Null when buying in the app is off (outside demo mode, or a gym on Rock Gym Pro or Redpoint).
  const [membership, purchase] = await Promise.all([getMyMembership(), getPurchasePage()]);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Typography variant="pageTitle">Membership</Typography>
        {purchase ? <PurchaseHistory purchases={purchase.purchases} /> : null}
      </div>
      <PlanCard
        membership={membership}
        current={purchase?.current}
        upcoming={purchase?.upcoming}
        canPurchase={purchase !== null}
      />
      <Suspense fallback={null}>
        <WaiverCard />
      </Suspense>
      {purchase ? (
        <PurchaseOptions
          products={purchase.products}
          rates={purchase.rates}
          context={{
            membershipStatus: purchase.membership.status,
            coveredUntil: purchase.coveredUntil,
            hasDayPass: purchase.membership.hasDayPass,
          }}
        />
      ) : null}
    </>
  );
}
