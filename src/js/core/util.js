// Ajutoare fără interfață: text, numere, date. Se încarcă înaintea celorlalte fișiere din src/js.
// Textele sunt salvate cu entități HTML (&amp; &lt; ...). &amp; se decodează ultimul, altfel „&amp;lt;”
// (adică textul „&lt;” tastat de utilizator) ar deveni „<”.
const ttUnesc = (s) =>
  String(s == null ? "" : s)
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
// Id numeric unic, chiar și când se adaugă mai multe lucruri în aceeași milisecundă.
let idLast = 0;
const newId = () => (idLast = Math.max(Date.now(), idLast + 1));
// „1 tură”, „3 ture”, „21 de ture”.
const plural = (n, one, many) => {
  const r = Math.abs(n) % 100;
  return n + " " + (n == 1 ? one : (r >= 20 || (r == 0 && n != 0) ? "de " : "") + many);
};
// Numere cu virgulă: 6.5 → „6,5”; cel mult `d` zecimale.
const nr = (n, d = 1) => n.toLocaleString("ro-RO", { maximumFractionDigits: d });
// „a”, „a și b”, „a, b și c”.
const andList = (l) => (l.length > 1 ? l.slice(0, -1).join(", ") + " și " : "") + (l[l.length - 1] || "");
// Prima literă mare.
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : "");
const MONTHS = [
  "ianuarie",
  "februarie",
  "martie",
  "aprilie",
  "mai",
  "iunie",
  "iulie",
  "august",
  "septembrie",
  "octombrie",
  "noiembrie",
  "decembrie",
];
// Zilele „AAAA-LL-ZZ” sunt calculate în UTC, ca să nu depindă de fusul orar sau de schimbarea orei.
const kDate = (k) => new Date(k + "T00:00:00Z"),
  kDow = (k) => (kDate(k).getUTCDay() + 6) % 7,
  // „luni, 7 decembrie”
  kLong = (k) => D[kDow(k)].toLowerCase() + ", " + kDay(k),
  // „7 decembrie” (cu anul, dacă nu e cel curent al datei de comparat)
  kDay = (k) => +k.slice(8) + " " + MONTHS[+k.slice(5, 7) - 1],
  // „7 dec.”
  kShort = (k) => +k.slice(8) + " " + MONTHS[+k.slice(5, 7) - 1].slice(0, 3),
  // „lu, 7 dec.”
  kMid = (k) => DS[kDow(k)].toLowerCase() + ", " + kShort(k);
