"use client";

import type { HabitName } from "@/lib/constants";
import { getNudge } from "@/lib/nudges";

type NudgeBannerProps = {
  habit: HabitName;
  completedDates: Set<string>;
  today: string;
};

/** Shows the 2-day warning for habits listed in NUDGE_HABITS. */
export function NudgeBanner({ habit, completedDates, today }: NudgeBannerProps) {
  const nudge = getNudge(habit, completedDates, today);
  if (nudge?.status !== "warning") return null;

  return (
    <div role="alert" className="mx-auto mt-4 max-w-3xl rounded-xl border border-amber-500/60 bg-amber-950/60 px-4 py-3 text-center text-amber-200">
      {nudge.message}
    </div>
  );
}
