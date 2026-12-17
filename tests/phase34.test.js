// Phase 3+4 tests: quick wins + undo/audit/month-lock helpers in index.html.
// Run: node tests/phase34.test.js
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const vm = require("vm");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
let passed = 0;
function check(name, fn) { fn(); passed++; console.log("ok - " + name); }

// Extract the Phase 3+4 core block and run it with stubs.
const a = html.indexOf("/* ===== PHASE 3+4:");
const b = html.indexOf("/* ===== END PHASE 3+4 CORE ===== */");
assert(a >= 0 && b > a, "phase34 core markers");
const core = html.slice(a, b);

const writes = [];
let toastBtn = null;
function fakeEl() {
  return {
    style: {}, children: [], textContent: "", innerHTML: "",
    appendChild(c) { this.children.push(c); if (c && c._isBtn) toastBtn = c; },
    addEventListener() {},
  };
}
const sandbox = {
  console, setTimeout, clearTimeout,
  company: "shukla123",
  smAuthUser: { email: "admin@example.com" },
  fmtLocalDate: (d) => d.toISOString().slice(0, 10),
  getMon: () => "2026-12",
  alert: (m) => { sandbox._alert = m; },
  confirm: () => true,
  window: {},
  document: {
    _els: {},
    getElementById(id) { return this._els[id] || null; },
    createElement(tag) { const e = fakeEl(); e._isBtn = tag === "button"; return e; },
    body: { appendChild() {} },
  },
  db: {
    ref(p) {
      return {
        set(v) { writes.push({ op: "set", path: p, val: v }); return Promise.resolve(); },
        remove() { writes.push({ op: "remove", path: p }); return Promise.resolve(); },
        update(v) { writes.push({ op: "update", path: p, val: v }); return Promise.resolve(); },
      };
    },
  },
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(core, sandbox);
const {
  smCostMonth, smMonthlySiteCostTotal, smSelectableSiteIds, smIsSiteDeletedArchived,
  smBlankAgreementClient, smAuditEntry, smIsMonthLocked, smMonthOf, smLockGuard,
  smDeleteWithUndo,
} = sandbox;

check("monthly profit: site cost month+date dono ginne jaate hain, total se reconcile", () => {
  const costs = {
    c1: { siteId: "s1", month: "2026-11", amount: 5000 },              // purana shape: sirf month
    c2: { siteId: "s1", month: "2026-12", date: "2026-12-05", amount: 3000, extra: true },
    c3: { siteId: "s1", date: "2026-12-20", amount: 2000 },           // sirf date
    c4: { siteId: "s2", month: "2026-12", amount: 7000 },
    c5: { siteId: "s1", month: "bad", date: "2026-11-02", amount: 1000 }, // kharab month -> date
  };
  assert.strictEqual(smCostMonth(costs.c1), "2026-11");
  assert.strictEqual(smCostMonth(costs.c5), "2026-11");
  assert.strictEqual(smMonthlySiteCostTotal(costs, "2026-11", "s1"), 6000);
  assert.strictEqual(smMonthlySiteCostTotal(costs, "2026-12", "s1"), 5000);
  assert.strictEqual(smMonthlySiteCostTotal(costs, "2026-12"), 12000);
  // Monthly profit fixture: received 20000 (Dec, s1) - labour 8000 - site cost 5000 = 7000
  const monthlyProfit = 20000 - 8000 - smMonthlySiteCostTotal(costs, "2026-12", "s1");
  assert.strictEqual(monthlyProfit, 7000);
  // Saare mahino ka jod = all-time site cost (calcSite wala total)
  const allMonths = ["2026-11", "2026-12"].reduce((t, m) => t + smMonthlySiteCostTotal(costs, m, "s1"), 0);
  assert.strictEqual(allMonths, 11000);
  assert(html.includes("cost += smMonthlySiteCostTotal(siteCosts, mon, sid);"), "monthly profit dono jagah fix");
  assert(!/c\.date && c\.date\.startsWith\(mon\)\) cost \+=/.test(html), "purana date-only filter gaya");
});

check("deleted/archived/fake site dropdown se bahar, band site sirf filter/selected me", () => {
  const sites = {
    s1: { house: "78/8", status: "चल रहा" },
    s2: { house: "574/7", status: "पूरा" },
    s3: { house: "Purani", archived: true },
    s4: { house: "Gayi", deleted: true },
    "1735689600000": { house: "1735689600000" },
    s5: { house: "", status: "चल रहा" },
  };
  assert.strictEqual(JSON.stringify(smSelectableSiteIds(sites, "", false)), JSON.stringify(["s1"]));
  assert.strictEqual(JSON.stringify(smSelectableSiteIds(sites, "s2", false)), JSON.stringify(["s2", "s1"])); // edit me selected bana rahe
  assert.strictEqual(JSON.stringify(smSelectableSiteIds(sites, "", true)), JSON.stringify(["s2", "s1"]));    // filter me band site dikhe
  assert.strictEqual(smIsSiteDeletedArchived(undefined, "x"), true);
  assert(html.includes("smSelectableSiteIds(sites, curSite, false)"), "bulk hazri dropdown");
  assert(html.includes("smSelectableSiteIds(sites || {}, \"\", false)"), "whatsapp import sites");
});

check("agreement blank: client fields saaf, rates/sections bane rehte hain", () => {
  const d = { workSite: "118 Model Town", clientName: "Ram", clientPhone: "999", contactName: "X", contactPhone: "888", agreementDate: "06/11/2026", showPersonalInfo: true, sections: [{ id: 1 }] };
  smBlankAgreementClient(d);
  assert.strictEqual(d.workSite, ""); assert.strictEqual(d.clientName, "");
  assert.strictEqual(d.clientPhone, ""); assert.strictEqual(d.agreementDate, "");
  assert.strictEqual(d.showPersonalInfo, false);
  assert.strictEqual(d.sections.length, 1);
  assert(!html.includes('workSite: "House No. 118'), "default site prefill gaya");
  assert(!html.includes('agreementDate: "06/11/2026"'), "default date prefill gaya");
});

check("undo: delete snapshot rakhta hai, Undo dabane par exact wapas + audit", () => {
  writes.length = 0; toastBtn = null;
  sandbox.document._els = {};
  const snap = { date: "2026-12-17", labourId: "L1", days: 1, withdraw: 1500, bike: 100, note: "test" };
  smDeleteWithUndo({
    path: "companies/shukla123/entries/E1", snapshot: snap,
    entity: "attendance", entityId: "E1", label: "Usman hazri", summary: "Usman hazri 1 din",
  });
  assert(writes.some((w) => w.op === "remove" && w.path.endsWith("/entries/E1")), "remove gaya");
  assert(writes.some((w) => w.path.includes("/auditLog/") && w.val.action === "delete"), "audit delete");
  assert(toastBtn && typeof toastBtn.onclick === "function", "undo button bana");
  toastBtn.onclick();
  const restore = writes.find((w) => w.op === "set" && w.path.endsWith("/entries/E1"));
  assert(restore, "restore set gaya");
  assert.deepStrictEqual(JSON.parse(JSON.stringify(restore.val)), snap);
  assert(writes.some((w) => w.path.includes("/auditLog/") && w.val.action === "undo-delete"), "audit undo");
});

check("audit entry shape: ts/action/entity/id/summary/by, summary capped, secret nahi", () => {
  const e = smAuditEntry("create", "attendance", "E1", "x".repeat(400), 123, "a@b.c");
  assert.strictEqual(e.ts, 123); assert.strictEqual(e.action, "create");
  assert.strictEqual(e.entity, "attendance"); assert.strictEqual(e.entityId, "E1");
  assert.strictEqual(e.summary.length, 240); assert.strictEqual(e.by, "a@b.c");
  assert(!("password" in e) && !("pin" in e));
  assert(html.includes('delete data.auditLog;'), "audit backup se bahar");
  assert(html.includes('"monthLocks"'), "monthLocks backup me");
});

check("month lock guard: band mahina roke, khula mahina chale", () => {
  vm.runInContext('monthLocks = { "2026-11": { locked: true }, "2026-10": { locked: false } }', sandbox);
  assert.strictEqual(smMonthOf("2026-11-15"), "2026-11");
  assert.strictEqual(smMonthOf("2026-11"), "2026-11");
  assert.strictEqual(smIsMonthLocked({ "2026-11": { locked: true }, "2026-10": { locked: false } }, "2026-11"), true);
  assert.strictEqual(smIsMonthLocked({ "2026-11": { locked: true }, "2026-10": { locked: false } }, "2026-10"), false);
  sandbox._alert = "";
  assert.strictEqual(smLockGuard("2026-11-15"), true);
  assert(/band \(lock\) hai/.test(sandbox._alert), "Hindi message: " + sandbox._alert);
  assert.strictEqual(smLockGuard("2026-12-01"), false);
  assert.strictEqual(smLockGuard(""), false);
  // Guard sab main save/delete paths me laga hai
  ["saveHazri", "deleteEntry", "saveBulkHazri", "saveWaImport", "saveMatEntry", "deleteMatEntry",
   "addExpense", "deleteExpense", "addSiteCost", "deleteSiteCost", "whAdd", "whDelete"].forEach((fn) => {
    const i = html.indexOf("function " + fn + "(");
    assert(i >= 0 && /smLockGuard|smIsMonthLocked/.test(html.slice(i, i + 1600)), fn + " me lock guard");
  });
});

check("nav: 7 tab fit (flex 1), content padding, hisaab card opening balance", () => {
  assert(html.includes("flex: 1 1 0;"), "bnav flex fit");
  assert(!html.includes("flex: 0 0 calc(18%"), "purana cut-off flex gaya");
  assert(html.includes("padding-bottom: calc(98px"), "bottom padding");
  assert(html.includes("smLockBar"), "lock bar");
  assert(/पिछला|\\u092A\\u093F\\u091B\\u0932\\u093E/.test(html), "opening balance label");
  assert(html.includes("r.c.bal < 0"), "signed opening balance card par");
});

console.log("\n" + passed + " tests passed");
