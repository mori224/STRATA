import test from "node:test";
import assert from "node:assert/strict";
import worker, { handleApiRequest } from "../worker/index.js";

const env = {
  SUPABASE_URL: "https://example-project.supabase.co",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_example",
  SUPABASE_SERVICE_ROLE_KEY: "must-never-be-returned"
};

function request(path, options = {}) {
  return new Request(`https://strata.example${path}`, options);
}

test("health endpoint reports configured status without credentials", async () => {
  const response = await handleApiRequest(request("/api/health"), env);
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.ok, true);
  assert.equal(data.supabaseConfigured, true);
  assert.equal(JSON.stringify(data).includes("must-never-be-returned"), false);
});

test("config endpoint returns only the publishable key and valid HTTPS URL", async () => {
  const response = await handleApiRequest(request("/api/config"), env);
  const data = await response.json();
  assert.equal(data.configured, true);
  assert.equal(data.supabaseUrl, env.SUPABASE_URL);
  assert.equal(data.supabasePublishableKey, env.SUPABASE_PUBLISHABLE_KEY);
  assert.equal(JSON.stringify(data).includes("must-never-be-returned"), false);
});

test("config endpoint does not expose a credential for an invalid URL", async () => {
  const response = await handleApiRequest(request("/api/config"), {
    SUPABASE_URL: "http://unsafe.example",
    SUPABASE_PUBLISHABLE_KEY: "public-key"
  });
  const data = await response.json();
  assert.equal(data.configured, false);
  assert.equal(data.supabasePublishableKey, "");
});

test("Guide endpoint provides a language-aware explanation", async () => {
  const response = await handleApiRequest(request("/api/tutor", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ question: "Why is my loop infinite?", language: "python" })
  }), env);
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.match(data.reply, /Python/);
  assert.match(data.reply, /loop/i);
  assert.equal(data.source, "curated-guide");
});

test("Guide endpoint validates method, body, and message length", async () => {
  const getResponse = await handleApiRequest(request("/api/tutor"), env);
  assert.equal(getResponse.status, 404);

  const empty = await handleApiRequest(request("/api/tutor", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question: " " })
  }), env);
  assert.equal(empty.status, 400);

  const tooLong = await handleApiRequest(request("/api/tutor", {
    method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ question: "x".repeat(1801) })
  }), env);
  assert.equal(tooLong.status, 413);
});

test("Worker returns API 404 and forwards ordinary paths to static assets", async () => {
  const api404 = await worker.fetch(request("/api/unknown"), env);
  assert.equal(api404.status, 404);
  const forwarded = await worker.fetch(request("/"), {
    ...env,
    ASSETS: { fetch: async () => new Response("Strata shell", { status: 200 }) }
  });
  assert.equal(await forwarded.text(), "Strata shell");
});
