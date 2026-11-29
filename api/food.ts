// Vercel Edge Function: POST /api/food
// Keeps the Anthropic API key on the server. When Supabase is configured, only signed-in users may call it,
// at most FOOD_DAILY_LIMIT (default 50) times per 48-hour window that starts at their first call.
export const config = { runtime: "edge" };

interface CardCtx {
  id: string;
  meal: string;
  items: string[];
}
interface Body {
  mode: "log" | "recalc";
  lang?: "ko" | "en";
  text?: string;
  image?: string; // data URL (jpeg/png/webp), already downscaled by the client
  hour?: number;
  cards?: CardCtx[];
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

/** checks the user's token and counts this call (see bump_food_calls in supabase/schema.sql) */
async function admit(req: Request): Promise<Response | null> {
  const url = process.env.SUPABASE_URL;
  const anon = process.env.SUPABASE_ANON_KEY;
  if (!url || !anon) return null; // local development without Supabase
  const auth = req.headers.get("authorization") ?? "";
  if (!auth.startsWith("Bearer ")) return json(401, { error: "not_signed_in" });
  // counts calls in a 48-hour window that starts at the user's first call (see supabase/schema.sql)
  const r = await fetch(`${url}/rest/v1/rpc/bump_food_calls`, {
    method: "POST",
    headers: { authorization: auth, apikey: anon, "content-type": "application/json" },
    body: "{}",
  });
  if (r.status === 401 || r.status === 403) return json(401, { error: "not_signed_in" });
  if (!r.ok) return json(502, { error: "rate_check_failed" });
  const n = Number(await r.json());
  return n > (Number(process.env.FOOD_DAILY_LIMIT) || 50) ? json(429, { error: "daily_limit" }) : null;
}

function logPrompt(b: Body): string {
  const cards = b.cards?.length ? JSON.stringify(b.cards.slice(0, 12)) : "없음";
  const langRule = b.lang === "en" ? "Write name, title and reply in English. " : "한국어로, ";
  return [
    "너는 단백질 기록 도우미야. 사용자가 오늘 먹은 음식을 글이나 사진으로 알려줘. 각 음식의 단백질(g)과 칼로리(kcal)를 추정해.",
    "규칙: 스위스에서 흔한 제품과 일반 1인분 기준. 양이 없으면 보통 1인분으로 가정하고, 그 가정을 reply에 짧게 밝혀. 사진이면 보이는 양으로 추정해. 먹은 음식이 아니거나 알아볼 수 없으면 items는 빈 배열로 두고 reply로 다시 물어봐. 단백질은 소수점 한 자리, 칼로리는 정수.",
    `${langRule}오직 이 JSON만 답해: {"action":"new 또는 append","target":"append일 때 덧붙일 카드 id","meal":"아침|간식|점심|저녁|추가 중 하나","title":"이 식사를 대표하는 짧은 이름","items":[{"name":"음식 이름과 추정 양","g":단백질 그램 숫자,"kcal":숫자}],"reply":"한두 문장"}`,
    "g는 음식 무게가 아니라 그 음식에 든 단백질의 그램 수야. 음식 무게는 name에만 적어.",
    `meal은 사용자가 말한 끼니를 따르고, 말하지 않았으면 현재 시각 ${b.hour ?? 12}시 기준으로 고르되 간식이면 간식으로 해.`,
    `오늘 이미 만든 식사 카드: ${cards}`,
    'action 규칙: 이미 있는 카드와 같은 끼니에 더 먹었다는 말(예: "추가로", "~도 먹었어", "그리고")이거나 같은 식사의 연장이면 append로 하고 target에 그 카드 id를 넣어. items에는 새로 먹은 것만 넣고, title은 합친 식사를 대표하는 이름으로 다시 지어. 다른 끼니이거나 따로 먹은 식사면 new.',
    "",
    `사용자 입력: ${(b.text ?? "").slice(0, 1000) || "(사진만 보냄)"}`,
  ].join("\n");
}

function recalcPrompt(b: Body): string {
  return [
    "아래는 사용자가 오늘 먹은 식사 카드야. 각 음식의 단백질(g)과 칼로리(kcal)를 스위스에서 흔한 제품과 일반 1인분 기준으로 추정해. 음식 이름에 적힌 양을 그대로 따르고, 단백질은 소수점 한 자리, 칼로리는 정수로.",
    '오직 이 JSON만 답해: {"cards":[{"id":"카드 id","items":[{"name":"음식 이름 그대로","g":단백질 그램 숫자,"kcal":숫자}]}]}',
    "g는 음식 무게가 아니라 그 음식에 든 단백질의 그램 수야.",
    "",
    `카드: ${JSON.stringify((b.cards ?? []).slice(0, 12))}`,
  ].join("\n");
}

function parseJson(text: string): unknown {
  const s = text.replace(/```(json)?/g, "");
  const i = s.indexOf("{"), j = s.lastIndexOf("}");
  if (i < 0 || j < i) throw new Error("invalid_json");
  return JSON.parse(s.slice(i, j + 1));
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return json(500, { error: "server_not_configured" });
  const denied = await admit(req);
  if (denied) return denied;

  let b: Body;
  try {
    b = (await req.json()) as Body;
  } catch {
    return json(400, { error: "bad_request" });
  }
  if (b.mode !== "log" && b.mode !== "recalc") return json(400, { error: "bad_request" });

  const content: unknown[] = [];
  if (b.mode === "log" && b.image) {
    const m = b.image.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!m || m[2].length > 5_000_000) return json(400, { error: "bad_image" });
    content.push({ type: "image", source: { type: "base64", media_type: m[1], data: m[2] } });
  }
  content.push({ type: "text", text: b.mode === "log" ? logPrompt(b) : recalcPrompt(b) });

  const r = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: process.env.ANTHROPIC_MODEL || "claude-haiku-5-5",
      // Haiku 5.5 thinks by default and thinking tokens count toward max_tokens,
      // so leave plenty of room and keep effort low for this simple estimate.
      max_tokens: 16000,
      output_config: { effort: "low" },
      messages: [{ role: "user", content }],
    }),
  });
  if (r.status === 429) return json(429, { error: "rate_limited" });
  if (!r.ok) return json(502, { error: "upstream_error" });
  const data = (await r.json()) as { stop_reason?: string; content?: { type: string; text?: string }[] };
  if (data.stop_reason === "max_tokens") console.error("food: answer cut off at max_tokens");
  const text = (data.content ?? []).filter((c) => c.type === "text").map((c) => c.text ?? "").join("");
  try {
    return json(200, parseJson(text));
  } catch {
    return json(502, { error: "invalid_json" });
  }
}
