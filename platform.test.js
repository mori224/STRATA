import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
const css = await readFile(new URL("../public/styles.css", import.meta.url), "utf8");
const wave = await readFile(new URL("../public/js/monochrome-wave.js", import.meta.url), "utf8");
const migration = await readFile(new URL("../supabase/migrations/20261222000000_strata.sql", import.meta.url), "utf8");

 test("the application shell includes the single hero root and required learning areas", () => {
  assert.equal((html.match(/data-mw/g) || []).length, 1);
  assert.match(html, /class="mw__canvas" aria-hidden="true"/);
  assert.match(html, /class="mw__fallback" aria-hidden="true"/);
  for (const id of ["tracks", "beginner", "academy", "progress", "shop", "journal", "guide-panel", "auth-modal"]) {
    assert.match(html, new RegExp(`id="${id}"`));
  }
  assert.match(html, /<dl class="mw__figures"/);
  assert.match(html, /id="beginner-editor"/);
  assert.match(html, /id="beginner-run"/);
  assert.match(html, /id="beginner-task"/);
  assert.equal((html.match(/<path fill="currentColor"/g) || []).length, 3);
  assert.doesNotMatch(html, /clipPath|<clipPath|id="logo-/i);
});

test("the frontend uses local assets and the requested monochrome type system", () => {
  assert.match(html, /href="\/styles\.css"/);
  assert.match(html, /src="\/js\/app\.js"/);
  assert.doesNotMatch(html, /https?:\/\//i);
  assert.match(css, /--bg:\s*#050505/i);
  assert.match(css, /--ink:\s*#f2f2ef/i);
  assert.match(css, /--dim:\s*#9a9a96/i);
  assert.match(css, /--faint:\s*#5d5d5a/i);
  assert.match(css, /font-size:\s*23px/);
  assert.match(css, /font-size:\s*clamp\(46px,\s*7\.4vw,\s*108px\)/);
  assert.doesNotMatch(css, /@import|url\(https?:/i);
  assert.match(css, /\.mw \.mw__canvas/);
  assert.doesNotMatch(css, /^\.mw__(?:canvas|fallback|veil|title|status)/m);
  assert.doesNotMatch(css, /font:\s*1[0-2]px|font-size:\s*1[0-2]px/);
});

test("the silk hero implements the point grid, depth shading, interactions, and cleanup", () => {
  for (const marker of ["gl.POINTS", "gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR)", "u_pointer_age", "IntersectionObserver", "visibilitychange", "prefers-reduced-motion", "return () => {"]) {
    assert.ok(wave.includes(marker), `missing hero feature: ${marker}`);
  }
  assert.match(wave, /const columns = isMobile \? 230 : 460/);
  assert.match(wave, /const rows = isMobile \? 210 : 380/);
  assert.match(wave, /, 1\.0, 26\.0\)/);
});

test("the Supabase migration keeps learner data protected and currency server-controlled", () => {
  for (const table of ["profiles", "wallets", "user_progress", "beginner_progress", "user_inventory", "coin_events", "learning_notes"]) {
    assert.match(migration, new RegExp(`alter table public\\.${table} enable row level security`, "i"));
  }
  assert.match(migration, /security definer\s+set search_path = ''/i);
  assert.match(migration, /balance between 0 and 5000/i);
  assert.match(migration, /revoke all on schema private from public, anon, authenticated/i);
  assert.doesNotMatch(migration, /create function public\./i);
});
