// Unit tests for the WhatsApp hazri parser embedded in index.html.
// Run: node tests/wa-import.test.js
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const start = html.indexOf("/* WA_IMPORT_PARSER_START */");
const end = html.indexOf("/* WA_IMPORT_PARSER_END */");
assert(start >= 0 && end > start, "parser markers not found in index.html");
const code = html.slice(start, end);
const { parseWaHazriMessage, waMatchByName } = new Function(
  code + "\nreturn { parseWaHazriMessage, waMatchByName };"
)();

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log("ok - " + name);
}

// Format (i): date / site code / name p
check("format 78/8 with amount", () => {
  const r = parseWaHazriMessage("16 December 2026\n78/8\nUsman p 1500\n Brijesh p");
  assert.strictEqual(r.date, "2026-12-16");
  assert.strictEqual(r.siteText, "78/8");
  assert.deepStrictEqual(r.rows, [
    { name: "Usman", days: 1, status: "P", withdraw: 1500 },
    { name: "Brijesh", days: 1, status: "P", withdraw: 0 },
  ]);
});

// Format (ii): site header / Hindi date / bulleted P-A
check("format Montfort school Hindi date", () => {
  const r = parseWaHazriMessage(
    "🏠 *Montfort school*\n📅 17 दिसंबर 2026\n――――――――――――\n• Gouri – P\n• Manish – A\n• Mohan – P \n• Ramesh – A\n• Sagar – P \n• Sonu – A\n• Vishal – A"
  );
  assert.strictEqual(r.date, "2026-12-17");
  assert.strictEqual(r.siteText, "Montfort school");
  assert.strictEqual(r.rows.length, 7);
  assert.deepStrictEqual(r.rows.map((x) => x.name), ["Gouri", "Manish", "Mohan", "Ramesh", "Sagar", "Sonu", "Vishal"]);
  assert.deepStrictEqual(r.rows.map((x) => x.days), [1, 0, 1, 0, 1, 0, 0]);
});

// Statuses H / 1.5 / 2 / share-format tokens, rupee amount
check("statuses and rupee amount", () => {
  const r = parseWaHazriMessage("17/12/2026\nSite A\nRam – H\nShyam – 1.5 ₹2,000\nMohan 2P\nSohan P/2\nKishan A");
  assert.strictEqual(r.date, "2026-12-17");
  assert.deepStrictEqual(r.rows.map((x) => x.days), [0.5, 1.5, 2, 0.5, 0]);
  assert.strictEqual(r.rows[1].withdraw, 2000);
});

// No date in message -> date empty (UI defaults to selected date)
check("missing date", () => {
  const r = parseWaHazriMessage("78/8\nUsman p");
  assert.strictEqual(r.date, "");
  assert.strictEqual(r.siteText, "78/8");
  assert.strictEqual(r.rows.length, 1);
});

// Garbage / empty
check("empty message warns, no rows", () => {
  const r = parseWaHazriMessage("  \n\n");
  assert.strictEqual(r.rows.length, 0);
  assert(r.warnings.length >= 1);
});

// Invalid date rejected
check("invalid date 31 Feb rejected", () => {
  const r = parseWaHazriMessage("31 February 2026\n78/8\nUsman p");
  assert.strictEqual(r.date, "");
});

// Name matching: exact, first-name unique, ambiguous, unmatched
check("worker matching", () => {
  const labs = [
    { id: "1", label: "Usman" },
    { id: "2", label: "Brijesh Kumar" },
    { id: "3", label: "Ram Singh" },
    { id: "4", label: "Ram Kumar" },
  ];
  assert.strictEqual(waMatchByName("usman", labs).id, "1");
  assert.strictEqual(waMatchByName("Brijesh", labs).id, "2");
  const amb = waMatchByName("Ram", labs);
  assert.strictEqual(amb.id, "");
  assert.deepStrictEqual(amb.ambiguous.sort(), ["3", "4"]);
  assert.strictEqual(waMatchByName("Zafar", labs).id, "");
});

// Site matching
check("site matching", () => {
  const sites = [
    { id: "s1", label: "78/8" },
    { id: "s2", label: "Montfort school" },
  ];
  assert.strictEqual(waMatchByName("78/8", sites).id, "s1");
  assert.strictEqual(waMatchByName("montfort", sites).id, "s2");
  assert.strictEqual(waMatchByName("Unknown place", sites).id, "");
});


console.log("\n" + passed + " tests passed");
