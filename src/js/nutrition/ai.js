// Mâncare: calculul automat cu AI pentru mesele scrise în cuvinte.
// Aplicația cere funcției Supabase „estimate-macros” (supabase/functions/estimate-macros) să estimeze valorile.
// Cheia AI nu e niciodată în aplicație: stă ca secret în Supabase. Vezi docs/AI-MANCARE.md.
const nutAsking = new Set(),
  nutAIfail = new Set();
let nutAIerr = "";
async function nutAI(id) {
  const e0 = ND().log.find((x) => x.id == id);
  if (!SB || !UID || !e0 || !e0.txt || e0.v || nutAsking.has(id)) return;
  nutAsking.add(id);
  nutAIdraw();
  try {
    const { data, error } = await SB.functions.invoke("estimate-macros", { body: { txt: e0.txt } });
    if (error) throw error;
    const e = ND().log.find((x) => x.id == id),
      v = nutVals(data);
    // Salvăm doar dacă între timp nu ai schimbat textul sau nu ai scris valorile de mână.
    if (e && !e.v && e.txt == e0.txt) {
      if (v) {
        e.v = v;
        e.ai = 1;
        if (data.note) e.note = String(data.note).slice(0, 200);
        save();
        nutAIerr = "";
      } else {
        nutAIfail.add(id);
        nutAIerr = data && data.note ? String(data.note).slice(0, 200) : "AI-ul nu a putut estima această masă.";
      }
    }
  } catch (err) {
    nutAIfail.add(id);
    nutAIerr = await nutAIerrMsg(err);
  }
  nutAsking.delete(id);
  nutAIdraw();
}
// Mesele se văd și în widgetul de pe Azi, de unde se pot scrie.
const nutAIdraw = () => (mtab == "n" || mtab == "a") && render();
// Mesajul pentru o eroare a funcției AI. La 429 (limita zilnică sau prea multe cereri) arătăm mesajul
// serverului: supabase-js pune răspunsul în error.context, cu JSON-ul { error: "..." }. Fără internet spunem asta.
async function nutAIerrMsg(err) {
  if (typeof navigator == "object" && navigator.onLine === false)
    return "Nu ai internet acum. Încearcă din nou când revine, sau scrie valorile de mână.";
  const generic = "Calculul cu AI nu a mers acum. Apasă pe masă și încearcă din nou, sau scrie valorile de mână.",
    res = err && err.context;
  if (!res || res.status != 429) return generic;
  try {
    const j = await (typeof res.clone == "function" ? res.clone() : res).json();
    if (j && typeof j.error == "string" && j.error.trim()) return j.error.trim().slice(0, 200);
  } catch (x) {}
  return generic;
}
// Mesele rămase „de calculat” (de ex. scrise offline) se calculează când deschizi tabul sau când revine internetul.
function nutAIpending() {
  nutPending().forEach((e) => {
    if (!nutAIfail.has(e.id)) nutAI(e.id);
  });
}
