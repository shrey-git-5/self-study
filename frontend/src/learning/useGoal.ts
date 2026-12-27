import { useCallback } from "react";

import { getGoal, type Goal, isWorking } from "../api/learning";
import { usePolled } from "./usePolled";

const isPlanning = (goal: Goal) => isWorking(goal.latest_job);

/** Loads one goal, and keeps checking it while its path is being generated. */
export function useGoal(goalId: number) {
  const load = useCallback(() => getGoal(goalId), [goalId]);
  const { data: goal, error, reload } = usePolled(load, isPlanning);
  return { goal, error, reload };
}
