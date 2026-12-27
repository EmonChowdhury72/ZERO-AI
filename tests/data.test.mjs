import test from "node:test";
import assert from "node:assert/strict";
import { empty, parse, rename, removeProject, editDraft, dropDraft, newSession, isInterrupted } from "../lib/data.ts";
test("bad storage falls back", () => { for (const raw of [null, "{", '{"chats":5}']) assert.deepEqual(parse(raw), empty); });
test("rename ignores blanks", () => { const l = [{ id: 1, title: "a" }]; assert.equal(rename(l, 1, " ")[0].title, "a"); assert.equal(rename(l, 1, " b ")[0].title, "b"); });
test("deleting a project keeps its chats", () => {
  const d = removeProject({ ...empty, projects: [{ id: 1, title: "p" }], chats: [{ id: 2, title: "c", messages: [], done: [], projectId: 1 }] }, 1);
  assert.equal(d.chats.length, 1); assert.equal(d.chats[0].projectId, undefined);
});
test("new session resets roadmap and unsent new draft only", () => {
  const all = editDraft(editDraft({}, null, { text: "n" }), 1, { text: "a" });
  const next = newSession(all);
  assert.deepEqual(next.done, []); assert.equal(next.drafts.new, undefined); assert.equal(next.drafts["1"].text, "a");
});
test("drafts and attachments stay with their conversation", () => {
  const all = editDraft(editDraft({}, 1, { text: "a", file: "a.pdf" }), 2, { text: "b" });
  assert.deepEqual(all["1"], { text: "a", file: "a.pdf" }); assert.deepEqual(all["2"], { text: "b", file: "" });
  assert.equal(dropDraft(all, 1)["1"], undefined);
});
test("a reloaded unanswered request is recoverable", () => {
  const saved = parse(JSON.stringify({ chats: [{ id: 1, title: "t", done: [], messages: [{ role: "user", text: "q" }] }] }));
  assert.equal(isInterrupted(saved.chats[0].messages, false), true);
  assert.equal(isInterrupted(saved.chats[0].messages, true), false);
  assert.equal(isInterrupted([{ role: "assistant", text: "r" }], false), false);
});
