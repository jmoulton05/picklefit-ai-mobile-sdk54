import "jsr:@supabase/functions-js/edge-runtime.d.ts";

Deno.serve(async (req) => {
  try {
    const { name } = await req.json();

    const apiKey = Deno.env.get("RAPIDAPI_KEY");
    if (!apiKey) {
      return new Response(JSON.stringify({ error: "Missing RAPIDAPI_KEY" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    if (!name) {
      return new Response(JSON.stringify({ gifUrl: null }), {
        headers: { "Content-Type": "application/json" },
      });
    }

    const clean = name
      .toLowerCase()
      .replace(/\(.*?\)/g, "")
      .replace(/\b(barbell|dumbbell|cable|machine|weighted|banded|single leg|single arm|bulgarian|romanian|sumo|goblet|overhead|incline|decline|flat|seated|standing|lying|alternating|db|bb|rdls?|hiit|amrap)\b/g, "")
      .replace(/[^a-z0-9 ]/g, "")
      .replace(/\s+/g, " ")
      .trim();

    const singularize = (w: string) => {
      if (w.endsWith("lunges")) return "lunge";
      if (w.endsWith("squats")) return "squat";
      if (w.endsWith("curls")) return "curl";
      if (w.endsWith("raises")) return "raise";
      if (w.endsWith("presses")) return "press";
      if (w.endsWith("rows")) return "row";
      if (w.endsWith("flyes") || w.endsWith("flys")) return "fly";
      if (w.endsWith("s") && w.length > 4) return w.slice(0, -1);
      return w;
    };

    const words = clean.split(" ").filter(Boolean);
    const queries = [
      clean,
      words.slice(-2).join(" "),
      singularize(words[words.length - 1]),
    ]
      .map(singularize)
      .filter((q, i, arr) => q && q.length > 2 && arr.indexOf(q) === i);

    console.log("Original:", name);
    console.log("Queries:", queries.join(" | "));

    const tryFetch = async (q: string): Promise<string | null> => {
      const res = await fetch(
        `https://exercisedb.p.rapidapi.com/exercises/name/${encodeURIComponent(q)}?limit=1&offset=0`,
        {
          headers: {
            "x-rapidapi-host": "exercisedb.p.rapidapi.com",
            "x-rapidapi-key": apiKey,
          },
        }
      );
      if (!res.ok) return null;
      const data = await res.json();
      if (!data?.[0]) return null;

      const exercise = data[0];
      console.log("Matched:", exercise.name, "ID:", exercise.id);

      // Follow redirect to get the final GIF URL
      const cdnUrl = `https://v2.exercisedb.io/image/${exercise.id}`;
      try {
        const gifRes = await fetch(cdnUrl, { redirect: "follow" });
        console.log("CDN status:", gifRes.status, "Final URL:", gifRes.url);
        if (gifRes.ok) {
          // Return the final resolved URL after redirects
          return gifRes.url;
        }
      } catch (e) {
        console.log("CDN fetch error:", String(e));
      }

      return null;
    };

    let gifUrl: string | null = null;
    for (const q of queries) {
      gifUrl = await tryFetch(q);
      if (gifUrl) break;
    }

    console.log("Final GIF URL:", gifUrl);
    return new Response(JSON.stringify({ gifUrl: gifUrl ?? null }), {
      headers: { "Content-Type": "application/json" },
    });

  } catch (error) {
    console.log("Error:", String(error));
    return new Response(JSON.stringify({ gifUrl: null, error: String(error) }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});