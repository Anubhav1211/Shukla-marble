// UI audit fixes (18 Dec 2026) — grep/logic checks, no DOM/Firebase.
const fs = require("fs");
const assert = require("assert");
const html = fs.readFileSync(__dirname + "/../index.html", "utf8");
let n = 0;
function check(name, fn) { fn(); n++; console.log("ok - " + name); }

check("DOCTYPE hai, contamination gaya (Optimistic/ecto/tailwind import nahi)", () => {
  assert(html.startsWith("<!DOCTYPE html>"));
  assert(!html.includes("Optimistic"));
  assert(!html.includes("ecto:"));
  assert(!html.includes('@import "tailwindcss"'));
  assert(!html.includes("manifest.json"));
});
check("duplicate smEditOv DOM nahi (sirf JS banata hai)", () => {
  assert.strictEqual((html.match(/id="smEditOv"/g) || []).length, 0);
  assert.strictEqual((html.match(/ov\.id = 'smEditOv'/g) || []).length, 1);
  assert.strictEqual((html.match(/<style>\.sm-edit-ov\{display:none/g) || []).length, 1);
});
check("viewport zoom allowed, input 16px, nav 11px", () => {
  assert(!html.includes("user-scalable=no"));
  assert(!html.includes("maximum-scale"));
  assert(html.includes(".input,select.input,textarea.input{font-size:16px!important"));
  assert(html.includes(".bnav-item{font-size:11px!important}"));
  assert(!html.includes("#94A3B8"));
});
check("toast resolve + last-saved + skeleton", () => {
  assert(html.includes("resolveSavingToast"));
  assert(html.includes("✓ सेव हो गया"));
  assert(html.includes("smLastSaved"));
  assert(html.includes("डेटा लोड हो रहा है…"));
  assert(html.includes("लोड हो रहा है…"));
});
check("WhatsApp save gating + clear + tab-leave clear", () => {
  assert(html.includes("const unresolved = st.rows.filter"));
  assert(html.includes("नाम पक्का नहीं"));
  assert(html.includes("function waImportClear()"));
  assert(html.includes("✕ साफ़ करो"));
  assert(html.includes('id !== "e"'));
});
check("header user menu, email tap par logout nahi", () => {
  assert(html.includes('onclick="smUserMenu(event)"'));
  assert(html.includes("window.smUserMenu"));
  assert(!html.includes('onclick="smLogout()" title="Logout"'));
});
check("month lock default current month + close label alag + button me mahina", () => {
  assert(html.includes("default: chal raha mahina"));
  assert(html.includes("बंद करें (बिना लॉक किए)"));
  assert(html.includes('id="smLockBtn"'));
});
check("backup danger zone + search + Hindi labels", () => {
  assert(html.includes("ख़तरा क्षेत्र — Restore"));
  assert(html.includes('id="bkSearch"'));
  assert(html.includes("अन्य जानकारी"));
  assert(html.includes("⚙️ सेटिंग / बैकअप"));
});
check("delete demotion ⋯ + prompt modal (native prompt sirf dead editMatSection me)", () => {
  assert(html.includes("demoteDeletes"));
  assert(html.includes("sm-more-btn"));
  assert(html.includes("window.smPromptModal"));
  const prompts = (html.match(/(^|[^.\w])prompt\(/g) || []).length;
  assert(prompts <= 1, "prompt calls: " + prompts);
});
check("labels/inputmode/privacy/pagination/z-index", () => {
  assert(html.includes("sm-field-label"));
  assert(html.includes('setAttribute("inputmode", "decimal")'));
  assert(html.includes("sm-privacy-on"));
  assert(html.includes("और दिखाओ ("));
  assert(html.includes("--z-nav:100"));
  assert(html.includes("max-width:720px"));
});
check("dead Profit Filter gaya, dash shortcuts, bulk legend+sticky", () => {
  assert(!html.includes("Profit Filter"));
  assert(html.includes("smDashShortcuts"));
  assert(html.includes("bhLegend"));
});
check("WhatsApp panel me static ✕ साफ़ करो button (preview se pehle bhi)", () => {
  const panel = html.slice(html.indexOf('id="waImportBox"'), html.indexOf('id="waImportPreview"'));
  assert(panel.includes('id="waImportClearBtn"'), "clear button panel DOM me nahi");
  assert(panel.includes('onclick="waImportClear()"'));
  assert(panel.includes("✕ साफ़ करो"));
  // waImportClear textarea + preview + state + msg sab saaf karta hai
  assert(/function waImportClear\(\) \{ waImportState = null;.*waImportPreview.*waImportText.*waImportMsg/.test(html));
});
check("bulk hazri sticky footer summary+save, modal overflow sticky nahi todta", () => {
  assert(html.includes('class="bh-sticky-footer" id="bhStickyFooter"'));
  assert(/\.bh-sticky-footer\{position:sticky;bottom:calc\(8px/.test(html));
  assert(html.includes(".sm-edit-ov .sm-edit-box{overflow:visible!important}"));
  // summary aur save dono footer ke andar hain
  const foot = html.slice(html.indexOf('id="bhStickyFooter"'), html.indexOf('id="waImportBox"'));
  assert(foot.includes('id="bhSummary"') && foot.includes("saveBulkHazri()"));
  assert(foot.includes("0 कारीगर चुने · कुल 0 दिन"));
});
check("logout par ek confirm (smLogout ke andar), menu me dohra nahi", () => {
  assert(html.includes('else if (act === "logout") { smLogout(); }'));
  assert(!html.includes('confirm("Logout karein? Dobara login karna padega.")'));
  assert(/async function smLogout\(\) \{[\s\S]{0,600}confirm\("Logout karein\?/.test(html));
});
check("hisaab lena/dena + zero collapse, kharch opening-closing line", () => {
  assert(html.includes("__hsShowZero"));
  assert(html.includes("बकाया अनुपात"));
  assert(html.includes("शुरुआत ' + faMoney(val)"));
  assert(html.includes("आखिरी अपडेट:"));
});
check("agreement fit centre, copy fixes", () => {
  assert(html.includes("#t-a .a4-wrapper{justify-content:center!important"));
  assert(!html.includes("v25-FIXED"));
  assert(html.includes("उदाहरण:"));
});
console.log("\n" + n + " tests passed");
