"use client";

import { useQuery } from "@/lib/data/hooks";

/** Counts of things waiting on a parent (drives nav badges + home cards). */
export function usePendingCounts() {
  const q = useQuery(async (r) => {
    const [completions, appeals, rewardRequests, redemptions, extras] = await Promise.all([
      r.listCompletions({ status: ["submitted"] }),
      r.listAppeals({ status: ["open"] }),
      r.listRewardRequests({ status: ["pending"] }),
      r.listRedemptions({ status: ["requested", "approved"] }),
      r.listExtraRequests({ status: ["pending"] }),
    ]);
    return {
      review: completions.length + appeals.length,
      rewards: rewardRequests.length + redemptions.filter((x) => x.status === "requested").length,
      requests: extras.length,
    };
  });
  return q.status === "ready" ? q.data : { review: 0, rewards: 0, requests: 0 };
}
