/* Review shots with the installed Edge, against the running preview server.
   node source/shots.cjs <out> <width> <height> <stops...>
   A stop is a number (screens from the top) or a selector. */
const { chromium } = require(process.env.PLAYWRIGHT || "playwright-core");
(async () => {
  const [out, width, height, ...stops] = process.argv.slice(2);
  const browser = await chromium.launch({ channel: "msedge", args: ["--use-angle=d3d11", "--enable-gpu"] });
  const page = await browser.newPage({ viewport: { width: +width, height: +height }, hasTouch: +width < 700 });
  const problems = [];
  page.on("console", (m) => ["error", "warning"].includes(m.type()) && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(String(e)));
  await page.goto(process.env.PAGE || "http://127.0.0.1:8772/");
  await page.waitForTimeout(2500);
  for (const stop of stops) {
    await page.evaluate((s) => scrollTo({ top: isNaN(s) ? document.querySelector(s).getBoundingClientRect().top + scrollY : innerHeight * s, behavior: "instant" }), stop);
    await page.waitForTimeout(1300);
    await page.screenshot({ path: `${out}-${stop.replace(/[^\w.]/g, "")}.jpg`, quality: 84, type: "jpeg" });
  }
  console.log(out, "live:", await page.evaluate(() => document.documentElement.className), "overflow:", await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), problems);
  await browser.close();
})();
