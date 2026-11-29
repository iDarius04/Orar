// Funcție Supabase: primește descrierea unei mese („2 sarmale cu mămăligă”) și întoarce caloriile și macronutrienții
// estimați de Claude. Cheia ANTHROPIC_API_KEY stă doar aici, ca secret în Supabase, niciodată în aplicație.
// Supabase verifică automat că cererea vine de la un utilizator autentificat (JWT).
import Anthropic from "npm:@anthropic-ai/sdk@1";
import { z } from "npm:zod@4";
import { zodOutputFormat } from "npm:@anthropic-ai/sdk@1/helpers/zod";

// ===== Instrucțiunile pentru AI =====
// Aici poți lipi regulile din skill-ul tău (porții, alimente pe care le mănânci des etc.).
// După ce schimbi textul, apasă din nou Deploy în Supabase (vezi docs/AI-MANCARE.md).
const INSTRUCTIONS = `You estimate the nutrition of a meal that a person in Romania describes in a few words, usually in Romanian.

Return your best estimate for the whole meal as described: calories (kcal), protein, carbohydrates and fat in grams.

- When the amount is not given, assume a normal single adult portion as served in Romania (home cooking or a typical restaurant or fast-food portion).
- Count everything mentioned, including sides, sauces, bread and drinks.
- Typical Romanian dishes (sarmale, mici, ciorbă, mămăligă, shaorma, papanași, etc.) use their usual recipes and portions.
- In "note", say in Romanian, in at most one short sentence, which portions you assumed (for example "Am presupus 3 sarmale medii și 200 g mămăligă.").
- If the text is not food, return zeros and say so in "note".`;
// ===== Sfârșitul instrucțiunilor =====

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const Macros = z.object({
  kcal: z.number(),
  p: z.number(),
  c: z.number(),
  f: z.number(),
  note: z.string(),
});

const client = new Anthropic(); // citește ANTHROPIC_API_KEY din secretele funcției

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Folosește POST." }, 405);

  let txt = "";
  try {
    txt = String((await req.json()).txt ?? "").trim().slice(0, 300);
  } catch {
    return json({ error: "Cerere invalidă." }, 400);
  }
  if (!txt) return json({ error: "Lipsește descrierea mesei." }, 400);

  try {
    const response = await client.messages.parse({
      model: "claude-opus-5-5",
      max_tokens: 2000,
      output_config: { effort: "low", format: zodOutputFormat(Macros) },
      system: INSTRUCTIONS,
      messages: [{ role: "user", content: txt }],
    });
    if (response.stop_reason === "refusal" || !response.parsed_output) {
      return json({ error: "AI-ul nu a putut estima masa." }, 502);
    }
    const r = response.parsed_output;
    const n = (x: number) => Math.max(0, Math.min(20000, Math.round(x * 10) / 10));
    return json({ kcal: n(r.kcal), p: n(r.p), c: n(r.c), f: n(r.f), note: r.note.slice(0, 200) });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) return json({ error: "Cheia ANTHROPIC_API_KEY nu e validă." }, 500);
    if (e instanceof Anthropic.RateLimitError) return json({ error: "Prea multe cereri, încearcă mai târziu." }, 429);
    if (e instanceof Anthropic.APIError) return json({ error: "Eroare AI: " + e.status }, 502);
    return json({ error: "Eroare neașteptată." }, 500);
  }
});
