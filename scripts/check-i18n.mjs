// Compares every language against the English skeleton (docs/i18n.md §5). Exits 1 on any problem.
// Usage: node scripts/check-i18n.mjs   (npm test runs it)
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const LANGS = ["ko", "ja", "zh", "de", "fr"];
const problems = [];
const warnings = [];
const holes = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(",");

/* ---------- UI strings ---------- */
const read = (l) => JSON.parse(readFileSync(join(root, "src/i18n", `${l}.json`), "utf8"));
const en = read("en");
for (const [k, v] of Object.entries(en)) if (!String(v).trim()) problems.push(`en.json: ${k}: empty`);
for (const l of LANGS) {
  const t = read(l);
  for (const k of Object.keys(en)) {
    if (!(k in t)) { problems.push(`${l}.json: ${k}: missing`); continue; }
    if (!String(t[k]).trim()) problems.push(`${l}.json: ${k}: empty`);
    if (holes(t[k]) !== holes(en[k])) problems.push(`${l}.json: ${k}: placeholders {${holes(t[k])}} ≠ English {${holes(en[k])}}`);
    // same as English with letters in it: often a shared word (Tofu, Protein), sometimes a forgotten translation
    if (t[k] === en[k] && /[A-Za-z]{3}/.test(en[k])) warnings.push(`${l}.json: ${k}: same as English ("${en[k]}")`);
  }
  for (const k of Object.keys(t)) if (!(k in en)) problems.push(`${l}.json: ${k}: not in en.json`);
}

/* ---------- Claude prompts ---------- */
// the prompt files use extensionless imports (Vercel needs that), so bundle each one with esbuild before importing
const { build } = await import("esbuild");
const mod = async (file) => {
  const out = await build({ entryPoints: [join(root, file)], bundle: true, format: "esm", platform: "neutral", write: false, logLevel: "silent" });
  return import("data:text/javascript;base64," + Buffer.from(out.outputFiles[0].text).toString("base64"));
};
const schema = await mod("api/_prompts/schema.ts");
const sample = { log: { text: "TEXT", hour: 12, cards: "CARDS" }, recalc: { cards: "CARDS" } };
const load = async (l) => (await mod(`api/_prompts/${l}.ts`))[l];
const base = await load("en");
for (const l of ["en", ...LANGS]) {
  const p = await load(l);
  if (!p || typeof p.log !== "function" || typeof p.recalc !== "function") { problems.push(`_prompts/${l}.ts: must export ${l} with log and recalc`); continue; }
  for (const [mode, format] of [["log", schema.LOG_FORMAT], ["recalc", schema.RECALC_FORMAT]]) {
    const s = p[mode](sample[mode]);
    const n = base[mode](sample[mode]).length;
    if (s.length !== n) problems.push(`_prompts/${l}.ts: ${mode} has ${s.length} sections, English has ${n}`);
    const text = s.join("\n");
    if (text.split(format).length !== 2) problems.push(`_prompts/${l}.ts: ${mode} must contain the shared output format exactly once`);
    if (!text.includes("CARDS")) problems.push(`_prompts/${l}.ts: ${mode} doesn't include the cards input`);
    if (mode === "log") {
      if (!text.includes("TEXT")) problems.push(`_prompts/${l}.ts: log doesn't include the user's text`);
      for (const code of schema.MEAL_CODES) if (!text.includes(code)) problems.push(`_prompts/${l}.ts: log doesn't list meal code ${code}`);
    }
  }
}

for (const w of warnings) console.log("warn  " + w);
for (const p of problems) console.log("FAIL  " + p);
console.log(`i18n check: ${Object.keys(en).length} keys × ${LANGS.length + 1} languages, ${problems.length} problems, ${warnings.length} warnings`);
process.exit(problems.length ? 1 : 0);
