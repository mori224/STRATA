import test from "node:test";
import assert from "node:assert/strict";
import { TRACKS, CHAPTERS, LESSONS, BEGINNER_LESSONS, SHOP_ITEMS, getLesson, getBeginnerSnippet } from "../public/js/curriculum.js";

test("the syllabus contains fifteen chapters and one hundred fifty unique levels", () => {
  assert.equal(CHAPTERS.length, 15);
  assert.equal(LESSONS.length, 150);
  assert.deepEqual(LESSONS.map((lesson) => lesson.id), Array.from({ length: 150 }, (_, index) => index + 1));
  assert.equal(new Set(LESSONS.map((lesson) => lesson.title)).size, 150);
  assert.ok(CHAPTERS.every((chapter) => chapter.count === 10));
});

test("each academy lesson has a usable objective, hint, challenge, and concept check", () => {
  for (const lesson of LESSONS) {
    assert.ok(lesson.objective.length > 20, `lesson ${lesson.id} objective`);
    assert.ok(lesson.hint.length > 20, `lesson ${lesson.id} hint`);
    assert.ok(lesson.challenge.length > 20, `lesson ${lesson.id} challenge`);
    assert.equal(lesson.choices.length, 4);
    assert.ok(lesson.answer >= 0 && lesson.answer < lesson.choices.length);
    for (const track of TRACKS) assert.ok(lesson.exampleByLanguage[track.id], `${lesson.id} / ${track.id}`);
  }
});

test("beginner path and language tracks are present", () => {
  assert.equal(BEGINNER_LESSONS.length, 12);
  assert.deepEqual(TRACKS.map((track) => track.id), ["python", "javascript", "rust", "sql"]);
  for (const track of TRACKS) assert.ok(getBeginnerSnippet(track.id, BEGINNER_LESSONS[0]).length > 0);
});

test("shop contains six distinct and bounded-price learning tools", () => {
  assert.equal(SHOP_ITEMS.length, 6);
  assert.equal(new Set(SHOP_ITEMS.map((item) => item.id)).size, 6);
  assert.ok(SHOP_ITEMS.every((item) => item.price > 0 && item.price <= 5000));
});

test("lesson lookup is deterministic and rejects unknown levels", () => {
  assert.equal(getLesson(1).title, LESSONS[0].title);
  assert.equal(getLesson(150).id, 150);
  assert.equal(getLesson(151), null);
});
