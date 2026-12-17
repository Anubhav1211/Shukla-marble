// Tests for PDF performance helpers embedded in index.html.
// Run: node tests/pdf-performance.test.js
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const start = html.indexOf("/* PDF_PERF_START */");
const end = html.indexOf("/* PDF_PERF_END */");
assert(start >= 0 && end > start, "PDF_PERF markers not found");
const code = html.slice(start, end);
const H = new Function(code + `
return { PDF_MAX_BYTES, PDF_WARN_BYTES, pdfValidateSize, pdfFmtSize, pdfResizeDims,
  pdfDataUrlBytes, pdfHash, pdfLegacyItems, pdfLegacyStats, pdfStripSite,
  pdfStripSites, pdfStripBackupData, pdfMigrateLegacy };`)();

let passed = 0;
function check(name, fn) {
  const r = fn();
  if (r && r.then) return r.then(() => { passed++; console.log("ok - " + name); });
  passed++; console.log("ok - " + name);
  return Promise.resolve();
}

// In-memory Firebase-like root: child(path).set/once + update(multi-path)
function mockRoot(tree, failOn) {
  tree = tree || {};
  function get(p) { return p.split("/").reduce((o, k) => (o == null ? o : o[k]), tree); }
  function set(p, v) {
    if (failOn && failOn(p, v)) throw new Error("mock write fail: " + p);
    const parts = p.split("/");
    let o = tree;
    for (let i = 0; i < parts.length - 1; i++) { if (!o[parts[i]] || typeof o[parts[i]] !== "object") o[parts[i]] = {}; o = o[parts[i]]; }
    if (v === null) delete o[parts[parts.length - 1]];
    else o[parts[parts.length - 1]] = JSON.parse(JSON.stringify(v));
  }
  return {
    tree,
    child(p) {
      return {
        set: async (v) => set(p, v),
        once: async () => ({ val: () => { const v = get(p); return v === undefined ? null : JSON.parse(JSON.stringify(v)); } }),
      };
    },
    update: async (upd) => { Object.keys(upd).forEach((p) => set(p, upd[p])); },
  };
}
const fakePdf = (kb) => "data:application/pdf;base64," + "A".repeat(Math.floor(kb * 1024 * 4 / 3));

(async () => {
  await check("size validation: ok / warn >2MB / reject >5MB", () => {
    assert.strictEqual(H.pdfValidateSize(500 * 1024).ok, true);
    assert.strictEqual(H.pdfValidateSize(500 * 1024).warn, false);
    const w = H.pdfValidateSize(3 * 1024 * 1024);
    assert.strictEqual(w.ok, true); assert.strictEqual(w.warn, true);
    const r = H.pdfValidateSize(6 * 1024 * 1024);
    assert.strictEqual(r.ok, false); assert(/5 MB/.test(r.msg));
    assert.strictEqual(H.pdfValidateSize(0).ok, false);
  });

  await check("photo resize: dono dimension max 1600, chhoti photo same", () => {
    assert.deepStrictEqual(H.pdfResizeDims(4000, 3000), { w: 1600, h: 1200 });
    assert.deepStrictEqual(H.pdfResizeDims(3000, 4000), { w: 1200, h: 1600 }); // portrait height bhi cap
    assert.deepStrictEqual(H.pdfResizeDims(800, 600), { w: 800, h: 600 });
    assert.deepStrictEqual(H.pdfResizeDims(1600, 1600), { w: 1600, h: 1600 });
  });

  await check("legacy items: lastBill + billPdfs, deterministic id", () => {
    const site = {
      finalEstimatePdf: fakePdf(100), finalEstimatePdfName: "Last.pdf", finalEstimateDate: "2026-12-01",
      billPdfs: [{ name: "NoId.pdf", date: "2026-11-01", pdf: fakePdf(50) }, { id: "bp_1", name: "B.pdf", date: "2026-11-02", pdf: fakePdf(60) }],
    };
    const items = H.pdfLegacyItems(site);
    assert.strictEqual(items.length, 3);
    assert.strictEqual(items[0].id, "lastbill");
    assert.strictEqual(items[2].id, "bp_1");
    const again = H.pdfLegacyItems(site);
    assert.strictEqual(items[1].id, again[1].id); // deterministic
    const stats = H.pdfLegacyStats({ s1: site, s2: { house: "x" } });
    assert.strictEqual(stats.count, 3); assert.strictEqual(stats.siteCount, 1);
    assert(stats.bytes > 200 * 1024);
  });

  await check("strip: cache/backup me binary nahi, metadata rehta hai", () => {
    const sites = { s1: { house: "78/8", finalEstimatePdf: fakePdf(100), finalEstimatePdfName: "L.pdf",
      billPdfs: [{ id: "bp_1", name: "B.pdf", date: "2026-11-02", pdf: fakePdf(60) }] } };
    const stripped = H.pdfStripSites(sites);
    assert(!JSON.stringify(stripped).includes("base64"));
    assert.strictEqual(stripped.s1.finalEstimatePdfName, "L.pdf");
    assert.strictEqual(stripped.s1.billPdfs[0].name, "B.pdf");
    assert(stripped.s1.billPdfs[0].size > 0);
    const bk = H.pdfStripBackupData({ sites, siteBillPdfs: { s1: { bp_1: { dataUrl: fakePdf(60) } } },
      siteBillPdfMeta: { s1: { bp_1: { name: "B.pdf" } } }, entries: { e1: {} } });
    assert(!("siteBillPdfs" in bk));
    assert.strictEqual(bk.siteBillPdfMeta.s1.bp_1.name, "B.pdf");
    assert(!JSON.stringify(bk).includes("base64"));
  });

  await check("migration: copy+verify, legacy hata, idempotent", async () => {
    const sites = { s1: { house: "78/8", finalEstimatePdf: fakePdf(80), finalEstimatePdfName: "L.pdf", finalEstimateDate: "2026-12-01",
      billPdfs: [{ id: "bp_1", name: "B.pdf", date: "2026-11-02", pdf: fakePdf(60) }] } };
    const root = mockRoot({ sites: JSON.parse(JSON.stringify(sites)) });
    const res = await H.pdfMigrateLegacy(root, sites, {});
    assert.strictEqual(res.done, 2);
    assert(root.tree.siteBillPdfs.s1.lastbill.dataUrl);
    assert(root.tree.siteBillPdfs.s1.bp_1.dataUrl);
    assert.strictEqual(root.tree.siteBillPdfMeta.s1.bp_1.name, "B.pdf");
    assert.strictEqual(root.tree.sites.s1.finalEstimatePdf, undefined);
    assert.strictEqual(root.tree.sites.s1.finalEstimatePdfId, "lastbill");
    assert.strictEqual(root.tree.sites.s1.billPdfs, undefined);
    // Dobara chalao (ab legacy nahi) — kuch nahi badlega, duplicate nahi
    const before = JSON.stringify(root.tree.siteBillPdfs);
    const res2 = await H.pdfMigrateLegacy(root, root.tree.sites, {});
    assert.strictEqual(res2.done, 0);
    assert.strictEqual(JSON.stringify(root.tree.siteBillPdfs), before);
  });

  await check("migration failure: legacy surakshit rehta hai", async () => {
    const sites = { s1: { house: "78/8", billPdfs: [{ id: "bp_1", name: "B.pdf", date: "2026-11-02", pdf: fakePdf(60) }] } };
    const root = mockRoot({ sites: JSON.parse(JSON.stringify(sites)) },
      (p) => p.startsWith("siteBillPdfMeta/")); // meta write fail
    await assert.rejects(() => H.pdfMigrateLegacy(root, sites, {}));
    assert(root.tree.sites.s1.billPdfs[0].pdf, "legacy embedded PDF abhi bhi hai");
  });

  await check("lazy fetch: siteBillPdfs par koi startup listener nahi", () => {
    assert(!/siteBillPdfs[^"]*"\s*\)\s*\.on\(/.test(html), "PDF node par .on listener nahi hona chahiye");
    assert(!/siteBillPdfMeta[^"]*"\s*\)\s*\.on\(/.test(html), "meta node par .on listener nahi hona chahiye");
    assert(html.includes('root.child("siteBillPdfMeta/" + siteId).once("value")'), "meta lazy once-fetch");
    assert(html.includes('root.child("siteBillPdfs/" + siteId + "/" + pdfId).once("value")'), "binary lazy once-fetch");
  });

  await check("PIN guard + outbox guard + backup exclude (code checks)", () => {
    ["addSiteBillPdf", "uploadLastBillPdf", "deleteSiteBillPdf", "renameSiteBillPdf",
     "deleteLastBillPdf", "deleteFinalEstimate", "migrateAllLegacyPdfs"].forEach((fn) => {
      assert(html.includes('"' + fn + '"'), fn + " PIN list me hona chahiye");
    });
    assert(html.includes('path.indexOf("/siteBillPdfs")'), "outbox guard");
    assert(html.includes('k !== "siteBillPdfs"'), "backup top-keys exclude");
    assert(html.includes('k === "siteBillPdfs") return'), "restore skip");
    assert(html.includes("pdfStripBackupData(data)"), "snapshot strip");
    assert(html.includes("pdfStripSites(v)"), "cache strip");
  });

  await check("single-record ops: poora billPdfs array dobara nahi likhta", () => {
    assert(!/update\(\{ billPdfs:/.test(html), "billPdfs array update nahi hona chahiye");
    assert(html.includes('upd["siteBillPdfs/" + siteId + "/" + pdfId] = null'), "delete single record");
    assert(html.includes('upd["siteBillPdfMeta/" + siteId + "/" + pdfId + "/name"] = nm'), "rename single record");
  });

  console.log("\n" + passed + " tests passed");
})().catch((e) => { console.error(e); process.exit(1); });
