// Funcție Supabase: primește descrierea unei mese („2 sarmale cu mămăligă”) și întoarce caloriile și macronutrienții
// estimați de Claude. Cheia ANTHROPIC_API_KEY stă doar aici, ca secret în Supabase, niciodată în aplicație.
// Funcția verifică singură utilizatorul (getUser cu tokenul celui care cheamă) și are o limită zilnică
// pe utilizator (tabelul ai_usage din supabase/schema.sql), ca nimeni să nu poată consuma creditul AI.
import Anthropic from "npm:@anthropic-ai/sdk@1";
import { createClient } from "npm:@supabase/supabase-js@2";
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

const MAX_TXT = 300; // caractere în descrierea mesei
const MAX_BODY = 2000; // octeți în corpul cererii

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

  // 1. Cine cheamă? Verificăm tokenul aici, nu doar în gateway (merge și dacă „Verify JWT” e oprit).
  const auth = req.headers.get("Authorization") ?? "";
  const token = auth.replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Trebuie să fii conectat." }, 401);
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!, {
    global: { headers: { Authorization: "Bearer " + token } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: u, error: ue } = await sb.auth.getUser(token);
  if (ue || !u?.user) return json({ error: "Sesiune invalidă. Conectează-te din nou." }, 401);

  // 2. Cererea: JSON mic, cu un text scurt.
  let txt = "";
  try {
    const raw = await req.text();
    if (raw.length > MAX_BODY) return json({ error: "Cerere prea mare." }, 413);
    const t = JSON.parse(raw)?.txt;
    if (typeof t !== "string") return json({ error: "Cerere invalidă." }, 400);
    txt = t.trim();
  } catch {
    return json({ error: "Cerere invalidă." }, 400);
  }
  if (!txt) return json({ error: "Lipsește descrierea mesei." }, 400);
  if (txt.length > MAX_TXT) return json({ error: `Descrierea e prea lungă (max. ${MAX_TXT} caractere).` }, 400);

  // 3. Limita zilnică (contorul e în baza de date, nu în memorie: funcția poate rula în mai multe instanțe).
  const { data: left, error: qe } = await sb.rpc("ai_take");
  if (qe) {
    console.error("ai_take:", qe.message);
    return json({ error: "Limita zilnică nu poate fi verificată (rulează schema.sql)." }, 500);
  }
  if (left == null || left < 0) return json({ error: "Ai atins limita zilnică de calcule cu AI. Încearcă mâine." }, 429);

  try {
    const response = await client.messages.parse({
      model: "claude-opus-5-5",
      // Gândirea (activă mereu la acest model) intră și ea în max_tokens; răspunsul în sine e ~60 de tokeni.
      max_tokens: 1024,
      output_config: { effort: "low", format: zodOutputFormat(Macros) },
      system: INSTRUCTIONS,
      messages: [{ role: "user", content: txt }],
    });
    if (response.stop_reason === "refusal" || !response.parsed_output) {
      return json({ error: "AI-ul nu a putut estima masa." }, 502);
    }
    const r = response.parsed_output;
    // Validare strictă: numere finite, în limite realiste pentru o masă; altfel nu salvăm nimic.
    const ok = (x: unknown, max: number) => typeof x === "number" && Number.isFinite(x) && x >= 0 && x <= max;
    if (!ok(r.kcal, 10000) || !ok(r.p, 1000) || !ok(r.c, 1500) || !ok(r.f, 1000) || typeof r.note !== "string") {
      return json({ error: "AI-ul a întors valori invalide." }, 502);
    }
    const n = (x: number) => Math.round(x * 10) / 10;
    const note = r.note.replace(/[\u0000-\u001f]/g, " ").trim().slice(0, 200);
    return json({ kcal: n(r.kcal), p: n(r.p), c: n(r.c), f: n(r.f), note });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) {
      // Detaliul rămâne în logurile funcției, nu ajunge la cel care cheamă.
      console.error("ANTHROPIC_API_KEY invalidă");
      return json({ error: "Calculul cu AI nu e configurat corect." }, 500);
    }
    if (e instanceof Anthropic.RateLimitError) return json({ error: "Prea multe cereri, încearcă mai târziu." }, 429);
    if (e instanceof Anthropic.APIError) return json({ error: "Eroare AI: " + e.status }, 502);
    return json({ error: "Eroare neașteptată." }, 500);
  }
});
