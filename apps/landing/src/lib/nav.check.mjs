import assert from "node:assert/strict";
import { expandActivities } from "./nav.js";

const acts = [
  { path: "/sinh-hoat/a", what: "A" },
  { path: "/sinh-hoat/b", what: "B" },
];
const items = [{ to: "/gioi-thieu", label: "Giới thiệu" }, { to: "/sinh-hoat", label: "Sinh hoạt" }, { to: "/video", label: "Video" }];

const out = expandActivities(items, acts);
assert.deepEqual(out.map((i) => i.to), ["/gioi-thieu", "/sinh-hoat", "/sinh-hoat/a", "/sinh-hoat/b", "/video"]);
assert.deepEqual(out.map((i) => i.group), [undefined, "Hoạt động", "Hoạt động", "Hoạt động", undefined]);
assert.equal(out[1].label, "Lịch sinh hoạt");
assert.deepEqual([out[0], out[4]], [items[0], items[2]]);
assert.equal(expandActivities([{ to: "/sinh-hoat", label: "x", group: "Sinh hoạt" }], acts)[2].group, "Sinh hoạt");
assert.equal(expandActivities(items, []), items);
console.log("nav.check ok");
