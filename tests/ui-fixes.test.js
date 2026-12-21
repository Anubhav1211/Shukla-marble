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
check("viewport zoom locked (Anubhav: zoom band), font sizes normal", () => {
  assert(html.includes("user-scalable=no"));
  assert(html.includes("maximum-scale=1"));
  assert(html.includes(".input,select.input,textarea.input{font-size:14px!important}"));
  assert(html.includes(".btn-sm{font-size:11.5px!important;padding:6px 12px!important}"));
  assert(html.includes(".bnav-item{font-size:9.5px!important}"));
  assert(!html.includes("font-size:16px!important;min-height:48px"));
  assert(!html.includes("small{font-size:max(11px"));
  // #94A3B8 calculator tab mein hai (19 Dec merge) — purani contrast assertion hatayi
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
  assert(html.includes("ख़तरा क्षेत्र — पुराना डेटा वापस लाओ"));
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
check("labels/inputmode/pagination/z-index", () => {
  assert(html.includes("sm-field-label"));
  assert(html.includes('setAttribute("inputmode", "decimal")'));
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
  assert(html.includes("flex-direction:column;max-height:calc(100dvh")); assert(html.includes(".sm-edit-head{position:sticky;top:0")); assert(html.includes(".sm-edit-body{flex:1 1 auto;min-height:0;overflow-y:auto"));
  // summary aur save dono footer ke andar hain
  const foot = html.slice(html.indexOf('id="bhStickyFooter"'), html.indexOf('id="waImportBox"'));
  assert(foot.includes('id="bhSummary"') && foot.includes("saveBulkHazri()"));
  assert(foot.includes("0 कारीगर चुने · कुल 0 दिन"));
});
check("logout par ek confirm (smLogout ke andar), menu me dohra nahi", () => {
  assert(html.includes('else if (act === "logout") { smLogout(); }'));
  assert(!html.includes('confirm("Logout karein? Dobara login karna padega.")'));
  assert(/async function smLogout\(\) \{[\s\S]{0,600}smConfirmModal\("लॉगआउट करें\?/.test(html));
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
check("regression: hisaab TDZ nahi, har popup close, pagination allowlist", () => {
  const fn = html.slice(html.indexOf("function hsRenderAll()"), html.indexOf("function hsRenderDateWise()"));
  assert(fn.indexOf("const q =") < fn.indexOf("const zeroRows"), "q pehle declare hona chahiye");
  assert(html.includes("PAGE_ALLOW"), "pagination allowlist");
  assert(html.includes("#smIntegrityOv"), "integrity overlay");
  assert(/smIntegrityBody.*padding:4px 18px/.test(html));
  assert(html.includes('id="editFieldModal" class="popup-overlay" onclick='));
  assert(html.includes("#editFieldModal{z-index:1500!important}"));
  assert(html.includes('onclick="document.getElementById(\'addLabourBoxMain\').style.display=\'none\'"'));
  assert(html.includes('onclick="document.getElementById(\'waImportBox\').style.display=\'none\'"'));
  assert(html.includes('onclick="document.getElementById(\'bmBox\').style.display=\'none\'"'));
  assert(!html.includes("toast('सेव हो रहा है…')"), "panel kholne par saving toast nahi");
  assert(html.includes("#t-a{max-width:1600px!important"));
  assert(html.includes("कुल कमाई (काम का)"));
});
check("runtime smoke: hsRenderAll mock data se chalta hai (TDZ regression)", () => {
  const vm = require("vm");
  const start = html.indexOf("function hsRenderAll()");
  const end = html.indexOf("function hsRenderDateWise()");
  const src = html.slice(start, end);
  const box = { innerHTML: "" };
  const ctx = {
    console, window: {},
    document: { getElementById: (id) => id === "hsAll" ? box : id === "hsSearch" ? { value: "" } : id === "hsFilterBtn" ? { classList: { toggle() {} } } : null },
    hsRows: () => [
      { id: "1", l: { name: "Gouri" }, c: { net: 500, days: 10, bal: 0, earn: 5000, bike: 0, with: 4500, rent: 0, bijli: 0, bijliCalc: 0 } },
      { id: "2", l: { name: "Raju" }, c: { net: 0, days: 0, bal: 0, earn: 0, bike: 0, with: 0, rent: 0, bijli: 0, bijliCalc: 0 } }
    ],
    hsFilter: "all", hsSort: "name", hsShowArch: false, hsDateWiseOpen: false,
    hsMoney: (x) => "₹" + Math.abs(Math.round(x)),
    mEsc: (x) => String(x)
  };
  vm.createContext(ctx);
  vm.runInContext(src + "; hsRenderAll();", ctx);
  assert(box.innerHTML.includes("Gouri"), "worker card render hona chahiye");
  assert(box.innerHTML.includes("कुल देना"), "sums render");
});

check("bulk modal head hamesha dikhe: box flex column, body scroll, footer sticky barkarar", () => {
  assert(html.includes(".sm-edit-ov{overflow:hidden!important}"));
  assert(/\.sm-edit-ov \.sm-edit-box\{display:flex!important;flex-direction:column;max-height:calc\(100dvh/.test(html));
  assert(html.includes(".sm-edit-head{position:sticky;top:0;z-index:6;flex:0 0 auto}"));
  assert(html.includes(".sm-edit-body{flex:1 1 auto;min-height:0;overflow-y:auto"));
  assert(/\.bh-sticky-footer\{position:sticky;bottom:calc\(8px/.test(html), "footer sticky barkarar");
  assert(html.includes('id="smEditX"'), "head me close button");
});
check("Hindi labels: month-lock/logout/kharch/settings/agreement English gaya", () => {
  for (const t of ["🚪 लॉगआउट करो","हर हिसाब का अलग जमा / खर्च खाता","अंतिम शेष","बंद महीने की हाज़री","🔓 महीना खोलो","🧾 बदलाव सूची","☁️ अभी बैकअप बनाओ","📤 फ़ाइल से पुराना डेटा वापस लाओ","एग्रीमेंट बनाओ","-- सेव की हुई साइट --","साइट सेव करो","2. A4 झलक देखो",">ईमेल</label>"]) assert(html.includes(t), t);
  for (const t of ["Logout करो","Har hisab ka alag",">Closing</div>","Band mahine ki hazri","Unlock karo","Audit log — kya badla","File से Restore","Agreement Generator","-- Saved Sites --","<span>Save Site</span>","2. View A4 Preview"]) assert(!html.includes(t), "bacha: " + t);
});
check("material delete neutral grey हटाओ (pink X nahi, demote ⋯ ke peeche jayega)", () => {
  assert(!/deleteMatItem\('\$\{id\}'\)\">X</.test(html));
  assert(!/deleteMatEntry\('\$\{id\}'\)\">X</.test(html));
  assert(html.includes('background:#F1F5F9;color:#475569;padding:6px 10px;" onclick="deleteMatItem'));
  assert(html.includes('background: #F1F5F9; color: #475569; padding: 6px 10px;" onclick="deleteMatEntry'));
});
check("koi blur/masking nahi: text hamesha saaf", () => {
  // Spatial glass (21 Dec): sirf backdrop-filter blur allowed hai (glass ke peeche),
  // text/amount par filter:blur ya masking kabhi nahi.
  assert(!/(^|[^-])filter\s*:\s*blur/i.test(html), "text blur declaration bacha hai");
  assert(!html.includes("sm-privacy-on"));
  assert(!html.includes("toggleProfitEye"));
  assert(!html.includes("profitUnlocked"));
  assert(!html.includes("👁️") && !html.includes("🙈"));
  assert(!html.includes("रकम छुपी"));
  // password placeholder ke alawa koi •••• masking nahi
  const masks = html.replace('placeholder="••••••••"', "").match(/••••/g) || [];
  assert.strictEqual(masks.length, 0, "masking bacha: " + masks.length);
  assert(html.includes('placeholder="••••••••"'));
});
check("popup screen-fit: box max-height dvh, head/close hamesha dikhe, body scroll", () => {
  // audit/month-lock integrity overlay: box screen se bada nahi, head flex-fixed, body scroll
  assert(html.includes('align-items:center;justify-content:center;padding:calc(12px + env(safe-area-inset-top,0px)) 12px calc(12px + env(safe-area-inset-bottom,0px));overflow:hidden;box-sizing:border-box'));
  assert(html.includes('max-height:calc(100dvh - 24px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px));margin:auto'));
  assert(html.includes('flex:0 0 auto;z-index:5;display:flex;justify-content:flex-end'));
  assert(html.includes('id="smIntegrityBody" style="flex:1 1 auto;min-height:0;overflow-y:auto'));
  assert((html.match(/body\.scrollTop = 0;/g) || []).length >= 2, "audit+month-lock open par scroll reset");
  assert(!html.includes('align-items:flex-start;justify-content:center;padding:18px 12px;overflow-y:auto'), "purana overlay scroll wala pattern gaya");
  // shared popups
  assert(/\.site-detail-modal,\.popup-overlay,\.sm-prompt-ov\{[^}]*overflow:hidden!important/.test(html));
  assert(/\.site-detail-box,\.popup-box,\.sm-prompt-box,#breakdownModal>div,#allSitesPayModal>div\{max-height:calc\(100dvh - 24px/.test(html));
  assert(html.includes(".site-detail-box>div:first-child{position:sticky;top:-16px;z-index:6"));
  assert(html.includes('.popup-box>button[aria-label="बंद करें"],.sm-prompt-box>button[aria-label="बंद करें"]{position:sticky!important;top:0;float:right;z-index:6}'));
  assert(html.includes(".kp-box{max-height:calc(100dvh - env(safe-area-inset-top,0px))!important"));
  assert(html.includes(".kp-hero{position:sticky;top:0;z-index:6}"));
  assert(/#hzHisabOv>div\{display:flex;flex-direction:column;max-height:calc\(100dvh - 24px/.test(html));
  // bulk hazri sticky head/footer barkarar
  assert(html.includes(".sm-edit-head{position:sticky;top:0;z-index:6;flex:0 0 auto}"));
  assert(/\.bh-sticky-footer\{position:sticky;bottom:calc\(8px/.test(html));
});
check("khata menu screen ke andar: left clamp 360/390/500px par", () => {
  // clamp function asal code se nikaal kar chalao
  const m = html.match(/window\.smMenuLeft = function \(vw, btnRight, width\) \{[\s\S]*?\n  \};/);
  assert(m, "smMenuLeft helper mila");
  const fn = new Function("window", m[0] + "; return window.smMenuLeft;")({});
  for (const vw of [360, 390, 500]) {
    const w = Math.min(280, vw - 24);
    // button beech me (screenshot: khata button ~180px right edge), kinare par, aur bilkul left
    for (const btnRight of [90, 180, vw - 12, vw]) {
      const left = fn(vw, btnRight, 280);
      assert(left >= 12, `vw=${vw} btnRight=${btnRight} left=${left} < 12 (left se kata)`);
      assert(left + w <= vw - 12, `vw=${vw} btnRight=${btnRight} right=${left + w} > ${vw - 12} (right se kata)`);
    }
  }
  // purana right-align wala bug gaya, naya clamp istemal hota hai
  assert(!html.includes('m.style.right = Math.max(12, window.innerWidth - r.right)'));
  assert(html.includes("window.smPositionMenu(m, btn)"));
  assert(html.includes("width:min(280px,calc(100vw - 24px));box-sizing:border-box"));
  assert(/\.sm-user-menu\{[^}]*z-index:1600/.test(html), "menu nav/content ke upar");
  assert(/\.sm-user-menu\{[^}]*max-height:calc\(100dvh/.test(html), "menu height screen-fit");
});
check("native confirm gaya: archive/logout/delete in-page popup se", () => {
  assert(!/(?<![\w.])confirm\(/.test(html), "native confirm() bacha hai");
  assert(html.includes("window.smConfirmModal = function"), "smConfirmModal helper");
  assert(/async function toggleArchive\(id, arch\) \{[\s\S]*?await window\.smConfirmModal\("Archive/.test(html), "worker archive in-page confirm");
  assert(html.includes('await window.smConfirmModal("लॉगआउट करें?'), "logout in-page confirm");
  assert((html.match(/await window\.smConfirmModal\(/g) || []).length >= 40, "saare confirm sites badle");
  assert(html.includes('id="smConfirmOk"') && html.includes('id="smConfirmCancel"') && html.includes('id="smConfirmX"'), "OK/cancel/close button");
  assert(html.includes('ov.className = "sm-prompt-ov"'), "screen-fit popup pattern reuse");
});

console.log("\n" + n + " tests passed");
