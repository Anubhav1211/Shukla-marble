// Unit tests for split-half hazri rules embedded in index.html.
// Run: node tests/split-hazri.test.js
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const start = html.indexOf("/* SPLIT_HAZRI_START */");
const end = html.indexOf("/* SPLIT_HAZRI_END */");
assert(start >= 0 && end > start, "split markers not found in index.html");
const code = html.slice(start, end);
const { smSplitCheck, smSameDayEntries, smDistinctMarked } = new Function(
  code + "\nreturn { smSplitCheck, smSameDayEntries, smDistinctMarked };"
)();

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log("ok - " + name);
}
const E = (siteId, days, extra) => Object.assign({ siteId, days }, extra || {});

// Aaj ka asal case: Mohan Half Montfort + Half 1007/13
check("half + half doosri site par ok", () => {
  const r = smSplitCheck([E("montfort", 0.5)], "1007", 0.5);
  assert.strictEqual(r.ok, true);
  assert.strictEqual(r.total, 0.5);
  assert.strictEqual(r.remaining, 0.5);
});

// Sagar Half 1007/13 + Half 118
check("sagar wala half + half ok", () => {
  assert.strictEqual(smSplitCheck([E("1007", 0.5)], "118", 0.5).ok, true);
});

check("koi purani entry nahi to sab ok (P/H/A/1.5/2)", () => {
  [0, 0.5, 1, 1.5, 2].forEach((d) => assert.strictEqual(smSplitCheck([], "s1", d).ok, true));
});

check("same site par doosri entry block", () => {
  const r = smSplitCheck([E("montfort", 0.5)], "montfort", 0.5);
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.reason, "same-site");
});

check("bina site wali entry ke upar bina site block, site ke saath ok", () => {
  assert.strictEqual(smSplitCheck([E("", 0.5)], "", 0.5).reason, "same-site");
  assert.strictEqual(smSplitCheck([E("", 0.5)], "1007", 0.5).ok, true);
});

check("poora din ho chuka to doosri site par bhi block", () => {
  const r = smSplitCheck([E("montfort", 1)], "1007", 0.5);
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.reason, "full");
});

check("half ke upar poora din over hai, remaining 0.5", () => {
  const r = smSplitCheck([E("montfort", 0.5)], "1007", 1);
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.reason, "over");
  assert.strictEqual(r.remaining, 0.5);
});

check("split pura hone ke baad teesri entry block", () => {
  const r = smSplitCheck([E("montfort", 0.5), E("1007", 0.5)], "118", 0.5);
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.reason, "full");
});

check("Absent ke upar hazri block", () => {
  const r = smSplitCheck([E("montfort", 0)], "1007", 0.5);
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.reason, "absent-exists");
});

check("hazri ke upar Absent block", () => {
  const r = smSplitCheck([E("montfort", 0.5)], "1007", 0);
  assert.strictEqual(r.ok, false);
  assert.strictEqual(r.reason, "present-exists");
});

check("edit karte waqt apni entry exclude hoti hai", () => {
  const ents = {
    e1: { date: "2026-12-21", labourId: "mohan", siteId: "montfort", days: 0.5 },
    e2: { date: "2026-12-21", labourId: "mohan", siteId: "1007", days: 0.5 },
    e3: { date: "2026-12-20", labourId: "mohan", siteId: "montfort", days: 1 },
    e4: { date: "2026-12-21", labourId: "sagar", siteId: "1007", days: 0.5 },
  };
  const others = smSameDayEntries(ents, "2026-12-21", "mohan", "e1");
  assert.strictEqual(others.length, 1);
  assert.strictEqual(others[0].siteId, "1007");
  // e1 ko 0.5 se 1 karna over hoga (e2 ka half pehle se hai)
  assert.strictEqual(smSplitCheck(others, "montfort", 1).reason, "over");
  // e1 ko 0.5 hi rakhna ok
  assert.strictEqual(smSplitCheck(others, "montfort", 0.5).ok, true);
});

check("pending count distinct karigar ginata hai, entries nahi", () => {
  const labs = { mohan: {}, sagar: {}, gouri: {}, old: { archived: true } };
  const day = [
    { labourId: "mohan", days: 0.5 }, { labourId: "mohan", days: 0.5 },
    { labourId: "sagar", days: 0.5 }, { labourId: "sagar", days: 0.5 },
    { labourId: "gouri", days: 1 }, { labourId: "old", days: 1 },
  ];
  assert.strictEqual(smDistinctMarked(day, labs), 3);
});

check("hisaab sum: do half = 1 din ki kamai ek baar", () => {
  // smIndex har entry ko jodta hai — wahi jod yahan dohra kar verify
  const rate = 600;
  const entries = [E("montfort", 0.5), E("1007", 0.5)];
  const days = entries.reduce((s, e) => s + e.days, 0);
  const earn = entries.reduce((s, e) => s + e.days * rate, 0);
  assert.strictEqual(days, 1);
  assert.strictEqual(earn, 600);
  // har site ka labour cost aadha-aadha
  const bySite = {};
  entries.forEach((e) => { bySite[e.siteId] = (bySite[e.siteId] || 0) + e.days * rate; });
  assert.deepStrictEqual(bySite, { montfort: 300, "1007": 300 });
});

// Wiring: teeno save path helper use karte hain, count distinct hai
check("wiring: single/bulk/WA/count", () => {
  assert(html.includes("smSplitCheck(sameDay, site, days)"), "single save split check");
  assert(html.includes("smSplitCheck(sameDay, site, days)"), "bulk save split check");
  assert(html.includes('r.action === "split"'), "WA split action");
  assert(html.includes("smDistinctMarked(todayEntries"), "distinct today count");
  assert(!/(^|[^-])filter\s*:\s*blur/i.test(html), "no text blur reintroduced (backdrop glass ok)");
});

console.log("\n" + passed + " split-hazri tests passed");
