const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store, max-age=0",
  "x-content-type-options": "nosniff"
};

const ALLOWED_LANGUAGES = new Set(["python", "javascript", "rust", "sql"]);

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

function cleanText(value, maxLength = 1800) {
  return String(value ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, maxLength);
}

function guideReply(question, language, context) {
  const q = question.toLowerCase();
  const lang = ALLOWED_LANGUAGES.has(language) ? language : "javascript";
  const lead = `${lang[0].toUpperCase()}${lang.slice(1)} · `;

  const rules = [
    [/undefined|null|none|nil|missing value/, "A missing-value issue usually means a value was never assigned, a lookup found no match, or a function returned nothing. Inspect the value immediately before the line that uses it, then decide whether a default or an explicit check is appropriate."],
    [/type|convert|cast|number|string|boolean/, "A type mismatch means two operations expect different kinds of values. Check the value's type at the boundary, convert deliberately, and avoid converting silently when information could be lost."],
    [/loop|iteration|infinite|while|for each/, "Trace one iteration at a time. Write down the loop variable, the condition, and the state that changes. Then ask which exact change makes the condition eventually become false."],
    [/function|parameter|argument|return/, "Separate the function's inputs, its local work, and its returned result. Try one small input first and verify the return value before adding another responsibility."],
    [/array|list|collection|index|off.by.one/, "Check the collection length and the valid index range. Most zero-based collections use indexes from 0 through length − 1. Test the first, last, and empty cases."],
    [/syntax|unexpected token|semicolon|indent|bracket|parenth/, "Read the error location, then inspect the line just before it as well. A missing delimiter or indentation mismatch often makes the parser report the next line rather than the original mistake."],
    [/sql|query|select|join|where|database/, "Build the query in stages: select only the columns you need, filter rows with WHERE, then add joins one at a time. Check whether a join changes the number of rows."],
    [/rust|borrow|ownership|lifetime|move/, "In Rust, identify which value owns the data and whether the operation moves it or borrows it. Prefer a shared borrow when a function only needs to read a value."],
    [/javascript|promise|async|await|undefined/, "In JavaScript, check whether the value is available yet. An async operation returns a Promise; await it inside an async function before using its resolved value."],
    [/python|indent|none|traceback/, "In Python, follow the traceback from the last line toward the first line in your own code. Check indentation, variable spelling, and the type of the value at the failing operation."]
  ];

  for (const [pattern, reply] of rules) {
    if (pattern.test(q)) return lead + reply;
  }

  if (context?.title) {
    return `${lead}For “${cleanText(context.title, 90)}”, start by stating what the input is and what should change after one step. Predict the output before running the example, then test the smallest case. A useful next move: ${cleanText(context.hint || "trace the values line by line", 220)}`;
  }

  return `${lead}Let's make the problem smaller. State the expected input, the expected output, and one example that connects them. Then trace only one operation at a time. Share the exact error text or a short code sample and I can help narrow it down.`;
}

export async function handleApiRequest(request, env = {}) {
  const url = new URL(request.url);

  if (url.pathname === "/api/health" && request.method === "GET") {
    return json({
      ok: true,
      service: "strata-api",
      version: "1.0.0",
      supabaseConfigured: Boolean(env.SUPABASE_URL && (env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY))
    });
  }

  if (url.pathname === "/api/config" && request.method === "GET") {
    const supabaseUrl = cleanText(env.SUPABASE_URL, 300);
    const publishableKey = cleanText(env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY, 500);
    let validUrl = false;
    try {
      const parsed = new URL(supabaseUrl);
      validUrl = parsed.protocol === "https:" && !parsed.username && !parsed.password;
    } catch {
      validUrl = false;
    }
    return json({
      configured: Boolean(validUrl && publishableKey),
      supabaseUrl: validUrl ? supabaseUrl.replace(/\/$/, "") : "",
      supabasePublishableKey: validUrl ? publishableKey : ""
    });
  }

  if (url.pathname === "/api/tutor" && request.method === "POST") {
    const contentLength = Number(request.headers.get("content-length") || 0);
    if (contentLength > 6000) return json({ error: "Message is too large." }, 413);
    let body;
    let rawBody;
    try {
      rawBody = await request.text();
      if (rawBody.length > 6000) return json({ error: "Message is too large." }, 413);
      body = JSON.parse(rawBody);
    } catch {
      return json({ error: "Send a valid JSON message." }, 400);
    }
    const rawQuestion = String(body?.question ?? "").trim();
    if (rawQuestion.length > 1800) return json({ error: "Message is too long." }, 413);
    const question = cleanText(rawQuestion, 1800);
    const language = cleanText(body?.language, 24).toLowerCase();
    const context = body?.context && typeof body.context === "object" ? body.context : null;
    if (!question) return json({ error: "Write a question first." }, 400);
    return json({
      reply: guideReply(question, language, context),
      source: "curated-guide",
      note: "Strata Guide uses built-in teaching rules; it does not send your code to an external AI service."
    });
  }

  if (url.pathname.startsWith("/api/")) return json({ error: "API route not found." }, 404);
  return null;
}

export default {
  async fetch(request, env, ctx) {
    const apiResponse = await handleApiRequest(request, env);
    if (apiResponse) return apiResponse;

    if (!env.ASSETS) {
      return new Response("Static asset binding ASSETS is not configured. Check wrangler.toml.", {
        status: 500,
        headers: { "content-type": "text/plain; charset=utf-8" }
      });
    }
    return env.ASSETS.fetch(request);
  }
};
