// ─────────────────────────────────────────────────────────────────────────────
// import-exercises  —  Edge Function (ONE-TIME USE, paged)
//
// Pages through the ENTIRE ExerciseDB list 10 at a time (free-tier page cap),
// upserting into your `exercises` table. Costs ~130 API calls total for a full
// import, so run it sparingly.
//
// SAFETY:
//   • Refuses to run if the table already has rows, UNLESS you pass { "force": true }.
//     This prevents accidentally burning another ~130 calls on a double-run.
//   • Upserts on exercise_id, so even a forced re-run won't create duplicates.
//   • Saves each page as it goes, so partial progress persists if it stops early.
//   • Stops cleanly on a rate-limit (429) and reports how far it got — you can
//     resume later by passing { "force": true, "startOffset": <number> }.
// ─────────────────────────────────────────────────────────────────────────────

import { createClient } from "jsr:@supabase/supabase-js@2";

const PAGE_SIZE = 10;           // free-tier max per request
const MAX_PAGES = 200;          // hard safety cap (200 * 10 = 2000 exercises)
const DELAY_MS = 350;           // small pause between calls to avoid per-minute limits

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

Deno.serve(async (req) => {
  try {
    const rapidKey = Deno.env.get("RAPIDAPI_KEY") || Deno.env.get("EXPO_PUBLIC_RAPIDAPI_KEY");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!rapidKey || !supabaseUrl || !serviceRoleKey) {
      return new Response(
        JSON.stringify({ error: "Missing required secrets (RAPIDAPI_KEY / Supabase)." }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // Parse options from the request body (all optional).
    let force = false;
    let startOffset = 0;
    try {
      const body = await req.json();
      force = body?.force === true;
      if (typeof body?.startOffset === "number") startOffset = body.startOffset;
    } catch {
      // no body — that's fine, use defaults
    }

    // ── SAFETY GUARD: don't re-run accidentally ──
    const { count: existingCount } = await supabase
      .from("exercises")
      .select("id", { count: "exact", head: true });

    if ((existingCount || 0) > 0 && !force) {
      return new Response(
        JSON.stringify({
          aborted: true,
          message: `Table already has ${existingCount} exercises. This import costs ~130 API calls, so it won't run again unless you pass { "force": true }.`,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }

    const headers = {
      "x-rapidapi-host": "exercisedb.p.rapidapi.com",
      "x-rapidapi-key": rapidKey,
    };

    let offset = startOffset;
    let totalSaved = 0;
    let pages = 0;
    let stoppedReason = "completed";

    for (pages = 0; pages < MAX_PAGES; pages++) {
      const res = await fetch(
        `https://exercisedb.p.rapidapi.com/exercises?limit=${PAGE_SIZE}&offset=${offset}`,
        { headers }
      );

      // Rate limited — stop cleanly and report where to resume.
      if (res.status === 429) {
        stoppedReason = "rate_limited";
        console.log("Rate limited at offset", offset);
        break;
      }
      if (!res.ok) {
        const body = await res.text();
        console.log("ExerciseDB error:", res.status, body);
        stoppedReason = `error_${res.status}`;
        break;
      }

      const data = await res.json();
      if (!Array.isArray(data) || data.length === 0) {
        stoppedReason = "completed"; // no more exercises
        break;
      }

      const rows = data.map((d: any) => ({
        exercise_id: String(d.id ?? d.exerciseId ?? ""),
        name: String(d.name ?? "").trim(),
        body_part: d.bodyPart ?? d.bodyParts?.[0] ?? null,
        target_muscle: d.target ?? d.targetMuscles?.[0] ?? null,
        secondary_muscles: d.secondaryMuscles ?? [],
        equipment: d.equipment ?? d.equipments?.[0] ?? null,
      })).filter((r) => r.exercise_id && r.name);

      if (rows.length > 0) {
        const { error } = await supabase
          .from("exercises")
          .upsert(rows, { onConflict: "exercise_id" });
        if (error) {
          console.log("Upsert error:", error.message);
          stoppedReason = "db_error";
          break;
        }
        totalSaved += rows.length;
      }

      console.log(`offset ${offset}: +${rows.length} (total ${totalSaved})`);

      // If we got a short page, that's the end of the list.
      if (data.length < PAGE_SIZE) {
        stoppedReason = "completed";
        break;
      }

      offset += PAGE_SIZE;
      await sleep(DELAY_MS);
    }

    return new Response(
      JSON.stringify({
        success: stoppedReason === "completed",
        stoppedReason,
        totalSaved,
        pagesFetched: pages + 1,
        nextOffset: offset, // pass this as startOffset to resume if interrupted
      }),
      { headers: { "Content-Type": "application/json" } }
    );

  } catch (error) {
    console.log("import-exercises error:", String(error));
    return new Response(JSON.stringify({ error: String(error) }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});