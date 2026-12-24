// Permanently deletes the caller's account. Every table that holds user data
// references auth.users with ON DELETE CASCADE, so the rows go with it.
import { CORS, getCaller, json } from "../_shared/http.ts";

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  try {
    const { supabase, user } = await getCaller(req);
    if (!user) return json({ error: "Unauthorized" }, 401);

    const { error } = await supabase.auth.admin.deleteUser(user.id);
    if (error) {
      console.log("Delete failed:", error.message);
      return json({ error: "Could not delete the account." }, 500);
    }
    return json({ deleted: true });
  } catch (error) {
    console.log("delete-account error:", String(error));
    return json({ error: "Could not delete the account." }, 500);
  }
});
