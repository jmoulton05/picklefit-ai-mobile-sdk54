// The app's focus areas and the drills table use different words for the same
// skill ("third_shot" vs "3rd shots"). Without this map those drills never match.
const DRILL_TAGS: Record<string, string[]> = {
  dinking: ["dinking"],
  serves_returns: ["serves", "returns"],
  third_shot: ["3rd shots", "dropshots", "drives"],
  volleys: ["volleys"],
  resets: ["resets"],
  lobs: ["lobs"],
  overheads_putaways: ["overheads/putaways", "overhead/putaways", "overheads", "putaways"],
  footwork_positioning: ["footwork/positioning", "footwork", "positioning"],
  flicks: ["flicks"],
  speedups: ["speedups"],
  counters: ["counters"],
  speed: ["speed"],
  endurance: ["endurance"],
  agility: ["agility"],
  flexibility_mobility: ["mobility"],
};

export const drillTagsFor = (areas: string[]): string[] => [
  ...new Set(areas.flatMap((a) => [a, ...(DRILL_TAGS[a] ?? [])])),
];

const MIN_DRILLS = 12;

// Drills for the user's focus areas first, topped up with others when there are
// too few matches to fill a week.
export function pickDrills<T extends { focus_areas: string[] | null }>(
  drills: T[],
  areas: string[],
  max: number
): T[] {
  const tags = new Set(drillTagsFor(areas));
  const matches = drills.filter((d) => (d.focus_areas ?? []).some((f) => tags.has(f)));
  const others = drills.filter((d) => !matches.includes(d));
  return [...matches, ...others.slice(0, Math.max(0, MIN_DRILLS - matches.length))].slice(0, max);
}

// DUPR goes into a database filter, so make sure it really is a number.
export const safeDupr = (value: unknown): number => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : 2;
};
