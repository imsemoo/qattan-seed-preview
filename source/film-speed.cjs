/* Scrolls through the almond opening and back, and reports frame times: node source/film-speed.cjs */
const { chromium } = require(process.env.PLAYWRIGHT || "playwright-core");
(async () => {
  const browser = await chromium.launch({ channel: "msedge", args: ["--use-angle=d3d11"] });
  for (const [name, options, failing] of [["desktop", { viewport: { width: 1440, height: 900 } }], ["phone size", { viewport: { width: 375, height: 812 }, deviceScaleFactor: 2 }], ["film missing", { viewport: { width: 1440, height: 900 } }, true]]) {
    const page = await (await browser.newContext(options)).newPage();
    const problems = [], film = [];
    page.on("pageerror", (e) => problems.push(String(e)));
    page.on("response", (r) => r.url().includes("/film/") && film.push(r.status()));
    if (failing) await page.route("**/film/**", (route) => route.abort());
    await page.goto("http://127.0.0.1:8772/");
    await page.waitForTimeout(2500);
    const gaps = await page.evaluate(() => new Promise((done) => {
      const times = [], count = 480;
      const step = (now) => {
        times.push(now);
        const i = times.length, there = i < count / 2 ? i / (count / 2) : 2 - i / (count / 2);
        scrollTo({ top: there * 2 * innerHeight, behavior: "instant" });
        i < count ? requestAnimationFrame(step) : done(times.slice(1).map((t, k) => t - times[k]).sort((a, b) => a - b));
      };
      requestAnimationFrame(step);
    }));
    console.log(name, "median", gaps[239].toFixed(1), "p95", gaps[455].toFixed(1), "worst", gaps.at(-1).toFixed(1), "film files", film.length, problems);
    if (failing) { await page.evaluate(() => scrollTo({ top: innerHeight * 1.2, behavior: "instant" })); await page.waitForTimeout(1200); await page.screenshot({ path: `${process.argv[2]}/nofilm.jpg`, type: "jpeg" }); }
  }
  await browser.close();
})();
