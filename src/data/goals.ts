// Monthly focus goal ("Monthly Board Meeting target"). Pure functions, no side effects.

export const DEFAULT_MONTHLY_GOAL_MIN = 1200; // 20 h ≈ 48 sessions ≈ 1.6 a day
export const MONTHLY_GOAL_RANGE = { min: 300, max: 6000, step: 100 } as const;

/** Keeps a user-entered goal inside the allowed range, rounded to the step. */
export function clampMonthlyGoal(minutes: number): number {
  const { min, max, step } = MONTHLY_GOAL_RANGE;
  if (!Number.isFinite(minutes)) return DEFAULT_MONTHLY_GOAL_MIN;
  const rounded = Math.round(minutes / step) * step;
  return Math.max(min, Math.min(max, rounded));
}

/**
 * Caps paid once when the month's goal is reached: 1 cap per 6 goal minutes,
 * between 50 and 500. Default goal (1200) pays 200 caps (~2 days of income).
 */
export function monthlyGoalReward(goalMinutes: number): number {
  const goal = clampMonthlyGoal(goalMinutes);
  return Math.max(50, Math.min(500, Math.round(goal / 6)));
}

/** Suggests a goal: last month's minutes + 10%, or the default for new users. */
export function suggestMonthlyGoal(lastMonthMinutes?: number): number {
  if (!lastMonthMinutes || lastMonthMinutes <= 0) return DEFAULT_MONTHLY_GOAL_MIN;
  return clampMonthlyGoal(lastMonthMinutes * 1.1);
}
