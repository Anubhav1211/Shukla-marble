// Mock tests for the Firebase Auth gate embedded in index.html.
// Run: node tests/auth-gate.test.js
const fs = require("fs");
const path = require("path");
const assert = require("assert");
const vm = require("vm");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log("ok - " + name);
}

// ---------- code checks ----------
check("auth compat script 9.22.0 hai", () => {
  assert(html.includes("firebasejs/9.22.0/firebase-auth-compat.js"));
});
check("public sign-up nahi hai", () => {
  assert(!html.includes("createUserWithEmailAndPassword"));
});
check("PIN database se nahi padha/likha jaata", () => {
  assert(!html.includes("settings/adminPin"));
  assert(!html.includes("startAdminPinListener"));
  assert(!html.includes("pinOverlay"));
});
check("login form fields sahi hain", () => {
  assert(html.includes('id="authEmail" type="email"'));
  assert(html.includes('id="authPassword" type="password"'));
  assert(html.includes('autocomplete="current-password"'));
});
check("backup me settings/PIN nahi jaata", () => {
  assert(html.includes("delete data.settings"));
  assert(!/"materialSections", "settings"/.test(html));
});
check("rules UID-only template hai", () => {
  const rules = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "database.rules.json"), "utf8"));
  assert(rules.rules[".read"].includes("auth.uid === 'YOUR_ADMIN_UID'"));
  assert(rules.rules[".write"].includes("auth.uid === 'YOUR_ADMIN_UID'"));
  assert.strictEqual(rules.rules.companies.$company.settings.adminPin[".validate"], false);
});
check("bootstrap login se pehle auto-backup nahi chalata", () => {
  const boot = html.slice(html.indexOf("function bootstrap()"));
  const bootBody = boot.slice(0, boot.indexOf("\n}\n"));
  assert(!bootBody.includes("scheduleAutoBackup()"), "bootstrap me scheduleAutoBackup nahi hona chahiye");
  assert(bootBody.includes("initFirebase()"));
});

// ---------- behaviour mock ----------
function extract(startMarker, endMarker) {
  const a = html.indexOf(startMarker);
  const b = html.indexOf(endMarker, a);
  assert(a >= 0 && b > a, "markers not found: " + startMarker);
  return html.slice(a, b + endMarker.length);
}
const authCode = extract("// ================= FIREBASE AUTH (ASLI LOCK) =================",
  "// ================= END FIREBASE AUTH =================");
const startListenCode = (() => {
  const a = html.indexOf("let smListening = false;");
  const b = html.indexOf("\nfunction getMon()", a);
  assert(a >= 0 && b > a);
  return html.slice(a, b);
})();

function makeWorld() {
  const els = {};
  const mkEl = () => ({ style: {}, textContent: "", value: "", disabled: false, focus() {} });
  const store = new Map([
    ["sm_cache_v2:companies/shukla123/labours", JSON.stringify({ x: 1 })],
    ["adminUnlocked", "1"],
    ["sm_outbox_v2", JSON.stringify([{ id: "o1" }])],
  ]);
  const calls = { listenPaths: [], offPaths: [], flush: 0, autoBackup: 0, render: 0 };
  const rawListeners = {};
  const sandbox = {
    console,
    window: {},
    document: { getElementById: (id) => (els[id] = els[id] || mkEl()) },
    localStorage: {
      get length() { return store.size; },
      key: (i) => [...store.keys()][i] || null,
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
    SM_CACHE_PREFIX: "sm_cache_v2:",
    company: "shukla123",
    smListeners: {},
    smData: {},
    smOutbox: [{ id: "o1", path: "companies/shukla123/entries/e1", op: "set", val: {} }],
    matSectionListeners: {},
    labs: { a: {} }, ents: {}, sites: {}, sitePays: {}, labourMonthly: {}, agreements: {},
    expenses: {}, expenseCategories: {}, finalAmountData: {}, bijliBills: {}, withdrawals: {}, siteCosts: {},
    matItems: {}, matEntries: {}, matPayments: {}, matItemsBySection: {}, matEntriesBySection: {}, matPaymentsBySection: {},
    renderAll: () => { calls.render++; },
    scheduleAutoBackup: () => { calls.autoBackup++; },
    startMatSectionsListener: () => { calls.listenPaths.push("materialSections"); },
    confirm: () => true,
    alert: () => {},
    db: null,
  };
  sandbox.db = {
    raw: {
      _smRawListeners: rawListeners,
      ref: (p) => ({ off: () => { calls.offPaths.push(p); } }),
    },
    flushOutbox: () => { calls.flush++; },
    ref: (p) => ({
      on: (evt, cb) => { calls.listenPaths.push(p); rawListeners[p] = cb; },
    }),
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(startListenCode + "\n" + authCode, sandbox);
  return { sandbox, els, store, calls, rawListeners };
}

check("bina login: koi listener nahi, login screen dikhti hai", () => {
  const w = makeWorld();
  let cb;
  w.sandbox.smInitAuth({ setPersistence: () => Promise.resolve(), onAuthStateChanged: (f) => { cb = f; } });
  cb(null);
  assert.strictEqual(w.calls.listenPaths.length, 0);
  assert.strictEqual(w.calls.autoBackup, 0);
  assert.strictEqual(w.els.authOverlay.style.display, "flex");
  assert.strictEqual(w.els.authForm.style.display, "block");
});

check("login par: listeners + outbox flush + auto-backup, overlay band", () => {
  const w = makeWorld();
  let cb;
  w.sandbox.smInitAuth({ setPersistence: () => Promise.resolve(), onAuthStateChanged: (f) => { cb = f; } });
  cb(null);
  cb({ email: "admin@example.com", uid: "u1" });
  assert(w.calls.listenPaths.length >= 10, "data listeners chalne chahiye");
  assert.strictEqual(w.calls.flush, 1);
  assert.strictEqual(w.calls.autoBackup, 1);
  assert.strictEqual(w.els.authOverlay.style.display, "none");
  assert(w.els.authUserBtn.textContent.includes("खाता"), "header par khata menu button");
  assert((w.els.authUserBtn.title || "").includes("admin@example.com"), "email menu/title me");
  const n = w.calls.listenPaths.length;
  cb({ email: "admin@example.com", uid: "u1" }); // dobara event — duplicate listener nahi
  assert.strictEqual(w.calls.listenPaths.length, n);
  assert.strictEqual(w.calls.autoBackup, 1);
});

check("logout par: listeners band, data/cache saaf, outbox surakshit", () => {
  const w = makeWorld();
  let cb;
  w.sandbox.smInitAuth({ setPersistence: () => Promise.resolve(), onAuthStateChanged: (f) => { cb = f; } });
  cb({ email: "admin@example.com", uid: "u1" });
  w.sandbox.labs = { a: { name: "X" } };
  cb(null);
  assert(w.calls.offPaths.length >= 10, "raw listeners detach hone chahiye");
  assert.strictEqual(Object.keys(w.sandbox.labs).length, 0);
  assert.strictEqual(w.store.has("sm_cache_v2:companies/shukla123/labours"), false);
  assert.strictEqual(w.store.has("adminUnlocked"), false);
  assert.strictEqual(w.store.has("sm_outbox_v2"), true, "pending outbox delete nahi hona chahiye");
  assert.strictEqual(w.els.authOverlay.style.display, "flex");
});

check("login error Hindi me samajh aata hai", () => {
  const w = makeWorld();
  assert(w.sandbox.smAuthErrorText({ code: "auth/invalid-credential" }).includes("galat"));
  assert(w.sandbox.smAuthErrorText({ code: "auth/network-request-failed" }).includes("Internet"));
  assert(w.sandbox.smAuthErrorText({ code: "auth/too-many-requests" }).includes("ruk"));
});

console.log("\n" + passed + " tests passed");
