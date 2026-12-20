// One switch for the AI that writes the news and runs the SEO agent.
//
// LLM_PROVIDER (repo variable), default "gemini" (the owner asked on
// 20 Dec 2026 to run without the paid Anthropic API):
//   auto       Claude first; if the Anthropic account is out of credit, the
//              key is missing or rejected, or the API is overloaded, the
//              same request goes to Google Gemini (free tier).
//   anthropic  Claude only (the old behaviour).
//   gemini     Gemini only (default).
//
// Gemini needs GEMINI_API_KEY (a free key from https://aistudio.google.com/apikey,
// project without billing = free tier, nothing is ever charged).
// GEMINI_MODEL picks the model; by default the best one the key may use is
// tried first and the next one on a quota/availability error.

import Anthropic from "@anthropic-ai/sdk";

export type Effort = "low" | "medium" | "high";

export type Ask = {
  label: string; // "news" | "seo", for the log
  system: string;
  user: string;
  // A shorter version of the data for Gemini, whose free tier caps input
  // tokens per minute; Claude always gets the full one.
  userCompact?: string;
  schema: object;
  // Rejects a lazy answer (e.g. an empty report) so Gemini's next model tries.
  accept?: (out: unknown) => string | null;
  effort: Effort;
  webSearch?: boolean; // the SEO agent looks at who ranks on top
  maxWebSearches?: number;
};

const CLAUDE_MODEL = "claude-opus-5-5";

// How the last askJson was answered, so a caller can hold back work that
// needs fresh facts from the web when the answer came without a search.
export const lastAnswer: { provider: "anthropic" | "gemini" | ""; model: string; webSearch: boolean } = { provider: "", model: "", webSearch: false };
// Google renames and retires models often, so unless GEMINI_MODEL is set the
// list comes from the API itself: Pro (rarely on the free tier, fails fast),
// then the newest Flash, then Flash-Lite.
async function geminiModels(key: string): Promise<string[]> {
  if (process.env.GEMINI_MODEL) return process.env.GEMINI_MODEL.split(",").map((s) => s.trim()).filter(Boolean);
  const fallback = ["gemini-pro-latest", "gemini-flash-latest", "gemini-3.5-flash-lite", "gemini-flash-lite-latest"];
  try {
    const res = await fetch(`${API}/models?pageSize=1000`, { headers: { "x-goog-api-key": key } });
    if (!res.ok) return fallback;
    const data = (await res.json()) as { models?: { name: string; supportedGenerationMethods?: string[] }[] };
    const names = (data.models ?? [])
      .filter((m) => m.supportedGenerationMethods?.includes("generateContent"))
      .map((m) => m.name.replace(/^models\//, ""))
      .filter((n) => /^gemini-\d+(\.\d+)?-(pro|flash|flash-lite)$/.test(n));
    const ver = (n: string) => Number(n.match(/^gemini-(\d+(?:\.\d+)?)/)![1]);
    const kind = (n: string) => (n.endsWith("-pro") ? 0 : n.endsWith("-flash") ? 1 : 2);
    names.sort((a, b) => kind(a) - kind(b) || ver(b) - ver(a));
    const list = [...new Set(["gemini-pro-latest", ...names.filter((n) => kind(n) === 0).slice(0, 1), ...names.filter((n) => kind(n) === 1).slice(0, 3), "gemini-flash-latest", ...names.filter((n) => kind(n) === 2).slice(0, 2), "gemini-flash-lite-latest"])];
    console.log(`Gemini models to try: ${list.join(", ")}`);
    return list;
  } catch {
    return fallback;
  }
}

export async function askJson<T>(ask: Ask): Promise<T> {
  const mode = (process.env.LLM_PROVIDER || "gemini").toLowerCase();
  const hasClaude = !!process.env.ANTHROPIC_API_KEY;
  const hasGemini = !!process.env.GEMINI_API_KEY;

  if (mode === "gemini") return gemini<T>(ask);
  if (mode === "anthropic") return claude<T>(ask);

  if (hasClaude) {
    try {
      return await claude<T>(ask);
    } catch (e) {
      if (!hasGemini || !claudeUnavailable(e)) throw e;
      console.log(`Claude unavailable (${short(e)}); switching to Gemini.`);
    }
  }
  if (hasGemini) return gemini<T>(ask);
  throw new Error("No AI provider: set ANTHROPIC_API_KEY or GEMINI_API_KEY");
}

// Out of credit, bad key, rate/overload: errors the other provider fixes.
function claudeUnavailable(e: unknown): boolean {
  const status = (e as { status?: number })?.status;
  const text = String((e as Error)?.message ?? e);
  return (
    /credit balance|billing|quota|overloaded|rate.?limit/i.test(text) ||
    status === 401 ||
    status === 402 ||
    status === 403 ||
    status === 429 ||
    status === 529 ||
    (status !== undefined && status >= 500)
  );
}

function short(e: unknown): string {
  return String((e as Error)?.message ?? e).replace(/\s+/g, " ").slice(0, 400);
}

// ---------- Claude ----------

async function claude<T>(ask: Ask): Promise<T> {
  const client = new Anthropic();
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: "user", content: ask.user }];
  for (let turn = 0; turn < 6; turn++) {
    const stream = client.beta.messages.stream({
      model: CLAUDE_MODEL,
      max_tokens: 64000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      thinking: { type: "adaptive" },
      output_config: { effort: ask.effort, format: { type: "json_schema", schema: ask.schema } },
      ...(ask.webSearch
        ? {
            tools: [
              {
                type: "web_search_20260318",
                name: "web_search",
                max_uses: ask.maxWebSearches ?? 10,
                // No user_location: the API does not accept country UZ.
              },
            ],
          }
        : {}),
      system: ask.system,
      messages,
    } as Parameters<typeof client.beta.messages.stream>[0]);
    const msg = await stream.finalMessage();
    const cost = (msg.usage.input_tokens * 4 + msg.usage.output_tokens * 20) / 1e6; // Opus 5.5: $4 / $20 per MTok
    console.log(`[${ask.label}] Claude tokens: in ${msg.usage.input_tokens}, out ${msg.usage.output_tokens}, effort ${ask.effort}, about $${cost.toFixed(3)}`);
    if (msg.stop_reason === "pause_turn") {
      messages.push({ role: "assistant", content: msg.content });
      continue;
    }
    if (msg.stop_reason === "refusal") throw new Error("Claude declined the request");
    if (msg.stop_reason === "max_tokens") throw new Error("Claude ran out of output tokens");
    const text = msg.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    Object.assign(lastAnswer, { provider: "anthropic", model: CLAUDE_MODEL, webSearch: !!ask.webSearch });
    return JSON.parse(text) as T;
  }
  throw new Error("Claude did not finish in 6 turns");
}

// ---------- Gemini ----------

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const API = "https://generativelanguage.googleapis.com/v1beta";

async function gemini<T>(ask: Ask): Promise<T> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY is not set");
  let last: unknown;
  let weak: T | undefined;
  for (const model of await geminiModels(key)) {
    try {
      const out = await geminiModel<T>(model, key, ask);
      const problem = ask.accept?.(out);
      if (problem) {
        weak ??= out;
        last = new Error(`Gemini ${model}: weak answer (${problem})`);
        console.log(`[${ask.label}] ${String((last as Error).message)}; trying the next model.`);
        continue;
      }
      return out;
    } catch (e) {
      last = e;
      const status = (e as HttpError).status;
      // 404: no such model; 403/429: not on this key's free tier or out of today's quota; 5xx: busy.
      if (status === 404 || status === 403 || status === 429 || status >= 500 || e instanceof SyntaxError || /empty answer/.test(String(e))) {
        console.log(`[${ask.label}] Gemini ${model}: ${short(e)}; trying the next model.`);
        continue;
      }
      throw e;
    }
  }
  if (weak !== undefined) {
    console.log(`[${ask.label}] No model gave a full answer; using the first weak one.`);
    return weak;
  }
  throw last;
}

async function geminiModel<T>(model: string, key: string, ask: Ask): Promise<T> {
  const thinking = { low: 2048, medium: 8192, high: 24576 }[ask.effort];
  const base = {
    systemInstruction: { parts: [{ text: ask.system }] },
    contents: [{ role: "user", parts: [{ text: ask.userCompact ?? ask.user }] }],
  };
  console.log(`[${ask.label}] Gemini ${model}: prompt about ${Math.round((ask.system.length + (ask.userCompact ?? ask.user).length) / 4 / 1000)}k tokens`);
  // Best first: schema-enforced JSON with Google Search; each step down
  // drops what an older model may refuse, the schema then goes in the prompt.
  const variants = [
    { search: !!ask.webSearch, schema: true },
    { search: !!ask.webSearch, schema: false },
    { search: false, schema: true },
  ].filter((v, i, a) => a.findIndex((w) => w.search === v.search && w.schema === v.schema) === i);

  let last: unknown;
  let searchRefused = false;
  for (const v of variants) {
    if (v.search && searchRefused) continue;
    const body = {
      ...base,
      ...(v.schema
        ? {}
        : {
            contents: [
              {
                role: "user",
                parts: [{ text: `${ask.userCompact ?? ask.user}\n\nAnswer with one JSON object only (no markdown fence), exactly matching this JSON Schema:\n${JSON.stringify(ask.schema)}` }],
              },
            ],
          }),
      ...(v.search ? { tools: [{ google_search: {} }] } : {}),
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 65536,
        thinkingConfig: { thinkingBudget: thinking, includeThoughts: true },
        ...(v.schema ? { responseMimeType: "application/json", responseJsonSchema: ask.schema } : v.search ? {} : { responseMimeType: "application/json" }),
      },
    };
    try {
      const out = await call(model, key, body);
      console.log(`[${ask.label}] Gemini ${model} (search ${v.search ? "on" : "off"}, schema ${v.schema ? "enforced" : "in prompt"}): tokens in ${out.usage?.promptTokenCount ?? "?"}, out ${out.usage?.candidatesTokenCount ?? "?"}, free tier`);
      const parsed = parseJson<T>(out.text);
      Object.assign(lastAnswer, { provider: "gemini", model, webSearch: v.search });
      return parsed;
    } catch (e) {
      last = e;
      // Google Search grounding has its own, smaller free quota: a 429
      // with search on is retried without it before giving up on the model.
      if (v.search && (e as HttpError).status === 429) {
        console.log(`[${ask.label}] Gemini ${model}: no free search quota (${short(e)}); answering without Google Search.`);
        searchRefused = true;
        continue;
      }
      if ((e as HttpError).status === 400 && !/API_KEY_INVALID|API key not valid/.test(String(e))) {
        console.log(`[${ask.label}] Gemini ${model} refused this request shape (${short(e)}); simplifying.`);
        continue;
      }
      throw e;
    }
  }
  throw last;
}

async function call(model: string, key: string, body: object): Promise<{ text: string; usage?: { promptTokenCount?: number; candidatesTokenCount?: number } }> {
  for (let attempt = 0; ; attempt++) {
    // Streamed (SSE) with thought summaries on, so bytes keep flowing while
    // the model thinks: a plain request sent nothing for 5+ minutes and
    // Node's fetch gave up waiting for the headers.
    let res: Response;
    try {
      res = await fetch(`${API}/models/${model}:streamGenerateContent?alt=sse`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(900_000),
      });
    } catch (e) {
      if (attempt < 2) {
        console.log(`Gemini ${model}: network error (${short(e)}), retrying`);
        continue;
      }
      throw new HttpError(599, `network: ${short(e)}`);
    }
    const raw = await res.text();
    if (!res.ok) {
      // A short per-minute limit: wait and retry; a daily one: give up on this model.
      if ((res.status === 503 && attempt < 4) || (res.status === 429 && attempt < 2 && !/per.?day|PerDay|limit: 0/i.test(raw))) {
        const wait = 30_000 * (attempt + 1);
        console.log(`Gemini ${model}: ${res.status}, retrying in ${wait / 1000}s`);
        await new Promise((r) => setTimeout(r, wait));
        continue;
      }
      const quota = [...raw.matchAll(/"quotaId":\s*"([^"]+)"/g)].map((m) => m[1]).join(", ");
      let message = raw;
      try {
        message = JSON.parse(raw).error?.message ?? raw;
      } catch {}
      throw new HttpError(res.status, `${res.status}${quota ? ` [quota: ${quota}]` : ""} ${message.replace(/\s+/g, " ").replace(/For more information.*$/, "").slice(0, 300)}`);
    }
    let text = "";
    let finish = "";
    let usage: { promptTokenCount?: number; candidatesTokenCount?: number } | undefined;
    let block = "";
    for (const line of raw.split("\n")) {
      if (!line.startsWith("data:")) continue;
      const chunk = JSON.parse(line.slice(5));
      const cand = chunk.candidates?.[0];
      for (const p of cand?.content?.parts ?? []) if (!p.thought && typeof p.text === "string") text += p.text;
      if (cand?.finishReason) finish = cand.finishReason;
      if (chunk.usageMetadata) usage = chunk.usageMetadata;
      if (chunk.promptFeedback?.blockReason) block = chunk.promptFeedback.blockReason;
    }
    if (!text) throw new Error(`Gemini ${model} gave an empty answer (finish: ${finish || block || "?"})`);
    if (finish && finish !== "STOP") console.log(`Gemini ${model}: finish reason ${finish}`);
    return { text, usage };
  }
}

function parseJson<T>(text: string): T {
  const t = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  try {
    return JSON.parse(t) as T;
  } catch {
    const a = t.indexOf("{");
    const b = t.lastIndexOf("}");
    if (a >= 0 && b > a) return JSON.parse(t.slice(a, b + 1)) as T;
    throw new SyntaxError(`Not JSON: ${t.slice(0, 200)}`);
  }
}
