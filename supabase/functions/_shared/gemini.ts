// Google retired gemini-2.5-flash on December 1, 2026; this is its replacement.
export const GEMINI_MODEL = "gemini-3.5-flash-lite";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export type GeminiResult = { ok: true; text: string } | { ok: false; busy: boolean };

// Asks Gemini for text, retrying when it is briefly overloaded (503 or 429).
export async function askGemini(options: {
  system: string;
  prompt: string;
  json?: boolean;
  attempts?: number;
}): Promise<GeminiResult> {
  const { system, prompt, attempts = 4 } = options;
  let busy = false;

  for (let attempt = 1; attempt <= attempts; attempt++) {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": Deno.env.get("GEMINI_API_KEY")!,
        },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: {
            // Thinking counts toward this limit, so leave plenty of room.
            maxOutputTokens: 24576,
            thinkingConfig: { thinkingLevel: "LOW" },
            ...(options.json ? { responseMimeType: "application/json" } : {}),
          },
        }),
      }
    );

    if (response.ok) {
      const data = await response.json();
      const candidate = data.candidates?.[0];
      const text = (candidate?.content?.parts ?? [])
        .filter((p: any) => typeof p.text === "string" && !p.thought)
        .map((p: any) => p.text)
        .join("");
      // Anything but STOP means the answer was cut off or blocked.
      if (text && (!candidate.finishReason || candidate.finishReason === "STOP")) {
        return { ok: true, text };
      }
      console.log("Gemini answer unusable, finishReason:", candidate?.finishReason);
      return { ok: false, busy: false };
    }

    busy = response.status === 503 || response.status === 429;
    console.log(`Gemini attempt ${attempt} failed:`, response.status, (await response.text()).slice(0, 500));
    if (!busy) return { ok: false, busy: false };
    if (attempt < attempts) await sleep(1000 * 2 ** (attempt - 1)); // 1s, 2s, 4s
  }
  return { ok: false, busy };
}
