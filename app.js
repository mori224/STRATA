import {
  TRACKS,
  CHAPTERS,
  LESSONS,
  BEGINNER_LESSONS,
  SHOP_ITEMS,
  getLesson,
  getBeginnerLesson,
  getSnippet,
  getBeginnerSnippet
} from "./curriculum.js";
import { MonochromeWave } from "./monochrome-wave.js";

const STATE_KEY = "strata-state-v1";
const SESSION_KEY = "strata-auth-session-v1";
const MAX_COINS = 5000;
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

function emptyState() {
  return {
    language: "javascript",
    completedLevels: [],
    completedBeginners: [],
    coins: 0,
    inventory: [],
    notes: [],
    streak: 0,
    lastPracticeDate: null,
    activityDates: []
  };
}

function loadState() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STATE_KEY) || "null");
    const base = emptyState();
    if (!parsed || typeof parsed !== "object") return base;
    base.language = TRACKS.some((track) => track.id === parsed.language) ? parsed.language : base.language;
    base.completedLevels = Array.isArray(parsed.completedLevels) ? [...new Set(parsed.completedLevels.map(Number).filter((id) => id >= 1 && id <= 150))].sort((a, b) => a - b) : [];
    base.completedBeginners = Array.isArray(parsed.completedBeginners) ? [...new Set(parsed.completedBeginners.map(Number).filter((id) => id >= 1 && id <= 12))].sort((a, b) => a - b) : [];
    base.coins = Math.max(0, Math.min(MAX_COINS, Math.floor(Number(parsed.coins) || 0)));
    base.inventory = Array.isArray(parsed.inventory) ? [...new Set(parsed.inventory.filter((id) => SHOP_ITEMS.some((item) => item.id === id)))] : [];
    base.notes = Array.isArray(parsed.notes) ? parsed.notes.filter((note) => note && typeof note.body === "string").slice(0, 100) : [];
    base.streak = Math.max(0, Math.floor(Number(parsed.streak) || 0));
    base.lastPracticeDate = typeof parsed.lastPracticeDate === "string" ? parsed.lastPracticeDate : null;
    base.activityDates = Array.isArray(parsed.activityDates) ? parsed.activityDates.filter((date) => /^\d{4}-\d{2}-\d{2}$/.test(date)).slice(-14) : [];
    return base;
  } catch {
    return emptyState();
  }
}

let state = loadState();
let supabaseConfig = null;
let supabase = null;
let authUser = null;
let authSession = null;
let currentLessonId = null;
let currentBeginnerId = 1;
let lessonQuizPassed = false;
let beginnerQuizPassed = false;
let lastLessonRun = false;
let authMode = "signin";
let openChapters = new Set([1]);
let quietMode = false;
let toastTimer = null;
let waveCleanup = null;

function persistState() {
  state.coins = Math.max(0, Math.min(MAX_COINS, Math.floor(Number(state.coins) || 0)));
  try {
    localStorage.setItem(STATE_KEY, JSON.stringify(state));
  } catch {
    showToast("This browser could not save local progress. Check available storage.");
  }
}

function persistSession() {
  try {
    if (authSession) localStorage.setItem(SESSION_KEY, JSON.stringify(authSession));
    else localStorage.removeItem(SESSION_KEY);
  } catch {
    showToast("Your session could not be stored in this browser.");
  }
}

function loadSession() {
  try {
    const value = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
    return value && value.access_token && value.refresh_token ? value : null;
  } catch {
    return null;
  }
}

function showToast(message) {
  const region = $("#toast-region");
  if (!region) return;
  region.replaceChildren();
  const node = document.createElement("div");
  node.className = "toast";
  node.textContent = message;
  region.append(node);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => node.remove(), 3400);
}

function formatError(error) {
  const message = error?.message || String(error || "Something went wrong.");
  return message.length > 260 ? `${message.slice(0, 257)}…` : message;
}

class SupabaseREST {
  constructor(config) {
    this.url = config.supabaseUrl.replace(/\/$/, "");
    this.key = config.supabasePublishableKey;
  }

  async authRequest(path, body, method = "POST") {
    const response = await fetch(`${this.url}/auth/v1/${path}`, {
      method,
      headers: { "content-type": "application/json", apikey: this.key },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.msg || data.message || data.error_description || data.error || "Authentication request failed.");
    return data;
  }

  async ensureFreshSession() {
    if (!authSession?.refresh_token) return;
    const expiresAt = Number(authSession.expires_at || 0);
    if (expiresAt && expiresAt > Math.floor(Date.now() / 1000) + 60) return;
    const refreshed = await this.authRequest("token?grant_type=refresh_token", { refresh_token: authSession.refresh_token });
    authSession = { ...refreshed, expires_at: refreshed.expires_at || Math.floor(Date.now() / 1000) + Number(refreshed.expires_in || 3600) };
    persistSession();
  }

  async request(path, options = {}, retry = true) {
    if (!authSession?.access_token) throw new Error("Sign in to sync your learning record.");
    await this.ensureFreshSession();
    const headers = {
      apikey: this.key,
      authorization: `Bearer ${authSession.access_token}`,
      "content-type": "application/json",
      ...(options.headers || {})
    };
    const response = await fetch(`${this.url}${path.startsWith("/") ? path : `/${path}`}`, { ...options, headers });
    const text = await response.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    if (response.status === 401 && retry && authSession.refresh_token) {
      await this.refreshSession();
      return this.request(path, options, false);
    }
    if (!response.ok) {
      const message = data?.message || data?.hint || data?.details || data?.error || (typeof data === "string" ? data : "Database request failed.");
      throw new Error(message);
    }
    return data;
  }

  async refreshSession() {
    const refreshed = await this.authRequest("token?grant_type=refresh_token", { refresh_token: authSession.refresh_token });
    authSession = { ...refreshed, expires_at: refreshed.expires_at || Math.floor(Date.now() / 1000) + Number(refreshed.expires_in || 3600) };
    persistSession();
  }

  async rpc(name, args) {
    return this.request(`/rest/v1/rpc/${encodeURIComponent(name)}`, { method: "POST", body: JSON.stringify(args) });
  }
}

async function getApiConfig() {
  try {
    const response = await fetch("/api/config", { headers: { accept: "application/json" }, cache: "no-store" });
    if (!response.ok) return null;
    const data = await response.json();
    return data.configured ? data : null;
  } catch {
    return null;
  }
}

async function restoreAuthentication() {
  supabaseConfig = await getApiConfig();
  if (!supabaseConfig) {
    setAuthStatus(false);
    return;
  }
  supabase = new SupabaseREST(supabaseConfig);
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const hashAccessToken = hash.get("access_token");
  const hashRefreshToken = hash.get("refresh_token");
  if (hashAccessToken && hashRefreshToken) {
    authSession = {
      access_token: hashAccessToken,
      refresh_token: hashRefreshToken,
      token_type: hash.get("token_type") || "bearer",
      expires_in: Number(hash.get("expires_in") || 3600),
      expires_at: Number(hash.get("expires_at") || (Math.floor(Date.now() / 1000) + Number(hash.get("expires_in") || 3600)))
    };
    persistSession();
    window.history.replaceState({}, document.title, `${window.location.pathname}${window.location.search}`);
  }
  if (!authSession) authSession = loadSession();
  if (!authSession) {
    setAuthStatus(false);
    return;
  }
  try {
    await supabase.ensureFreshSession();
    const user = await supabase.request("/auth/v1/user");
    authUser = user;
    setAuthStatus(true);
    await loadRemoteState();
  } catch {
    authSession = null;
    authUser = null;
    persistSession();
    setAuthStatus(false);
  }
}

function setAuthStatus(signedIn) {
  const button = $("#auth-open");
  if (button) button.textContent = signedIn ? "Your account" : "Sign in";
  $("#auth-signout").hidden = !signedIn;
  $("#auth-feedback").textContent = signedIn ? `Signed in${authUser?.email ? ` as ${authUser.email}` : ""}. Your learning record is syncing.` : "";
}

function updatePracticeDate() {
  const today = new Date().toISOString().slice(0, 10);
  const previous = state.lastPracticeDate;
  if (previous !== today) {
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    state.streak = previous === yesterday ? state.streak + 1 : 1;
    state.lastPracticeDate = today;
    state.activityDates = [...new Set([...state.activityDates, today])].slice(-14);
  }
  persistState();
}

async function loadRemoteState() {
  if (!supabase || !authUser) return;
  const requests = [
    supabase.request("/rest/v1/profiles?select=id,display_name,selected_language,streak_days,last_active_on&id=eq." + encodeURIComponent(authUser.id)),
    supabase.request("/rest/v1/user_progress?select=level_id,completed_at&order=level_id.asc"),
    supabase.request("/rest/v1/beginner_progress?select=lesson_id,completed_at&order=lesson_id.asc"),
    supabase.request("/rest/v1/wallets?select=balance&limit=1"),
    supabase.request("/rest/v1/user_inventory?select=item_id,purchased_at"),
    supabase.request("/rest/v1/learning_notes?select=id,body,created_at&order=created_at.desc&limit=100")
  ];
  const [profiles, levels, beginners, wallets, inventory, notes] = await Promise.all(requests);
  const profile = profiles?.[0];
  if (profile) {
    state.language = TRACKS.some((track) => track.id === profile.selected_language) ? profile.selected_language : state.language;
    state.streak = Number(profile.streak_days || 0);
    if (profile.last_active_on) state.lastPracticeDate = profile.last_active_on;
  }
  state.completedLevels = Array.isArray(levels) ? levels.map((row) => Number(row.level_id)).filter((id) => id >= 1 && id <= 150).sort((a, b) => a - b) : [];
  state.completedBeginners = Array.isArray(beginners) ? beginners.map((row) => Number(row.lesson_id)).filter((id) => id >= 1 && id <= 12).sort((a, b) => a - b) : [];
  state.coins = Math.min(MAX_COINS, Math.max(0, Number(wallets?.[0]?.balance || 0)));
  state.inventory = Array.isArray(inventory) ? [...new Set(inventory.map((row) => row.item_id).filter((id) => SHOP_ITEMS.some((item) => item.id === id)))] : [];
  state.notes = Array.isArray(notes) ? notes.map((row) => ({ id: row.id, body: row.body, createdAt: row.created_at })) : [];
  persistState();
  renderAll();
}

async function saveProfile() {
  if (!supabase || !authUser) return;
  await supabase.request(`/rest/v1/profiles?id=eq.${encodeURIComponent(authUser.id)}`, {
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ selected_language: state.language })
  });
}

async function refreshRemoteWallet() {
  if (!supabase || !authUser) return;
  const [wallets, profiles] = await Promise.all([
    supabase.request("/rest/v1/wallets?select=balance&limit=1"),
    supabase.request("/rest/v1/profiles?select=streak_days,last_active_on&limit=1")
  ]);
  if (wallets?.[0]) state.coins = Math.min(MAX_COINS, Math.max(0, Number(wallets[0].balance || 0)));
  if (profiles?.[0]) {
    state.streak = Number(profiles[0].streak_days || 0);
    if (profiles[0].last_active_on) state.lastPracticeDate = profiles[0].last_active_on;
  }
  persistState();
  renderProgress();
  renderShop();
}

function openAuth(mode = "signin") {
  setAuthMode(mode);
  $("#auth-modal").hidden = false;
  document.body.style.overflow = "hidden";
  setTimeout(() => $("#auth-email").focus(), 0);
}

function closeAuth() {
  $("#auth-modal").hidden = true;
  document.body.style.overflow = "";
}

function setAuthMode(mode) {
  authMode = mode === "signup" ? "signup" : "signin";
  $$("[data-auth-mode]").forEach((button) => button.classList.toggle("is-active", button.dataset.authMode === authMode));
  $("#auth-title").textContent = authMode === "signup" ? "Create your account." : "Welcome back.";
  $("#auth-name-wrap").hidden = authMode !== "signup";
  $("#auth-name").required = authMode === "signup";
  $("#auth-password").autocomplete = authMode === "signup" ? "new-password" : "current-password";
  $("#auth-submit").innerHTML = authMode === "signup" ? "Create account <span>↗</span>" : "Sign in <span>↗</span>";
  $("#auth-feedback").textContent = supabase ? "" : "Supabase is not configured yet. Add the Worker environment variables to enable account sync; preview mode is still available.";
}

async function handleAuthSubmit(event) {
  event.preventDefault();
  if (!supabase) {
    $("#auth-feedback").textContent = "Add SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY to Cloudflare Worker settings, then run the SQL migration. Your local preview remains usable.";
    return;
  }
  const email = $("#auth-email").value.trim();
  const password = $("#auth-password").value;
  const displayName = $("#auth-name").value.trim();
  $("#auth-submit").disabled = true;
  $("#auth-feedback").textContent = authMode === "signup" ? "Creating your account…" : "Signing in…";
  try {
    if (authMode === "signup") {
      const data = await supabase.authRequest(`signup?redirect_to=${encodeURIComponent(window.location.origin)}`, { email, password, data: { display_name: displayName } });
      if (!data.access_token) {
        $("#auth-feedback").textContent = "Account created. Check your email for the confirmation link, then return here to sign in.";
        return;
      }
      authSession = { ...data, expires_at: data.expires_at || Math.floor(Date.now() / 1000) + Number(data.expires_in || 3600) };
      authUser = data.user;
    } else {
      const data = await supabase.authRequest("token?grant_type=password", { email, password });
      authSession = { ...data, expires_at: data.expires_at || Math.floor(Date.now() / 1000) + Number(data.expires_in || 3600) };
      authUser = data.user;
    }
    persistSession();
    setAuthStatus(true);
    await loadRemoteState();
    closeAuth();
    showToast("Your learning record is connected.");
  } catch (error) {
    $("#auth-feedback").textContent = formatError(error);
  } finally {
    $("#auth-submit").disabled = false;
  }
}

async function signOut() {
  try {
    if (supabase && authSession?.access_token) {
      await fetch(`${supabase.url}/auth/v1/logout`, {
        method: "POST",
        headers: { apikey: supabase.key, authorization: `Bearer ${authSession.access_token}` }
      }).catch(() => {});
    }
  } finally {
    authSession = null;
    authUser = null;
    persistSession();
    setAuthStatus(false);
    $("#auth-feedback").textContent = "Signed out. This device keeps its local preview record.";
    showToast("Signed out. Your local preview remains on this device.");
  }
}

function getCompletedCount() {
  return state.completedLevels.length;
}

function nextUnlockedLevel() {
  const completed = new Set(state.completedLevels);
  let next = 1;
  while (completed.has(next) && next <= 150) next += 1;
  return next;
}

function renderChapterFilter() {
  const filter = $("#chapter-filter");
  filter.replaceChildren(new Option("All chapters", "all"));
  CHAPTERS.forEach((chapter) => filter.add(new Option(`${String(chapter.id).padStart(2, "0")} · ${chapter.title}`, String(chapter.id))));
}

function renderAcademy() {
  const root = $("#chapter-list");
  const query = $("#lesson-search").value.trim().toLowerCase();
  const selectedChapter = $("#chapter-filter").value;
  const completed = new Set(state.completedLevels);
  const unlocked = nextUnlockedLevel();
  root.replaceChildren();
  let visibleLessons = 0;

  CHAPTERS.forEach((chapter) => {
    if (selectedChapter !== "all" && Number(selectedChapter) !== chapter.id) return;
    const chapterLessons = LESSONS.filter((lesson) => lesson.chapterId === chapter.id && (!query || `${lesson.title} ${lesson.chapterTitle} ${lesson.objective}`.toLowerCase().includes(query)));
    if (query && chapterLessons.length === 0 && !chapter.title.toLowerCase().includes(query)) return;
    visibleLessons += chapterLessons.length;
    const doneCount = chapterLessons.filter((lesson) => completed.has(lesson.id)).length;
    const row = document.createElement("section");
    row.className = `chapter-row${openChapters.has(chapter.id) || query ? " is-open" : ""}`;
    const summary = document.createElement("button");
    summary.type = "button";
    summary.className = "chapter-summary";
    summary.setAttribute("aria-expanded", String(openChapters.has(chapter.id) || Boolean(query)));
    const chapterNumber = document.createElement("span");
    chapterNumber.className = "chapter-number";
    chapterNumber.textContent = `CH ${String(chapter.id).padStart(2, "0")}`;
    const chapterName = document.createElement("span");
    chapterName.className = "chapter-name";
    const title = document.createElement("strong");
    title.textContent = chapter.title;
    const subtitle = document.createElement("small");
    subtitle.textContent = chapter.summary;
    chapterName.append(title, subtitle);
    const meter = document.createElement("span");
    meter.className = "chapter-meter";
    const meterLabel = document.createElement("span");
    meterLabel.textContent = `${doneCount} / ${chapterLessons.length || 10}`;
    const meterTrack = document.createElement("span");
    meterTrack.className = "mini-track";
    const meterFill = document.createElement("span");
    meterFill.style.width = `${(doneCount / (chapterLessons.length || 10)) * 100}%`;
    meterTrack.append(meterFill);
    meter.append(meterLabel, meterTrack);
    const arrow = document.createElement("span");
    arrow.className = "chapter-chevron";
    arrow.textContent = "+";
    summary.append(chapterNumber, chapterName, meter, arrow);
    summary.addEventListener("click", () => {
      if (openChapters.has(chapter.id)) openChapters.delete(chapter.id);
      else openChapters.add(chapter.id);
      renderAcademy();
    });
    row.append(summary);

    const levels = document.createElement("div");
    levels.className = "chapter-levels";
    levels.hidden = !(openChapters.has(chapter.id) || query);
    chapterLessons.forEach((lesson) => {
      const isComplete = completed.has(lesson.id);
      const isUnlocked = lesson.id <= unlocked || isComplete;
      const button = document.createElement("button");
      button.type = "button";
      button.className = `level-card${isComplete ? " is-complete" : ""}`;
      button.disabled = !isUnlocked;
      const number = document.createElement("span");
      number.className = "level-card__number";
      number.textContent = String(lesson.id).padStart(3, "0");
      const label = document.createElement("span");
      label.className = "level-card__title";
      label.textContent = lesson.title;
      const status = document.createElement("span");
      status.className = "level-card__state";
      status.textContent = isComplete ? "complete ✓" : isUnlocked ? "open ↗" : "locked ·";
      button.append(number, label, status);
      button.addEventListener("click", () => openLesson(lesson.id));
      levels.append(button);
    });
    row.append(levels);
    root.append(row);
  });
  $("#syllabus-count").textContent = `${visibleLessons} ${visibleLessons === 1 ? "lesson" : "lessons"}`;
  if (!root.children.length) {
    const empty = document.createElement("p");
    empty.className = "feedback-line";
    empty.textContent = "No lesson matches that search. Try another concept or clear the chapter filter.";
    root.append(empty);
  }
}

function makeQuiz(container, quiz, onAnswer, alreadyPassed = false) {
  container.replaceChildren();
  const title = document.createElement("h4");
  title.textContent = quiz.question;
  const choices = document.createElement("div");
  choices.className = "choice-list";
  const feedback = document.createElement("p");
  feedback.className = "feedback-line";
  feedback.setAttribute("role", "status");
  let answered = alreadyPassed;
  quiz.choices.forEach((choice, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "choice-button";
    button.textContent = choice;
    button.setAttribute("aria-pressed", String(alreadyPassed && index === quiz.answer));
    if (alreadyPassed && index === quiz.answer) button.classList.add("is-correct");
    button.addEventListener("click", () => {
      if (answered) return;
      $$(".choice-button", choices).forEach((candidate) => {
        candidate.setAttribute("aria-pressed", "false");
        candidate.classList.remove("is-correct", "is-wrong");
      });
      button.setAttribute("aria-pressed", "true");
      if (index === quiz.answer) {
        answered = true;
        button.classList.add("is-correct");
        feedback.textContent = "Correct. You can explain the idea; this check is complete.";
        onAnswer(true);
      } else {
        button.classList.add("is-wrong");
        feedback.textContent = "Not quite. Re-read the mental model, then try another answer.";
        onAnswer(false);
      }
    });
    choices.append(button);
  });
  if (alreadyPassed) feedback.textContent = "This concept check is already complete.";
  container.append(title, choices, feedback);
}

function openLesson(id) {
  const lesson = getLesson(id);
  if (!lesson) return;
  const unlocked = nextUnlockedLevel();
  if (lesson.id > unlocked && !state.completedLevels.includes(lesson.id)) {
    showToast("Complete the previous level to unlock this one.");
    return;
  }
  currentLessonId = lesson.id;
  lessonQuizPassed = false;
  lastLessonRun = false;
  $("#lesson-workspace").hidden = false;
  $("#quiet-toggle").hidden = !state.inventory.includes("quiet-workspace");
  $("#quiet-toggle").textContent = quietMode ? "Exit focus mode" : "Focus mode";
  $("#quiet-toggle").setAttribute("aria-pressed", String(quietMode));
  $("#lesson-workspace").classList.toggle("is-quiet", quietMode);
  $("#academy").classList.toggle("quiet-mode", quietMode);
  $("#lesson-meta").textContent = `Chapter ${String(lesson.chapterId).padStart(2, "0")} / Level ${String(lesson.id).padStart(3, "0")}`;
  $("#lesson-title").textContent = lesson.title;
  $("#lesson-objective").textContent = lesson.objective;
  $("#lesson-focus").textContent = lesson.focus;
  $("#lesson-hint").textContent = lesson.hint;
  $("#lesson-hint-box").hidden = true;
  $("#lesson-challenge").textContent = lesson.challenge;
  $("#lesson-show-hint").textContent = state.inventory.includes("concept-lens") ? "Reveal a deeper hint" : "Reveal a hint";
  $("#editor-language").value = state.language;
  $("#code-editor").value = getSnippet(state.language, lesson);
  $("#code-output").textContent = "Your output will appear here.";
  $("#run-state").textContent = "Waiting for a run";
  $("#runner-label").textContent = state.language === "javascript" ? "Isolated worker" : "Teaching preview";
  $("#runner-note").textContent = state.language === "javascript"
    ? "JavaScript executes in a short-lived browser worker with a time limit. No code is sent to the server."
    : `${state.language[0].toUpperCase()}${state.language.slice(1)} uses a deliberately small teaching preview for supported examples, not a full language compiler.`;
  $("#complete-level").disabled = !state.completedLevels.includes(lesson.id);
  $("#complete-level").textContent = state.completedLevels.includes(lesson.id) ? "Level completed ✓" : "Mark level complete ↗";
  $("#lesson-feedback").textContent = state.completedLevels.includes(lesson.id) ? "Previously completed. Revisit the example or move to the next unlocked level." : "";
  makeQuiz($("#lesson-check"), { question: lesson.check, choices: lesson.choices, answer: lesson.answer }, (passed) => {
    lessonQuizPassed = passed;
    $("#complete-level").disabled = !passed;
  }, state.completedLevels.includes(lesson.id));
  if (state.completedLevels.includes(lesson.id)) lessonQuizPassed = true;
  renderTrace(lesson);
  updateGuideContext();
  $("#lesson-workspace").scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
  updateEditorGutter();
}

function renderTrace(lesson) {
  const trace = $("#trace-box");
  const hasTool = state.inventory.includes("trace-cards");
  trace.hidden = !hasTool;
  if (!hasTool) return;
  const root = $("#trace-steps");
  root.replaceChildren();
  lesson.trace.forEach((step) => {
    const article = document.createElement("article");
    article.className = "trace-step";
    const title = document.createElement("strong");
    title.textContent = step.label;
    const detail = document.createElement("p");
    detail.textContent = step.detail;
    article.append(title, detail);
    root.append(article);
  });
}

function toggleQuietMode() {
  if (!state.inventory.includes("quiet-workspace")) return;
  quietMode = !quietMode;
  $("#academy").classList.toggle("quiet-mode", quietMode);
  $("#lesson-workspace").classList.toggle("is-quiet", quietMode);
  $("#quiet-toggle").setAttribute("aria-pressed", String(quietMode));
  $("#quiet-toggle").textContent = quietMode ? "Exit focus mode" : "Focus mode";
}

function closeLesson() {
  currentLessonId = null;
  quietMode = false;
  $("#academy").classList.remove("quiet-mode");
  $("#lesson-workspace").classList.remove("is-quiet");
  $("#quiet-toggle").setAttribute("aria-pressed", "false");
  $("#lesson-workspace").hidden = true;
}

function openBeginner(id = 1) {
  const lesson = getBeginnerLesson(id);
  if (!lesson) return;
  currentBeginnerId = lesson.id;
  beginnerQuizPassed = state.completedBeginners.includes(lesson.id);
  $("#beginner-workspace").hidden = false;
  $("#beginner-count").textContent = `${String(lesson.id).padStart(2, "0")} of 12`;
  $("#beginner-lesson-title").textContent = lesson.title;
  $("#beginner-idea").textContent = lesson.idea;
  $("#beginner-task").textContent = lesson.task;
  $("#beginner-editor").value = getBeginnerSnippet(state.language, lesson);
  $("#beginner-output").textContent = "Run the example to inspect its output.";
  $("#beginner-run-state").textContent = `${state.language} · local preview`;
  $("#beginner-hint").onclick = () => showToast(lesson.hint);
  $("#beginner-copy").onclick = () => copyText($("#beginner-editor").value);
  $("#beginner-complete").disabled = !beginnerQuizPassed;
  $("#beginner-complete").textContent = beginnerQuizPassed ? "Lesson completed ✓" : "Complete lesson ↗";
  $("#beginner-feedback").textContent = beginnerQuizPassed ? "This starter lesson is already complete." : "";
  makeQuiz($("#beginner-check"), { question: lesson.check, choices: lesson.choices, answer: lesson.answer }, (passed) => {
    beginnerQuizPassed = passed;
    $("#beginner-complete").disabled = !passed;
  }, beginnerQuizPassed);
  $("#beginner-workspace").scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
}

function closeBeginner() {
  $("#beginner-workspace").hidden = true;
}

async function completeLesson() {
  const lesson = getLesson(currentLessonId);
  if (!lesson || !lessonQuizPassed) return;
  const already = state.completedLevels.includes(lesson.id);
  if (already) {
    $("#lesson-feedback").textContent = "Already recorded. Your next level is ready in the syllabus.";
    return;
  }
  const button = $("#complete-level");
  button.disabled = true;
  try {
    const remote = Boolean(supabase && authUser);
    if (remote) {
      await supabase.request("/rest/v1/user_progress", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({ level_id: lesson.id, score: lastLessonRun ? 100 : 80 })
      });
    }
    state.completedLevels = [...new Set([...state.completedLevels, lesson.id])].sort((a, b) => a - b);
    const estimatedAward = Math.min(10, Math.max(0, MAX_COINS - state.coins));
    state.coins = Math.min(MAX_COINS, state.coins + estimatedAward);
    updatePracticeDate();
    persistState();
    renderAll();
    if (remote) await refreshRemoteWallet().catch(() => {});
    $("#lesson-feedback").textContent = `Level ${lesson.id} saved. ${remote ? "Your Strata Coins balance has been updated." : `${estimatedAward} Strata Coins added.`}`;
    $("#complete-level").textContent = "Level completed ✓";
    $("#complete-level").disabled = true;
    showToast(`Level ${lesson.id} completed. Keep your momentum.`);
  } catch (error) {
    button.disabled = false;
    $("#lesson-feedback").textContent = `Could not sync this completion: ${formatError(error)}. Your lesson was not marked complete.`;
  }
}

async function completeBeginner() {
  const lesson = getBeginnerLesson(currentBeginnerId);
  if (!lesson || !beginnerQuizPassed) return;
  if (state.completedBeginners.includes(lesson.id)) {
    $("#beginner-feedback").textContent = "Already complete. Open the next starter lesson when ready.";
    return;
  }
  $("#beginner-complete").disabled = true;
  try {
    const remote = Boolean(supabase && authUser);
    if (remote) {
      await supabase.request("/rest/v1/beginner_progress", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({ lesson_id: lesson.id })
      });
    }
    state.completedBeginners = [...new Set([...state.completedBeginners, lesson.id])].sort((a, b) => a - b);
    if (!remote) state.coins = Math.min(MAX_COINS, state.coins + 4);
    updatePracticeDate();
    persistState();
    renderAll();
    if (remote) await refreshRemoteWallet().catch(() => {});
    $("#beginner-feedback").textContent = `Lesson saved. ${remote ? "Your Strata Coins balance has been updated." : "4 Strata Coins added."}`;
    $("#beginner-complete").textContent = "Lesson completed ✓";
    showToast("Beginner lesson completed.");
  } catch (error) {
    $("#beginner-complete").disabled = false;
    $("#beginner-feedback").textContent = `Could not sync this lesson: ${formatError(error)}.`;
  }
}

function safeSerialize(value) {
  if (typeof value === "string") return value;
  try { return JSON.stringify(value); } catch { return String(value); }
}

function runJavaScriptInWorker(code) {
  return new Promise((resolve) => {
    const workerSource = `
      const stringify = (value) => {
        if (typeof value === "string") return value;
        try { return JSON.stringify(value); } catch { return String(value); }
      };
      self.onmessage = async (event) => {
        const lines = [];
        const safeConsole = {
          log: (...args) => lines.push(args.map(stringify).join(" ")),
          info: (...args) => lines.push(args.map(stringify).join(" ")),
          warn: (...args) => lines.push(args.map(stringify).join(" ")),
          error: (...args) => lines.push(args.map(stringify).join(" "))
        };
        try {
          const result = await (async () => {
            const console = safeConsole;
            ${code}\n          })();
          self.postMessage({ ok: true, lines, result: result === undefined ? "" : stringify(result) });
        } catch (error) {
          self.postMessage({ ok: false, lines, error: error && error.message ? error.message : String(error) });
        }
      };
    `;
    let worker;
    let objectUrl;
    let timer;
    let finished = false;
    const finish = (result) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      try { worker?.terminate(); } catch {}
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      resolve(result);
    };
    try {
      objectUrl = URL.createObjectURL(new Blob([workerSource], { type: "text/javascript" }));
      worker = new Worker(objectUrl);
      worker.onmessage = (event) => finish(event.data);
      worker.onerror = (event) => finish({ ok: false, lines: [], error: event.message || "The worker could not run this example." });
      timer = setTimeout(() => finish({ ok: false, lines: [], error: "Execution stopped after 1.5 seconds. Check for a loop that does not end." }), 1500);
      worker.postMessage({});
    } catch (error) {
      finish({ ok: false, lines: [], error: error.message || "A browser worker is unavailable." });
    }
  });
}

function evaluateArithmetic(expression) {
  const tokens = expression.match(/\d+(?:\.\d+)?|[()+\-*/%]/g);
  if (!tokens || tokens.join("") !== expression.replace(/\s+/g, "")) throw new Error("Unsupported expression in the teaching preview.");
  let index = 0;
  function primary() {
    const token = tokens[index++];
    if (token === "(") {
      const value = sum();
      if (tokens[index++] !== ")") throw new Error("Missing closing parenthesis.");
      return value;
    }
    if (token === "-") return -primary();
    if (token === "+") return primary();
    const number = Number(token);
    if (!Number.isFinite(number)) throw new Error("Expected a number.");
    return number;
  }
  function product() {
    let value = primary();
    while (["*", "/", "%"].includes(tokens[index])) {
      const operator = tokens[index++];
      const right = primary();
      if ((operator === "/" || operator === "%") && right === 0) throw new Error("Cannot divide by zero.");
      value = operator === "*" ? value * right : operator === "/" ? value / right : value % right;
    }
    return value;
  }
  function sum() {
    let value = product();
    while (["+", "-"].includes(tokens[index])) {
      const operator = tokens[index++];
      const right = product();
      value = operator === "+" ? value + right : value - right;
    }
    return value;
  }
  const result = sum();
  if (index !== tokens.length) throw new Error("Check the expression syntax.");
  return result;
}

function parseSimpleValue(expression, variables = {}) {
  const value = expression.trim().replace(/;$/, "");
  if (Object.hasOwn(variables, value)) return variables[value];
  if (/^(['"]).*\1$/.test(value)) return value.slice(1, -1);
  if (/^-?\d+(?:\.\d+)?$/.test(value)) return Number(value);
  if (/^[\d\s()+\-*/%.]+$/.test(value)) return evaluateArithmetic(value);
  const sumMatch = value.match(/^sum\((\w+)\)$/);
  if (sumMatch && Array.isArray(variables[sumMatch[1]])) return variables[sumMatch[1]].reduce((total, number) => total + Number(number), 0);
  const lenMatch = value.match(/^len\((\w+)\)$/);
  if (lenMatch && Array.isArray(variables[lenMatch[1]])) return variables[lenMatch[1]].length;
  throw new Error("This example is beyond the lightweight preview. Try a simple value, arithmetic expression, or supported print statement.");
}

function runPythonPreview(code) {
  const variables = {};
  const output = [];
  for (const rawLine of code.split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const assignment = line.match(/^([A-Za-z_]\w*)\s*=\s*(.+)$/);
    if (assignment) {
      const [, name, expression] = assignment;
      const list = expression.match(/^\[([\d\s,.-]*)\]$/);
      variables[name] = list ? (list[1].trim() ? list[1].split(",").map((part) => Number(part.trim())) : []) : parseSimpleValue(expression, variables);
      continue;
    }
    const printMatch = line.match(/^print\((.*)\)$/);
    if (printMatch) {
      const args = printMatch[1].split(",").map((part) => parseSimpleValue(part, variables));
      output.push(args.join(" "));
      continue;
    }
    const addAssign = line.match(/^([A-Za-z_]\w*)\s*\+=\s*(.+)$/);
    if (addAssign) {
      const [, name, expression] = addAssign;
      variables[name] = Number(variables[name] || 0) + Number(parseSimpleValue(expression, variables));
      continue;
    }
    throw new Error("This teaching preview supports simple assignments, lists, arithmetic, sum(), len(), and print(). It is not a full Python runtime.");
  }
  return output.length ? output.join("\n") : "Example checked. No print output was produced.";
}

function runRustPreview(code) {
  const output = [];
  const variables = {};
  for (const rawLine of code.split("\n")) {
    const line = rawLine.trim();
    if (!line || line === "fn main() {" || line === "}") continue;
    const declaration = line.match(/^(?:let\s+mut\s+|let\s+)([A-Za-z_]\w*)\s*=\s*(.+);$/);
    if (declaration) {
      variables[declaration[1]] = parseSimpleValue(declaration[2], variables);
      continue;
    }
    const print = line.match(/^println!\("([^"\n]*)"\);$/);
    if (print) {
      let text = print[1];
      for (const [name, value] of Object.entries(variables)) text = text.replaceAll(`{${name}}`, String(value));
      output.push(text);
      continue;
    }
    const formatted = line.match(/^println!\("\{\} ?",\s*([^)]*)\);$/);
    if (formatted) {
      output.push(String(parseSimpleValue(formatted[1], variables)));
      continue;
    }
    throw new Error("This teaching preview supports basic let bindings and println! output. It does not compile Rust or check ownership rules.");
  }
  return output.length ? output.join("\n") : "Rust example previewed. No println! output was produced.";
}

function runSqlPreview(code) {
  const statement = code.trim().replace(/;$/, "");
  const match = statement.match(/^SELECT\s+(.+)$/is);
  if (!match) throw new Error("The SQL teaching preview supports SELECT expressions only; it does not connect to a database.");
  const fields = match[1].split(/,(?![^']*')/);
  const values = fields.map((field) => {
    const part = field.trim();
    const asMatch = part.match(/^(.+?)\s+AS\s+([A-Za-z_]\w*)$/i);
    const expression = asMatch ? asMatch[1].trim() : part;
    const alias = asMatch ? asMatch[2] : `column_${fields.indexOf(field) + 1}`;
    return { alias, value: parseSimpleValue(expression) };
  });
  return values.map((entry) => `${entry.alias}\n${String(entry.value)}`).join("\n\n");
}

async function runCode() {
  const code = $("#code-editor").value;
  const language = $("#editor-language").value;
  const runButton = $("#run-code");
  const output = $("#code-output");
  const stateLabel = $("#run-state");
  runButton.disabled = true;
  runButton.textContent = "Running…";
  stateLabel.textContent = "Running locally";
  output.textContent = "";
  try {
    let result;
    if (language === "javascript") {
      const data = await runJavaScriptInWorker(code);
      if (!data.ok) throw new Error(data.error || "JavaScript preview failed.");
      const lines = [...(data.lines || [])];
      if (data.result) lines.push(data.result);
      result = lines.length ? lines.join("\n") : "Completed without console output.";
    } else if (language === "python") result = runPythonPreview(code);
    else if (language === "rust") result = runRustPreview(code);
    else result = runSqlPreview(code);
    output.textContent = result;
    stateLabel.textContent = language === "javascript" ? "Worker completed" : "Preview completed";
    lastLessonRun = true;
    showToast("Example completed in the local preview.");
  } catch (error) {
    output.textContent = formatError(error);
    stateLabel.textContent = "Check the example";
    lastLessonRun = false;
  } finally {
    runButton.disabled = false;
    runButton.innerHTML = "Run preview <span>▶</span>";
  }
}

async function runBeginnerExample() {
  const button = $("#beginner-run");
  const output = $("#beginner-output");
  const language = state.language;
  button.disabled = true;
  button.textContent = "Running…";
  $("#beginner-run-state").textContent = "Running locally";
  output.textContent = "";
  try {
    const code = $("#beginner-editor").value;
    let result;
    if (language === "javascript") {
      const data = await runJavaScriptInWorker(code);
      if (!data.ok) throw new Error(data.error || "JavaScript preview failed.");
      const lines = [...(data.lines || [])];
      if (data.result) lines.push(data.result);
      result = lines.length ? lines.join("\n") : "Completed without console output.";
    } else if (language === "python") result = runPythonPreview(code);
    else if (language === "rust") result = runRustPreview(code);
    else result = runSqlPreview(code);
    output.textContent = result;
    $("#beginner-run-state").textContent = `${language} · preview completed`;
  } catch (error) {
    output.textContent = formatError(error);
    $("#beginner-run-state").textContent = "Check the example";
  } finally {
    button.disabled = false;
    button.innerHTML = "Run example <span>▶</span>";
  }
}

function updateEditorGutter() {
  const lines = Math.max(1, $("#code-editor").value.split("\n").length);
  $("#editor-gutter").textContent = Array.from({ length: lines }, (_, index) => index + 1).join("\n");
}

function resetEditor() {
  const lesson = getLesson(currentLessonId);
  if (!lesson) return;
  $("#code-editor").value = getSnippet($("#editor-language").value, lesson);
  updateEditorGutter();
  $("#code-output").textContent = "Your output will appear here.";
  $("#run-state").textContent = "Waiting for a run";
  lastLessonRun = false;
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    showToast("Copied to clipboard.");
  } catch {
    showToast("Clipboard access is unavailable in this browser context.");
  }
}

function setTrack(trackId) {
  if (!TRACKS.some((track) => track.id === trackId)) return;
  state.language = trackId;
  persistState();
  const name = TRACKS.find((track) => track.id === trackId).name;
  $("#track-confirm").textContent = `Current track: ${name}`;
  $("#progress-language").textContent = `${name} track`;
  if (!$("#beginner-workspace").hidden) {
    const beginner = getBeginnerLesson(currentBeginnerId);
    if (beginner) {
      $("#beginner-editor").value = getBeginnerSnippet(trackId, beginner);
      $("#beginner-output").textContent = "Run the example to inspect its output.";
      $("#beginner-run-state").textContent = `${trackId} · local preview`;
    }
  }
  if (currentLessonId) {
    $("#editor-language").value = trackId;
    resetEditor();
    $("#runner-label").textContent = trackId === "javascript" ? "Isolated worker" : "Teaching preview";
    $("#runner-note").textContent = trackId === "javascript" ? "JavaScript executes in a short-lived browser worker with a time limit. No code is sent to the server." : `${name} uses a small teaching preview, not a full compiler.`;
  }
  if (supabase && authUser) saveProfile().catch((error) => showToast(`Track saved locally; sync issue: ${formatError(error)}`));
  renderProgress();
  renderTrackCards();
}

function renderTrackCards() {
  $$("[data-track]").forEach((button) => {
    const active = button.dataset.track === state.language;
    button.textContent = active ? `Selected ${TRACKS.find((track) => track.id === state.language).name} ✓` : `Choose ${TRACKS.find((track) => track.id === button.dataset.track).name} ↗`;
    button.setAttribute("aria-pressed", String(active));
  });
  const current = TRACKS.find((track) => track.id === state.language);
  $("#track-confirm").textContent = `Current track: ${current.name}`;
}

function renderProgress() {
  const completed = getCompletedCount();
  const percent = Math.round(completed / 150 * 100);
  const chapterCount = CHAPTERS.filter((chapter) => state.completedLevels.some((id) => id >= chapter.firstLevel && id <= chapter.lastLevel)).length;
  $("#academy-completed").textContent = `${completed} / 150`;
  $("#academy-progress-bar").style.width = `${percent}%`;
  $("#progress-percent").textContent = `${percent}%`;
  $("#progress-fraction").textContent = `${completed} of 150 levels`;
  $("#progress-bar").style.width = `${percent}%`;
  $("#progress-chapters").textContent = `${chapterCount} chapters started`;
  $("#progress-language").textContent = `${TRACKS.find((track) => track.id === state.language).name} track`;
  $("#coin-balance").textContent = state.coins.toLocaleString("en-US");
  $("#shop-balance").textContent = `${state.coins.toLocaleString("en-US")} ◈`;
  $("#streak-count").textContent = String(state.streak);
  $("#streak-copy").textContent = state.streak ? "A completed learning session keeps your practice rhythm moving." : "Your first completed lesson starts your practice record.";
  const week = $("#week-dots");
  week.replaceChildren();
  const activeDates = new Set(state.activityDates);
  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = new Date(Date.now() - offset * 86400000).toISOString().slice(0, 10);
    const dot = document.createElement("span");
    dot.classList.toggle("is-active", activeDates.has(date));
    dot.title = date;
    week.append(dot);
  }
  const first = completed >= 1;
  const five = completed >= 5;
  const chapter = completed >= 10;
  const awards = [
    ["First lesson", first],
    ["Five-level rhythm", five],
    ["Chapter complete", chapter]
  ];
  const list = $("#achievement-list");
  list.replaceChildren();
  awards.forEach(([label, earned]) => {
    const item = document.createElement("span");
    item.className = `achievement${earned ? " is-earned" : ""}`;
    item.textContent = earned ? `${label} ✓` : label;
    list.append(item);
  });
}

function renderShop() {
  const root = $("#shop-grid");
  root.replaceChildren();
  SHOP_ITEMS.forEach((item) => {
    const owned = state.inventory.includes(item.id);
    const card = document.createElement("article");
    card.className = "shop-card";
    const top = document.createElement("div");
    top.className = "shop-card__top";
    const glyph = document.createElement("span");
    glyph.className = "shop-glyph";
    glyph.textContent = item.glyph;
    const kind = document.createElement("span");
    kind.className = "shop-kind";
    kind.textContent = item.kind;
    top.append(glyph, kind);
    const title = document.createElement("h3");
    title.textContent = item.name;
    const description = document.createElement("p");
    description.textContent = item.description;
    const bottom = document.createElement("div");
    bottom.className = "shop-card__bottom";
    const price = document.createElement("span");
    price.className = "shop-price";
    price.textContent = owned ? "Added to your tools" : `${item.price} ◈`;
    const buy = document.createElement("button");
    buy.type = "button";
    buy.className = `shop-buy${owned ? " shop-owned" : ""}`;
    buy.textContent = owned ? "Owned ✓" : "Unlock tool";
    buy.disabled = owned || state.coins < item.price;
    if (!owned) buy.addEventListener("click", () => purchaseItem(item.id));
    bottom.append(price, buy);
    card.append(top, title, description, bottom);
    root.append(card);
  });
}

async function purchaseItem(itemId) {
  const item = SHOP_ITEMS.find((entry) => entry.id === itemId);
  if (!item || state.inventory.includes(itemId)) return;
  if (state.coins < item.price) {
    showToast("You need more Strata Coins for this tool.");
    return;
  }
  try {
    if (supabase && authUser) {
      await supabase.request("/rest/v1/user_inventory", {
        method: "POST",
        headers: { Prefer: "return=representation" },
        body: JSON.stringify({ item_id: itemId })
      });
      state.coins = Math.max(0, state.coins - item.price);
    } else {
      state.coins -= item.price;
    }
    state.inventory.push(itemId);
    persistState();
    renderAll();
    if (supabase && authUser) await refreshRemoteWallet().catch(() => {});
    showToast(`${item.name} added to your learning tools.`);
  } catch (error) {
    showToast(`Purchase not completed: ${formatError(error)}`);
  }
}

function renderJournal() {
  const unlocked = state.inventory.includes("field-notes");
  $("#journal-input").disabled = !unlocked;
  $("#save-note").disabled = !unlocked;
  $("#journal-status").textContent = unlocked ? "Your notes are saved on this device or synced to your account." : "Field notes is locked.";
  $("#journal-lock-note").textContent = unlocked ? "Your own explanations, saved for review." : "Unlock Field notes in the shop to save and revisit your own explanations.";
  const root = $("#journal-list");
  root.replaceChildren();
  state.notes.forEach((note) => {
    const article = document.createElement("article");
    article.className = "journal-note";
    const body = document.createElement("p");
    body.textContent = note.body;
    const meta = document.createElement("small");
    const date = note.createdAt ? new Date(note.createdAt) : new Date();
    meta.textContent = Number.isNaN(date.getTime()) ? "Saved note" : `Saved ${date.toLocaleDateString()}`;
    article.append(body, meta);
    root.append(article);
  });
}

async function saveNote() {
  if (!state.inventory.includes("field-notes")) return;
  const body = $("#journal-input").value.trim();
  if (!body) {
    showToast("Write a short explanation before saving.");
    return;
  }
  if (body.length > 2000) {
    showToast("Keep each note under 2,000 characters.");
    return;
  }
  try {
    if (supabase && authUser) {
      await supabase.request("/rest/v1/learning_notes", {
        method: "POST",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ body })
      });
      const rows = await supabase.request("/rest/v1/learning_notes?select=id,body,created_at&order=created_at.desc&limit=100");
      state.notes = rows.map((row) => ({ id: row.id, body: row.body, createdAt: row.created_at }));
    } else {
      state.notes.unshift({ body, createdAt: new Date().toISOString() });
      state.notes = state.notes.slice(0, 100);
    }
    persistState();
    $("#journal-input").value = "";
    renderJournal();
    showToast("Field note saved.");
  } catch (error) {
    showToast(`Note was not saved: ${formatError(error)}`);
  }
}

function updateGuideContext() {
  const lesson = currentLessonId ? getLesson(currentLessonId) : null;
  const beginner = !lesson && !$("#beginner-workspace").hidden ? getBeginnerLesson(currentBeginnerId) : null;
  const current = lesson || beginner;
  $("#guide-context").textContent = current ? `Current lesson: ${current.title} · ${state.language}` : `Current track: ${state.language} · Ready for a question.`;
}

function addGuideMessage(message, type) {
  const root = $("#guide-messages");
  const bubble = document.createElement("div");
  bubble.className = `guide-message guide-message--${type}`;
  bubble.textContent = message;
  root.append(bubble);
  root.scrollTop = root.scrollHeight;
}

async function askGuide(question) {
  const clean = question.trim().slice(0, 1800);
  if (!clean) return;
  addGuideMessage(clean, "user");
  $("#guide-input").value = "";
  const lesson = currentLessonId ? getLesson(currentLessonId) : getBeginnerLesson(currentBeginnerId);
  try {
    const response = await fetch("/api/tutor", {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({
        question: clean,
        language: state.language,
        context: lesson ? { title: lesson.title, hint: lesson.hint } : null
      })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Guide request failed.");
    addGuideMessage(data.reply, "bot");
  } catch (error) {
    addGuideMessage(`I could not load a guide response: ${formatError(error)}. Try again with a shorter question.`, "bot");
  }
}

function toggleGuide(open) {
  $("#guide-panel").hidden = !open;
  $("#guide-launcher").setAttribute("aria-expanded", String(open));
  if (open) $("#guide-input").focus();
}

function setupHeroStatus() {
  const startedAt = Date.now();
  const status = $("#status-copy");
  const update = () => {
    const elapsed = Math.floor((Date.now() - startedAt) / 60000);
    status.textContent = elapsed < 1 ? "learning environment ready" : `curriculum indexed ${elapsed} minute${elapsed === 1 ? "" : "s"} ago`;
  };
  setInterval(update, 30000);
  update();
}

function prefersReducedMotion() {
  return window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
}

function setupParallax() {
  if (prefersReducedMotion()) return;
  const targets = $$('[data-parallax]');
  if (!targets.length) return;
  let frame = 0;
  const update = () => {
    frame = 0;
    const height = window.innerHeight || 1;
    for (const element of targets) {
      const rect = element.getBoundingClientRect();
      const factor = Math.min(.12, Math.max(0, Number(element.dataset.parallax) || .04));
      const offset = (rect.top + rect.height / 2 - height / 2) * factor;
      element.style.setProperty("--parallax-y", `${Math.max(-24, Math.min(24, offset * -1))}px`);
    }
  };
  const request = () => {
    if (!frame) frame = requestAnimationFrame(update);
  };
  window.addEventListener("scroll", request, { passive: true });
  window.addEventListener("resize", request, { passive: true });
  request();
}

function setupMobileNav() {
  const button = $("#menu-toggle");
  const nav = $("#mobile-nav");
  button.addEventListener("click", () => {
    const open = button.getAttribute("aria-expanded") !== "true";
    button.setAttribute("aria-expanded", String(open));
    nav.hidden = !open;
  });
  $$('a[href^="#"]', nav).forEach((link) => link.addEventListener("click", () => {
    nav.hidden = true;
    button.setAttribute("aria-expanded", "false");
  }));
}

function setupEvents() {
  $("#auth-open").addEventListener("click", () => openAuth("signin"));
  $("#auth-close").addEventListener("click", closeAuth);
  $("#auth-modal").addEventListener("click", (event) => { if (event.target === $("#auth-modal")) closeAuth(); });
  $("#auth-form").addEventListener("submit", handleAuthSubmit);
  $$("[data-auth-mode]").forEach((button) => button.addEventListener("click", () => setAuthMode(button.dataset.authMode)));
  $("#auth-signout").addEventListener("click", signOut);
  $$("[data-track]").forEach((button) => button.addEventListener("click", () => setTrack(button.dataset.track)));
  $("#beginner-start").addEventListener("click", () => {
    const next = BEGINNER_LESSONS.find((lesson) => !state.completedBeginners.includes(lesson.id));
    openBeginner(next?.id || 1);
  });
  $("#beginner-close").addEventListener("click", closeBeginner);
  $("#beginner-complete").addEventListener("click", completeBeginner);
  $("#beginner-run").addEventListener("click", runBeginnerExample);
  $("#beginner-editor").addEventListener("keydown", (event) => {
    if (event.key === "Tab") {
      event.preventDefault();
      const target = event.currentTarget;
      target.setRangeText("  ", target.selectionStart, target.selectionEnd, "end");
    }
  });
  $("#lesson-search").addEventListener("input", renderAcademy);
  $("#chapter-filter").addEventListener("change", () => { if ($("#chapter-filter").value !== "all") openChapters.add(Number($("#chapter-filter").value)); renderAcademy(); });
  $("#lesson-close").addEventListener("click", closeLesson);
  $("#quiet-toggle").addEventListener("click", toggleQuietMode);
  $("#lesson-show-hint").addEventListener("click", () => {
    const lesson = getLesson(currentLessonId);
    if (!lesson) return;
    const deeper = state.inventory.includes("concept-lens") ? " Try changing one input value, predict the output, and only then run the example." : "";
    $("#lesson-hint-box").hidden = false;
    $("#lesson-hint").textContent = lesson.hint + deeper;
    $("#lesson-show-hint").textContent = "Hint revealed";
  });
  $("#editor-language").addEventListener("change", (event) => setTrack(event.target.value));
  $("#code-editor").addEventListener("input", updateEditorGutter);
  $("#code-editor").addEventListener("keydown", (event) => {
    if (event.key === "Tab") {
      event.preventDefault();
      const target = event.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      target.setRangeText("  ", start, end, "end");
      updateEditorGutter();
    }
  });
  $("#run-code").addEventListener("click", runCode);
  $("#reset-code").addEventListener("click", resetEditor);
  $("#complete-level").addEventListener("click", completeLesson);
  $("#save-note").addEventListener("click", saveNote);
  $("#guide-launcher").addEventListener("click", () => toggleGuide($("#guide-panel").hidden));
  $("#guide-close").addEventListener("click", () => toggleGuide(false));
  $("#guide-form").addEventListener("submit", (event) => { event.preventDefault(); askGuide($("#guide-input").value); });
  $$("[data-guide-prompt]").forEach((button) => button.addEventListener("click", () => askGuide(button.dataset.guidePrompt)));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeAuth();
      toggleGuide(false);
      $("#mobile-nav").hidden = true;
      $("#menu-toggle").setAttribute("aria-expanded", "false");
    }
  });
  setupMobileNav();
}

function renderAtlas() {
  const panel = $("#atlas-panel");
  const unlocked = state.inventory.includes("chapter-atlas");
  panel.hidden = !unlocked;
  if (!unlocked) return;
  const root = $("#atlas-grid");
  root.replaceChildren();
  const next = nextUnlockedLevel();
  CHAPTERS.forEach((chapter) => {
    const completed = state.completedLevels.filter((id) => id >= chapter.firstLevel && id <= chapter.lastLevel).length;
    const article = document.createElement("button");
    article.type = "button";
    article.className = `atlas-node${completed === 10 ? " is-complete" : ""}${chapter.firstLevel > next ? " is-locked" : ""}`;
    const number = document.createElement("span");
    number.className = "micro-label";
    number.textContent = `Chapter ${String(chapter.id).padStart(2, "0")}`;
    const name = document.createElement("strong");
    name.textContent = chapter.title;
    const link = document.createElement("small");
    link.textContent = chapter.id === 1 ? "Entry point" : `Builds on chapter ${String(chapter.id - 1).padStart(2, "0")}`;
    const progress = document.createElement("span");
    progress.className = "atlas-progress";
    progress.textContent = `${completed}/10 complete`;
    article.append(number, name, link, progress);
    article.disabled = chapter.firstLevel > next && completed === 0;
    article.addEventListener("click", () => {
      $("#chapter-filter").value = String(chapter.id);
      openChapters.add(chapter.id);
      renderAcademy();
      $("#academy").scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
    });
    root.append(article);
  });
}

function renderRecallDeck() {
  const panel = $("#recall-panel");
  const unlocked = state.inventory.includes("recall-deck");
  panel.hidden = !unlocked;
  if (!unlocked) return;
  const root = $("#recall-grid");
  root.replaceChildren();
  const recent = [...state.completedLevels].sort((a, b) => b - a).slice(0, 3).map(getLesson).filter(Boolean);
  $("#recall-count").textContent = recent.length ? `${recent.length} concepts ready` : "No concepts yet";
  if (!recent.length) {
    const empty = document.createElement("p");
    empty.className = "feedback-line";
    empty.textContent = "Complete an academy level and its concept will appear here for active recall.";
    root.append(empty);
    return;
  }
  recent.forEach((lesson) => {
    const card = document.createElement("article");
    card.className = "recall-card";
    const meta = document.createElement("span");
    meta.className = "micro-label";
    meta.textContent = `Level ${String(lesson.id).padStart(3, "0")} · ${lesson.chapterTitle}`;
    const quiz = document.createElement("div");
    quiz.className = "recall-question";
    card.append(meta, quiz);
    makeQuiz(quiz, { question: lesson.check, choices: lesson.choices, answer: lesson.answer }, (passed) => {
      if (passed) showToast(`Recall complete: ${lesson.title}.`);
    });
    root.append(card);
  });
}

function renderBeginnerStart() {
  const next = BEGINNER_LESSONS.find((lesson) => !state.completedBeginners.includes(lesson.id));
  $("#beginner-start").textContent = next ? (state.completedBeginners.length ? `Continue at lesson ${next.id} ↗` : "Open the beginner track ↗") : "Review the beginner track ↗";
}

function renderAll() {
  renderTrackCards();
  renderAcademy();
  renderProgress();
  renderShop();
  renderJournal();
  renderAtlas();
  renderRecallDeck();
  renderBeginnerStart();
  if (currentLessonId) {
    renderTrace(getLesson(currentLessonId));
    $("#quiet-toggle").hidden = !state.inventory.includes("quiet-workspace");
    $("#lesson-show-hint").textContent = state.inventory.includes("concept-lens") ? "Reveal a deeper hint" : "Reveal a hint";
  }
  updateGuideContext();
}

async function init() {
  $("#footer-year").textContent = String(new Date().getFullYear());
  renderChapterFilter();
  setupEvents();
  setupHeroStatus();
  setupParallax();
  waveCleanup = MonochromeWave.mount($("[data-mw]"));
  window.addEventListener("pagehide", () => waveCleanup?.(), { once: true });
  renderAll();
  setAuthMode("signin");
  await restoreAuthentication();
  if (!supabase) {
    $("#auth-feedback").textContent = "Preview mode is active. Add Supabase Worker variables and run the SQL migration to enable account sync.";
  }
  if (state.completedBeginners.length) {
    const next = BEGINNER_LESSONS.find((lesson) => !state.completedBeginners.includes(lesson.id));
    $("#beginner-start").textContent = next ? `Continue at lesson ${next.id} ↗` : "Review the beginner track ↗";
  }
  window.addEventListener("pagehide", () => { if (typeof waveCleanup === "function") waveCleanup(); }, { once: true });
}

init().catch((error) => {
  console.error("Strata initialization failed:", error);
  showToast("Some academy features could not initialize. Reload the page and check the browser console.");
});
