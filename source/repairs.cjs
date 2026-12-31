/* Edge cases found in review: links into a filtered programme, a missing journey.js,
   calendar times, and the language link from the archive. node source/repairs.cjs */
const { chromium } = require(process.env.PLAYWRIGHT || "playwright-core");
const fs = require("fs");
const HOME = "http://127.0.0.1:8772/";
(async () => {
  const browser = await chromium.launch({ channel: "msedge", args: ["--use-angle=d3d11"] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  await page.goto(HOME + "en.html"); await page.waitForTimeout(800);
  await page.evaluate(() => { document.querySelector('.stages [data-stage="flower"]').click(); document.querySelector('a[href="#stage-event"]').click(); });
  await page.waitForTimeout(1500);
  console.log("link into filtered programme lands at", Math.round(await page.evaluate(() => document.querySelector("#stage-event").getBoundingClientRect().top)), "px");
  for (const at of ["#studio-event", "#stage-event"]) {
    const [file] = await Promise.all([page.waitForEvent("download"), page.click(at + " button")]);
    console.log(fs.readFileSync(await file.path(), "utf8").match(/(DTSTART|DTEND|SUMMARY|LOCATION).*/g).join(" | "));
  }
  await page.evaluate(() => scrollTo({ top: document.querySelector("#archive").getBoundingClientRect().top + scrollY + innerHeight * 1.6, behavior: "instant" }));
  await page.waitForTimeout(500);
  await page.evaluate(() => document.querySelector(".language").click()); await page.waitForTimeout(2500);
  console.log("archive in the other language:", page.url(), "words shown:", await page.evaluate(() => document.querySelector(".archive .words").style.getPropertyValue("--shown")));
  await page.route("**/journey.js*", (route) => route.abort());
  await page.goto(HOME); await page.waitForTimeout(600);
  console.log("without journey.js, live class:", await page.evaluate(() => document.documentElement.classList.contains("live")), "first still:", await page.evaluate(() => document.querySelector(".still").offsetWidth));
  await browser.close();
})();
