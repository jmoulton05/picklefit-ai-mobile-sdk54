// Shared rules for reading the plain-text training plan.

export const splitPlanIntoDays = (planText: string): string[] => {
  const firstDayIdx = planText.search(/Day\s+1\s*:/i);
  const trimmed = firstDayIdx >= 0 ? planText.slice(firstDayIdx) : planText;
  return trimmed
    .replace(/^---+$/gm, "")
    .split(/(?=Day\s+\d+\s*:)/gi)
    .map((d) => d.trim())
    .filter(Boolean);
};

const clean = (line: string) => line.replace(/\*\*/g, "").trim();

// A rest day is titled rest/recovery, or has nothing to train.
export const isRestDayText = (dayText: string): boolean => {
  const lines = dayText.split("\n").map(clean).filter(Boolean);
  if (/rest|recovery/i.test(lines[0] ?? "")) return true;

  let inTrainingSection = false;
  for (const line of lines.slice(1)) {
    if (/^[-•*]/.test(line)) {
      if (inTrainingSection) return false;
    } else if (/^(workout|fitness|pickleball skill work)/i.test(line)) {
      inTrainingSection = true;
    } else if (/^(warmup|cooldown|rest|active recovery)/i.test(line)) {
      inTrainingSection = false;
    }
  }
  return true;
};

// Day numbers (1-7) that have a workout to complete.
export const getTrainingDayNumbers = (planText: string): number[] =>
  splitPlanIntoDays(planText)
    .map((text, i) => (isRestDayText(text) ? 0 : i + 1))
    .filter((n) => n > 0);

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

const MAX_GAP_BEFORE_PLAN = 2;

// Days trained in a row. Today doesn't count against you until it's over, and
// scheduled rest days never break a streak. Only the current plan is stored, so
// for days before it started, up to two days off in a row are treated as rest.
export const calcStreak = (
  completedAt: string[],
  plan?: { current_plan?: string | null; plan_created_at?: string | null } | null,
  now = new Date()
): number => {
  const trained = new Set(completedAt.map((iso) => new Date(iso).toDateString()));

  const restDates = new Set<string>();
  let planStart: Date | null = null;
  if (plan?.current_plan && plan.plan_created_at) {
    planStart = startOfDay(new Date(plan.plan_created_at));
    const start = planStart;
    splitPlanIntoDays(plan.current_plan).forEach((text, i) => {
      if (!isRestDayText(text)) return;
      const d = new Date(start);
      d.setDate(d.getDate() + i);
      restDates.add(d.toDateString());
    });
  }

  const today = startOfDay(now);
  let streak = 0;
  let gap = 0;
  for (let i = 0; i < 1000; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const key = d.toDateString();
    if (trained.has(key)) {
      streak++;
      gap = 0;
    } else if (i === 0 || restDates.has(key)) {
      continue;
    } else if (planStart && d < planStart && ++gap <= MAX_GAP_BEFORE_PLAN) {
      continue;
    } else {
      break;
    }
  }
  return streak;
};
