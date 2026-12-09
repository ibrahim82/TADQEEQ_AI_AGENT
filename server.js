// Tadqeeq hosted server: serves the page and runs the AI calls with your own API key.
// Judges open the link and use it with no sign-in.
// Run: npm install && ANTHROPIC_API_KEY=... node server.js   (then open http://localhost:3000)
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");
const Anthropic = require("@anthropic-ai/sdk");
const E = require("./engine.js");

const PORT = Number(process.env.PORT || 3000);
const MODEL = process.env.TADQEEQ_MODEL || "claude-opus-5-5";
const EFFORT = process.env.TADQEEQ_EFFORT || "medium";
const DAILY_CAP = Number(process.env.TADQEEQ_DAILY_CALLS || 600); // protects the API budget
const PER_IP_PER_HOUR = Number(process.env.TADQEEQ_IP_CALLS || 120);
const MAX_TOOL_ROUNDS = 12;

const HAS_KEY = Boolean(process.env.ANTHROPIC_API_KEY || process.env.ANTHROPIC_AUTH_TOKEN);
if (!HAS_KEY) console.error("ANTHROPIC_API_KEY is not set: AI calls will fail until it is added to the host's environment variables.");
const client = new Anthropic();
const STATIC = { "/": "index.html", "/index.html": "index.html", "/engine.js": "engine.js", "/samples.js": "samples.js" };
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8" };

const CALC_TOOL = {
  name: "calc",
  description: "Evaluate one arithmetic expression exactly. Supports + - * / ^ ( ) sqrt() abs() pi. Use it for every calculation instead of mental arithmetic.",
  input_schema: { type: "object", properties: { expression: { type: "string" } }, required: ["expression"], additionalProperties: false },
  strict: true,
};

let day = new Date().toISOString().slice(0, 10), dayCalls = 0;
const ipHits = new Map();
function allow(ip) {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== day) { day = today; dayCalls = 0; }
  const now = Date.now(), list = (ipHits.get(ip) || []).filter((t) => now - t < 3600e3);
  if (dayCalls >= DAILY_CAP || list.length >= PER_IP_PER_HOUR) return false;
  list.push(now); ipHits.set(ip, list); dayCalls++;
  return true;
}

function send(res, code, obj) { res.writeHead(code, { "content-type": "application/json", "cache-control": "no-store" }); res.end(JSON.stringify(obj)); }

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on("data", (c) => { size += c.length; if (size > limit) { reject(new Error("too_large")); req.destroy(); } else chunks.push(c); });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

// One request from the page: a prompt, optional page photos, optional calculator.
// Manual tool loop so every calculator call is logged and returned to the page.
async function ask({ prompt, images, calc }) {
  const content = [];
  for (const img of images || []) {
    if (img.media_type === "application/pdf") { content.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data: img.data } }); continue; }
    if (!["image/png", "image/jpeg", "image/webp", "image/gif"].includes(img.media_type)) throw new Error("bad_image");
    content.push({ type: "image", source: { type: "base64", media_type: img.media_type, data: img.data } });
  }
  content.push({ type: "text", text: prompt });
  const messages = [{ role: "user", content }];
  const toolCalls = [];
  const usage = { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 0 };
  for (let round = 0; round <= MAX_TOOL_ROUNDS; round++) {
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      output_config: { effort: EFFORT },
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      ...(calc ? { tools: [CALC_TOOL] } : {}),
      messages,
    });
    for (const k of Object.keys(usage)) usage[k] += (response.usage && response.usage[k]) || 0;
    if (response.stop_reason === "refusal") throw new Error("refused");
    if (response.stop_reason === "max_tokens") throw new Error("too_long");
    const uses = response.content.filter((b) => b.type === "tool_use");
    if (response.stop_reason !== "tool_use" || !uses.length) {
      const text = response.content.filter((b) => b.type === "text").map((b) => b.text).join("");
      return { text, toolCalls, usage, model: response.model };
    }
    messages.push({ role: "assistant", content: response.content });
    const results = uses.map((u) => {
      if (u.name !== "calc" || typeof (u.input && u.input.expression) !== "string") return { type: "tool_result", tool_use_id: u.id, content: "Unknown tool or bad input.", is_error: true };
      try { const r = E.calc(u.input.expression); toolCalls.push({ expression: u.input.expression, result: r }); return { type: "tool_result", tool_use_id: u.id, content: String(r) }; }
      catch (e) { toolCalls.push({ expression: u.input.expression, result: "error: " + e.message }); return { type: "tool_result", tool_use_id: u.id, content: "Error: " + e.message, is_error: true }; }
    });
    messages.push({ role: "user", content: results });
  }
  throw new Error("tool_loop");
}

const MESSAGES = {
  too_large: "The upload is too large. Use a smaller PDF or fewer pages (under 20 MB in total).",
  bad_image: "Use a PDF, or PNG, JPEG or WebP photos.",
  refused: "The AI model declined this request.",
  too_long: "The paper is too long for one check. Split it into two parts.",
  tool_loop: "The agent used the calculator too many times. Try again.",
  limit: "The demo has reached its usage limit for now. Try again later.",
};

http.createServer(async (req, res) => {
  const url = req.url.split("?")[0];
  if (req.method === "GET" && STATIC[url]) {
    const file = path.join(__dirname, STATIC[url]);
    res.writeHead(200, { "content-type": TYPES[path.extname(file)], "cache-control": "no-cache" });
    return fs.createReadStream(file).pipe(res);
  }
  if (req.method === "GET" && url === "/api/health") return send(res, 200, { ok: HAS_KEY, model: MODEL, ...(HAS_KEY ? {} : { error: "The server's AI key is not set up." }) });
  if (req.method === "POST" && url === "/api/ask") {
    const ip = (req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
    if (!allow(ip)) return send(res, 429, { error: MESSAGES.limit });
    try {
      const body = JSON.parse(await readBody(req, 30 * 1024 * 1024));
      if (typeof body.prompt !== "string" || body.prompt.length > 200000) return send(res, 400, { error: "Bad request." });
      const out = await ask(body);
      console.log(new Date().toISOString(), "ask ok", out.model, "in", out.usage.input_tokens, "out", out.usage.output_tokens, "calc", out.toolCalls.length); // no paper text is logged
      return send(res, 200, out);
    } catch (e) {
      if (MESSAGES[e.message]) return send(res, e.message === "too_large" ? 413 : 422, { error: MESSAGES[e.message] });
      if (e instanceof Anthropic.RateLimitError) return send(res, 429, { error: "The AI model is busy. Wait a minute and try again." });
      if (e instanceof Anthropic.AuthenticationError) { console.error("Bad API key"); return send(res, 500, { error: "The server's AI key is not set up." }); }
      if (e instanceof Anthropic.APIError) { console.error("API error", e.status, e.message); return send(res, 502, { error: "The AI service returned an error. Try again." }); }
      if (e && e.name === "CredentialsError") { console.error("ANTHROPIC_API_KEY is not set"); return send(res, 500, { error: "The server's AI key is not set up." }); }
      if (e instanceof SyntaxError) return send(res, 400, { error: "Bad request." });
      console.error(e); return send(res, 500, { error: "Something went wrong. Try again." });
    }
  }
  res.writeHead(404); res.end("Not found");
}).listen(PORT, () => console.log(`Tadqeeq on http://localhost:${PORT} using ${MODEL}`));
