/* Behaviour checks against the running preview server: node source/check.cjs <folder for shots>
   Needs PLAYWRIGHT and AXE (path of axe.min.js) in the environment. */
const { chromium } = require(process.env.PLAYWRIGHT || "playwright-core");
const URL_ = process.env.PAGE || "http://127.0.0.1:8772/", out = process.argv[2];
const go = (page, y) => page.evaluate((s) => scrollTo({ top: isNaN(s) ? document.querySelector(s).getBoundingClientRect().top + scrollY : innerHeight * s, behavior: "instant" }), y);
async function open(browser, options) {
  const page = await (await browser.newContext(options)).newPage();
  page.problems = [];
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && page.problems.push(m.text()));
  page.on("pageerror", (e) => page.problems.push(String(e)));
  await page.goto(URL_);
  await page.waitForTimeout(1200);
  return page;
}
const axe = async (page, name) => {
  await page.addScriptTag({ path: process.env.AXE });
  const found = await page.evaluate(() => axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa", "best-practice"] }).then((r) => r.violations.map((v) => `${v.id} (${v.nodes.length}) ${v.nodes[0].target}`)));
  console.log("axe", name, found);
};
(async () => {
  const browser = await chromium.launch({ channel: "msedge", args: ["--use-angle=d3d11"] });
  const widths = async () => {
    const page = await open(browser, { viewport: { width: 1920, height: 1000 } });
    const wide = [];
    for (const width of [320, 375, 600, 768, 1024, 1280, 1920]) {
      await page.setViewportSize({ width, height: 850 });
      await page.waitForTimeout(150);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      if (over > 0) wide.push([width, over]);
    }
    console.log("overflow", wide, page.problems);
  };
  const desktop = async () => {
    const page = await open(browser, { viewport: { width: 1440, height: 900 } });
    await go(page, "#programme"); await page.waitForTimeout(900);
    await page.screenshot({ path: `${out}/programme.jpg`, type: "jpeg" });
    await page.click('[data-stage="fruit"]');
    console.log("filter fruit", await page.locator(".event:visible").count(), await page.textContent("[data-programme-status]"));
    await page.click('button[data-stage="all"]');
    const [file] = await Promise.all([page.waitForEvent("download"), page.click("#stage-event button")]);
    console.log("calendar", file.suggestedFilename());
    await page.click(".strip-sun button"); await page.waitForTimeout(900);
    await page.locator("#library").screenshot({ path: `${out}/library.jpg`, type: "jpeg" });
    await page.click(".grant summary");
    await axe(page, "desktop content");
    await go(page, 0); await page.waitForTimeout(900);
    await page.click('.seed-nav a[href="#bean"]'); await page.waitForTimeout(2500);
    await page.screenshot({ path: `${out}/jump-bean.jpg`, type: "jpeg" });
    await axe(page, "desktop journey");
    const speed = await page.evaluate(() => new Promise((done) => { const t = []; let y = scrollY; const step = (n) => { t.push(n); scrollTo({ top: (y += 18), behavior: "instant" }); t.length < 150 ? requestAnimationFrame(step) : done(t); }; requestAnimationFrame(step); }));
    const gaps = speed.slice(1).map((n, i) => n - speed[i]).sort((a, b) => a - b);
    console.log("frame ms median", gaps[75].toFixed(1), "p95", gaps[141].toFixed(1), page.problems);
  };
  const phone = async () => {
    const page = await open(browser, { viewport: { width: 375, height: 812 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
    await page.click(".menu-button"); await page.screenshot({ path: `${out}/menu.jpg`, type: "jpeg" });
    await axe(page, "phone menu");
    await page.click('.main-menu a[href="#programme"]'); await page.waitForTimeout(2200);
    await page.screenshot({ path: `${out}/phone-programme.jpg`, type: "jpeg" });
    await go(page, 13.2); await page.waitForTimeout(1500);
    await page.screenshot({ path: `${out}/phone-field.jpg`, type: "jpeg" });
    const small = await page.evaluate(() => [...document.querySelectorAll("a, button, summary")].filter((e) => e.offsetParent && e.getBoundingClientRect().height < 40).map((e) => `${e.textContent.trim()} ${Math.round(e.getBoundingClientRect().height)}`));
    console.log("small targets", small, page.problems);
  };
  const still = async () => {
    const page = await open(browser, { viewport: { width: 1280, height: 800 }, reducedMotion: "reduce" });
    for (let i = 0; i < 9; i++) { await go(page, i); await page.waitForTimeout(150); }
    await go(page, 0); await page.waitForTimeout(400);
    await page.screenshot({ path: `${out}/still.jpg`, type: "jpeg", fullPage: true });
    await axe(page, "still pictures");
    console.log("still", page.problems);
  };
  const sizes = async () => {
    for (const [width, height] of [[768, 1024], [1366, 640], [812, 375], [1024, 1366]]) {
      const page = await open(browser, { viewport: { width, height } });
      for (const stop of [0, 2, 4.3, 11.8]) { await go(page, stop); await page.waitForTimeout(1000); await page.screenshot({ path: `${out}/s${width}-${stop}.jpg`, type: "jpeg" }); }
    }
  };
  await Promise.all([widths(), desktop()]);
  await Promise.all([phone(), still(), sizes()]);
  await browser.close();
})();
