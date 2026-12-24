import { MIN_AGE } from "./config";

export const MIN_PASSWORD_LENGTH = 8;

export const isValidEmail = (email: string) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

// Accepts "3,5" as well as "3.5", since some phone keyboards only offer a comma.
export const parseNumber = (raw: string): number => {
  const cleaned = raw.trim().replace(",", ".");
  return /^\d+(\.\d+)?$/.test(cleaned) ? Number(cleaned) : NaN;
};

type Result<T> = { value: T; error?: undefined } | { value?: undefined; error: string };

const wholeNumber = (raw: string, min: number, max: number, message: string): Result<number> => {
  const n = parseNumber(raw);
  return Number.isInteger(n) && n >= min && n <= max ? { value: n } : { error: message };
};

export const parseAge = (raw: string): Result<number> => {
  const n = parseNumber(raw);
  if (Number.isInteger(n) && n >= 0 && n < MIN_AGE) {
    return { error: `You must be at least ${MIN_AGE} years old to use PickleFit.` };
  }
  return wholeNumber(raw, MIN_AGE, 100, "Please enter your age as a whole number.");
};

export const parseWeight = (raw: string): Result<number> => {
  const n = parseNumber(raw);
  return n >= 60 && n <= 700
    ? { value: Math.round(n) }
    : { error: "Please enter your weight in pounds (60 to 700)." };
};

export const parseFeet = (raw: string) => wholeNumber(raw, 3, 7, "Height in feet should be between 3 and 7.");
export const parseInches = (raw: string) => wholeNumber(raw, 0, 11, "Height in inches should be between 0 and 11.");

export const parseHeight = (raw: string): Result<string> => {
  const m = raw.trim().replace(/[’′]/g, "'").replace(/[”″]/g, '"').match(/^([3-7])'\s*(\d{1,2})"?$/);
  return m && Number(m[2]) <= 11
    ? { value: `${m[1]}'${Number(m[2])}"` }
    : { error: "Please enter height like 5'10\"." };
};

export const parseDupr = (raw: string): Result<number> => {
  const n = parseNumber(raw);
  return n >= 2 && n <= 8
    ? { value: Math.round(n * 1000) / 1000 }
    : { error: "DUPR ratings run from 2.0 to 8.0. Enter 2.0 if you don't know yours." };
};

export const parseWorkoutFrequency = (raw: string) =>
  wholeNumber(raw, 0, 7, "Days you work out now should be between 0 and 7.");

export const parseDaysPerWeek = (raw: string) =>
  wholeNumber(raw, 1, 7, "Days you can train should be between 1 and 7.");

// "None" can't be combined with real equipment: whichever was picked last wins.
export const normalizeEquipment = (previous: string[], next: string[]): string[] => {
  if (!next.includes("none") || next.length === 1) return next;
  return previous.includes("none") ? next.filter((e) => e !== "none") : ["none"];
};
