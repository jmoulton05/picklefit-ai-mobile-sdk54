// Returns an exercise GIF from ExerciseDB so the RapidAPI key stays on the server.
// GET ?exerciseId=<exercises.exercise_id>, with a signed-in user's access token.
import { createClient } from "jsr:@supabase/supabase-js@2";

// Browsers need these to load the image with an Authorization header.
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
};

const fail = (status: number, error: string) =>
  new Response(JSON.stringify({ error }), {
    status,
    headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "GET") return fail(405, "Method not allowed");

  try {
    const rapidKey = Deno.env.get("RAPIDAPI_KEY");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!rapidKey || !supabaseUrl || !serviceRoleKey) {
      return fail(500, "Missing required environment secrets.");
    }

    // Require a real user, so the public app key alone can't use up the quota.
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    if (!token) return fail(401, "Unauthorized");
    const supabase = createClient(supabaseUrl, serviceRoleKey);
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data.user) return fail(401, "Unauthorized");

    const exerciseId = new URL(req.url).searchParams.get("exerciseId") ?? "";
    if (!/^[A-Za-z0-9_-]{1,32}$/.test(exerciseId)) return fail(400, "Invalid exerciseId");

    const image = await fetch(
      `https://exercisedb.p.rapidapi.com/image?exerciseId=${exerciseId}&resolution=360`,
      {
        headers: {
          "x-rapidapi-host": "exercisedb.p.rapidapi.com",
          "x-rapidapi-key": rapidKey,
        },
        signal: AbortSignal.timeout(15000),
      }
    );
    const contentType = image.headers.get("Content-Type") ?? "";
    if (!image.ok || !contentType.startsWith("image/")) {
      console.log("ExerciseDB image error:", image.status, "exerciseId:", exerciseId);
      return fail(image.status === 404 ? 404 : 502, "Image unavailable");
    }

    return new Response(image.body, {
      headers: { ...CORS, "Content-Type": contentType, "Cache-Control": "private, max-age=604800" },
    });
  } catch (error) {
    console.log("get-exercise-gif error:", String(error));
    return fail(502, "Image unavailable");
  }
});
