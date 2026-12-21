// ─────────────────────────────────────────────────────────────────────────────
// adjust-plan  —  Edge Function (Phase 1, Piece 5: FINAL — live + transparent)
//
// Same as Piece 4, plus:
//   • DRY_RUN is now false — it actually writes the adjusted plan.
//   • When it adjusts, it ALSO writes a `last_adjustment` record to profiles
//     (changedDays + reasons + seen:false + timestamp) so the home screen can
//     show a "your coach adjusted your plan" banner.
//
// Requires a `last_adjustment` jsonb column on the profiles table.
// ─────────────────────────────────────────────────────────────────────────────

import { createClient } from "jsr:@supabase/supabase-js@2";

// ── Config you can tweak ──────────────────────────────────────────────────────
const DRY_RUN = false;         // live — actually writes the adjusted plan
const MAX_ADJUSTMENTS = 2;     // most days the agent may change in one run

// Match-trend config
const MATCH_WINDOW = 10;        // how many recent SURVEYED matches to consider
const MIN_SURVEYED = 10;        // require at least this many surveyed matches
const WEAKNESS_THRESHOLD = 5;   // a focus area at/above this count = weakness
const STRENGTH_THRESHOLD = 5;   // a focus area at/above this in "went well" = strength

// Display labels for focus-area keys (for readable prompt + reasons)
const FOCUS_LABELS: Record<string, string> = {
  dinking: "Dinking", serves_returns: "Serves/Returns", third_shot: "Third Shot",
  volleys: "Volleys", resets: "Resets", lobs: "Lobs",
  overheads_putaways: "Overheads/Putaways", footwork_positioning: "Footwork/Positioning",
  flicks: "Flicks", speedups: "Speedups", counters: "Counters",
};
const labelFor = (key: string) => FOCUS_LABELS[key] || key;

Deno.serve(async (req) => {
  try {
    // ── SETUP ────────────────────────────────────────────────────────────────
    const apiKey = Deno.env.get("GEMINI_API_KEY");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!apiKey || !supabaseUrl || !serviceRoleKey) {
      return new Response(
        JSON.stringify({ error: "Missing required environment secrets." }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // ─── Verify the caller ─────────────────────────────────────────────────────
    // The service role key bypasses RLS, so the user ID must come from the
    // caller's verified token and never from the request body.
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: authData, error: authError } = token
      ? await supabase.auth.getUser(token)
      : { data: { user: null }, error: null };
    if (authError || !authData.user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      );
    }

    const user_id = authData.user.id;
    console.log("adjust-plan called for user:", user_id, "DRY_RUN:", DRY_RUN);

    // ── GATHER ─────────────────────────────────────────────────────────────────
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("current_plan, plan_created_at, dupr_rating, pickle_focus_area, fit_focus_area, injuries, equipment, other_equipment, session_length, last_match_adjustment")
      .eq("id", user_id)
      .maybeSingle();

    if (profileError || !profile) {
      return new Response(
        JSON.stringify({ error: "Could not load profile.", adjusted: false }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }
    if (!profile.current_plan || !profile.plan_created_at) {
      return new Response(
        JSON.stringify({ adjusted: false, message: "No active plan to adjust." }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    const dayChunks = profile.current_plan
      .split("---")
      .map((chunk: string) => chunk.trim())
      .filter(Boolean);

    // Completion-based locking
    const { data: completedInCycle } = await supabase
      .from("workouts")
      .select("day_number, completed_at")
      .eq("user_id", user_id)
      .not("completed_at", "is", null)
      .gte("completed_at", profile.plan_created_at);

    const completedDayNumbers = new Set(
      (completedInCycle || []).map((w: any) => w.day_number)
    );

    const upcoming: { day: number; text: string }[] = [];
    dayChunks.forEach((text: string, i: number) => {
      const dayNum = i + 1;
      if (!completedDayNumbers.has(dayNum)) {
        upcoming.push({ day: dayNum, text });
      }
    });

    if (upcoming.length === 0) {
      return new Response(
        JSON.stringify({ adjusted: false, message: "No upcoming days to adjust." }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    const { data: recentFeedback } = await supabase
      .from("workout_feedback")
      .select("difficulty, energy_level, satisfaction, pain_discomfort, notes, created_at")
      .eq("user_id", user_id)
      .order("created_at", { ascending: false })
      .limit(3);

    // ── Match-trend signal ─────────────────────────────────────────────────────
    // Pull recent SURVEYED matches (those with any survey data), take the most
    // recent MATCH_WINDOW, and find a demonstrated weakness (a needs_improvement
    // area at/above WEAKNESS_THRESHOLD) plus demonstrated strengths (went_well
    // areas at/above STRENGTH_THRESHOLD, used as swap candidates).
    const { data: surveyedMatches } = await supabase
      .from("matches")
      .select("went_well, needs_improvement, created_at")
      .eq("user_id", user_id)
      .order("created_at", { ascending: false })
      .limit(60); // pull a buffer; we'll filter to surveyed then take the window

    const onlySurveyed = (surveyedMatches || []).filter(
      (m: any) =>
        (Array.isArray(m.needs_improvement) && m.needs_improvement.length > 0) ||
        (Array.isArray(m.went_well) && m.went_well.length > 0)
    );
    const windowMatches = onlySurveyed.slice(0, MATCH_WINDOW);

    let weaknessArea: string | null = null;
    let strengthAreas: string[] = [];

    if (windowMatches.length >= MIN_SURVEYED) {
      const improveCounts: Record<string, number> = {};
      const wellCounts: Record<string, number> = {};
      for (const m of windowMatches) {
        for (const k of m.needs_improvement || []) improveCounts[k] = (improveCounts[k] || 0) + 1;
        for (const k of m.went_well || []) wellCounts[k] = (wellCounts[k] || 0) + 1;
      }

      // Top weakness at/above threshold (pick the single most-flagged area).
      const topImprove = Object.entries(improveCounts)
        .filter(([, c]) => c >= WEAKNESS_THRESHOLD)
        .sort((a, b) => b[1] - a[1])[0];
      weaknessArea = topImprove ? topImprove[0] : null;

      // Demonstrated strengths (swap candidates) at/above threshold.
      strengthAreas = Object.entries(wellCounts)
        .filter(([, c]) => c >= STRENGTH_THRESHOLD)
        .sort((a, b) => b[1] - a[1])
        .map(([k]) => k);
    }

    // Anti-churn guard: don't act on the SAME weakness we last addressed.
    const lastMatchAdj = profile.last_match_adjustment as { area?: string } | null;
    const weaknessIsFresh =
      !!weaknessArea && (!lastMatchAdj || lastMatchAdj.area !== weaknessArea);
    const applyMatchTrend = weaknessIsFresh;

    console.log(
      "Match trend → weakness:", weaknessArea,
      "| strengths:", strengthAreas,
      "| surveyed in window:", windowMatches.length,
      "| fresh:", weaknessIsFresh
    );

    const userFocusAreas = [
      ...(profile.pickle_focus_area || []),
      ...(profile.fit_focus_area || []),
    ];
    const { data: drills } = await supabase
      .from("drills")
      .select("name, category, focus_areas, description, difficulty_min_dupr, difficulty_max_dupr")
      .or("difficulty_min_dupr.is.null,difficulty_min_dupr.lte." + profile.dupr_rating)
      .or("difficulty_max_dupr.is.null,difficulty_max_dupr.gte." + profile.dupr_rating)
      .limit(50);

    const filteredDrills = (drills || [])
      .filter((drill) => {
        const drillFocus = drill.focus_areas || [];
        return (
          userFocusAreas.length === 0 ||
          drillFocus.some((f: string) => userFocusAreas.includes(f))
        );
      })
      .slice(0, 20);

    const drillLibraryText =
      filteredDrills.length > 0
        ? filteredDrills
            .map((d) => `- ${d.name} (${(d.focus_areas || []).join(", ")}): ${d.description}`)
            .join("\n")
        : "No specific drills available — use safe, realistic pickleball drills.";

    // ── Weakness-specific drills (from YOUR drills table only) ──────────────────
    // When acting on a match weakness, the agent must add/swap using ONLY drills
    // that actually exist in the database and target that weakness. We fetch
    // those here and give Gemini their EXACT names to choose from.
    let weaknessDrillsText = "";
    if (applyMatchTrend && weaknessArea) {
      const { data: weaknessDrills } = await supabase
        .from("drills")
        .select("name, focus_areas, description, difficulty_min_dupr, difficulty_max_dupr")
        .contains("focus_areas", [weaknessArea])
        .or("difficulty_min_dupr.is.null,difficulty_min_dupr.lte." + profile.dupr_rating)
        .or("difficulty_max_dupr.is.null,difficulty_max_dupr.gte." + profile.dupr_rating)
        .limit(15);

      weaknessDrillsText =
        weaknessDrills && weaknessDrills.length > 0
          ? weaknessDrills.map((d) => `- ${d.name}: ${d.description}`).join("\n")
          : "";
    }

    const latest = (recentFeedback || [])[0];
    const latestPain =
      latest?.pain_discomfort && latest.pain_discomfort.toLowerCase() !== "none"
        ? latest.pain_discomfort
        : null;

    const feedbackText = latest
      ? [
          `Most recent workout feedback:`,
          latest.difficulty ? `  difficulty ${latest.difficulty}/5` : null,
          latest.energy_level ? `  energy ${latest.energy_level}/5` : null,
          latest.satisfaction ? `  satisfaction ${latest.satisfaction}/5` : null,
          latestPain ? `  PAIN/DISCOMFORT REPORTED: ${latestPain}` : `  no pain reported`,
          latest.notes ? `  notes: ${latest.notes}` : null,
        ]
          .filter(Boolean)
          .join("\n")
      : "No recent feedback available.";

    const upcomingDaysText = upcoming
      .map((u) => `=== Day ${u.day} ===\n${u.text}`)
      .join("\n\n");

    // Match-trend instruction block (only when there's a fresh weakness to act on).
    const matchTrendText = applyMatchTrend
      ? weaknessDrillsText
        ? `DEMONSTRATED WEAKNESS FROM RECENT MATCHES (act on this):
The user has consistently flagged "${labelFor(weaknessArea!)}" as needing improvement across their recent matches. Increase the focus on ${labelFor(weaknessArea!)} in the UPCOMING pickleball skill days.

CRITICAL — you MUST use ONLY these exact drills (from the user's approved library) when adding ${labelFor(weaknessArea!)} work. Copy the drill names EXACTLY as written. Do NOT invent, rename, or substitute any other drill:
${weaknessDrillsText}

HOW TO APPLY:
- Add one or more of the exact drills above to the upcoming pickleball skill days, giving ${labelFor(weaknessArea!)} more time (aim ~20 minutes of the session on this area).
${
  strengthAreas.length > 0
    ? `- To make room, you may SWAP OUT existing drills that target the user's demonstrated STRENGTHS (only these areas): ${strengthAreas.map(labelFor).join(", ")}. Do not remove drills for any other area.`
    : `- The user has no clearly demonstrated strength to swap out, so EXTEND the session length modestly to fit the added ${labelFor(weaknessArea!)} work.`
}
- Only adjust upcoming PICKLEBALL SKILL days for this. Do not alter strength/fitness days for this reason.
- Every drill you place in the plan MUST be copied exactly from the approved list above.
- This match-based change is in addition to any feedback-based changes above.`
        : `NOTE: The user has a demonstrated weakness in "${labelFor(weaknessArea!)}", but there are no approved drills in the library for that area, so do NOT make a match-based change this run (leave pickleball days as they are for this reason).`
      : `No demonstrated match weakness to act on right now.`;

    // ── THINK ──────────────────────────────────────────────────────────────────
    const systemInstruction = `You are PickleFit AI, a careful pickleball coach reviewing a user's UPCOMING training days.
You decide, for each upcoming day, whether it needs adjusting based on (1) the MOST RECENT workout feedback, and (2) a DEMONSTRATED WEAKNESS from the user's recent match surveys.

You are HIGHLY CONSERVATIVE about feedback-based changes. For those, you only adjust a day when the most recent feedback gives a clear, specific, physical reason that conflicts with that day's actual content.

CRITICAL RULES ABOUT WHAT CONFLICTS WITH WHAT (feedback-based changes):
- Pain in a body part only conflicts with exercises that LOAD that body part:
  • Knee pain conflicts with: squats, lunges, jumping, sprinting, heavy lower-body work. It does NOT conflict with dinking, volleys, upper-body lifts, or low-impact skill drills.
  • Shoulder pain conflicts with: overhead presses, serves, overheads. It does NOT conflict with squats or footwork.
- IMPORTANT: Pain occurring DURING an activity does NOT mean that activity caused it. Do not change low-impact skill drills (dinking, volleys, resets) just because pain was reported on the same day. Only change days whose exercises physically load the painful area.
- "Too hard" (difficulty 5) justifies reducing volume ONLY on upcoming STRENGTH days.
- "Too easy" (difficulty 1) justifies a modest volume increase ONLY on upcoming STRENGTH days.

For the MATCH-BASED change: when a demonstrated weakness is provided, you SHOULD bias upcoming pickleball skill days toward that weakness, following the specific instructions given. This is a deliberate, wanted change — not the conservative case.

You MUST NOT change a day for "variety", change more days than necessary, or touch days that don't relate to either signal.

OUTPUT: valid JSON only — no prose, no markdown, no backticks.`;

    const userPrompt = `Review the upcoming days against the most recent feedback and decide what (if anything) to adjust.

USER CONTEXT:
- DUPR: ${profile.dupr_rating}
- Injuries/limitations: ${profile.injuries || "None"}
- Equipment: ${(profile.equipment || []).join(", ")}${profile.other_equipment ? `, ${profile.other_equipment}` : ""}
- Session length: ${profile.session_length} minutes

MOST RECENT FEEDBACK (the only feedback signal you may act on):
${feedbackText}

MATCH-BASED SIGNAL:
${matchTrendText}

UPCOMING DAYS (you may ONLY adjust these — they are not yet completed):
${upcomingDaysText}

APPROVED DRILL LIBRARY (use exact names when swapping in drills):
${drillLibraryText}

INSTRUCTIONS:
- FEEDBACK-BASED: For each upcoming day, ask "Do this day's exercises physically load the area mentioned in the feedback?" If YES, revise ONLY that day. If NO, leave it. If nothing conflicts, make no feedback-based change (the common case).
- MATCH-BASED: If a demonstrated weakness is provided in the MATCH-BASED SIGNAL above, bias the upcoming PICKLEBALL SKILL days toward that weakness exactly as instructed there (add time/drills; swap only demonstrated strengths, or extend the session if none).
- Keep each revised day's Warmup / Workout (or Pickleball Skill Work) / Cooldown structure intact.
- Only output days you actually changed.

RESPOND WITH ONLY THIS JSON (no other text):
{
  "adjustments": [
    { "day": <day number>, "newText": "<full revised day text>", "reason": "<one short sentence tying the change to the specific feedback or the match weakness>" }
  ]
}

If no changes are needed, return: { "adjustments": [] }`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents: [{ role: "user", parts: [{ text: userPrompt }] }],
          generationConfig: {
            temperature: 0.2,
            topP: 0.9,
            maxOutputTokens: 8192,
            responseMimeType: "application/json",
          },
        }),
      }
    );

    const data = await response.json();
    if (!response.ok) {
      console.log("Gemini error:", JSON.stringify(data));
      return new Response(JSON.stringify({ error: data, adjusted: false }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }

    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
    console.log("Gemini raw decision:", rawText);

    let decision: { adjustments: { day: number; newText: string; reason: string }[] };
    try {
      decision = JSON.parse(rawText);
    } catch (e) {
      return new Response(
        JSON.stringify({ adjusted: false, message: "Could not parse AI decision.", raw: rawText }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    // ── Validate + cap the adjustments ─────────────────────────────────────────
    const upcomingDayNums = new Set(upcoming.map((u) => u.day));
    const validAdjustments = (decision.adjustments || [])
      .filter((a) => upcomingDayNums.has(a.day) && a.newText && a.newText.trim().length > 0)
      .slice(0, MAX_ADJUSTMENTS); // cap — apply only the best-justified few

    if (validAdjustments.length === 0) {
      return new Response(
        JSON.stringify({ adjusted: false, message: "No changes needed." }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    // ── ACT: stitch the new plan ───────────────────────────────────────────────
    // Make a lookup of day → new text, then rebuild the full 7-day plan,
    // swapping ONLY adjusted days and leaving all others exactly as they were.
    const adjustmentByDay: Record<number, string> = {};
    for (const a of validAdjustments) {
      adjustmentByDay[a.day] = a.newText.trim();
    }

    const newDayChunks = dayChunks.map((text: string, i: number) => {
      const dayNum = i + 1;
      return adjustmentByDay[dayNum] ?? text; // swap if adjusted, else keep original
    });

    const newPlan = newDayChunks.join("\n\n---\n\n");

    // ── Write (unless dry run) ─────────────────────────────────────────────────
    if (!DRY_RUN) {
      // Build the transparency record the home screen will read.
      const adjustmentRecord = {
        changedDays: validAdjustments.map((a) => ({ day: a.day, reason: a.reason })),
        seen: false,
        created_at: new Date().toISOString(),
      };

      const updatePayload: Record<string, any> = {
        current_plan: newPlan,
        last_adjustment: adjustmentRecord,
      };

      // If this run acted on a fresh match weakness, remember it so we don't
      // re-adjust for the same weakness on the next match log (anti-churn).
      if (applyMatchTrend && weaknessArea) {
        updatePayload.last_match_adjustment = {
          area: weaknessArea,
          created_at: new Date().toISOString(),
        };
      }

      const { error: writeError } = await supabase
        .from("profiles")
        .update(updatePayload)
        .eq("id", user_id);

      if (writeError) {
        console.log("Write failed:", writeError.message);
        return new Response(
          JSON.stringify({ adjusted: false, error: writeError.message }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      console.log("Plan + adjustment record written successfully.");
    } else {
      console.log("DRY_RUN active — not writing. Would have applied:", validAdjustments.map((a) => a.day));
    }

    // ── RESPOND ────────────────────────────────────────────────────────────────
    return new Response(
      JSON.stringify({
        adjusted: !DRY_RUN,
        dryRun: DRY_RUN,
        changedDays: validAdjustments.map((a) => ({ day: a.day, reason: a.reason })),
        // Include the new plan only in dry run so you can inspect the stitching.
        ...(DRY_RUN ? { previewPlan: newPlan } : {}),
      }),
      { headers: { "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.log("adjust-plan error:", String(error));
    return new Response(JSON.stringify({ error: String(error) }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});