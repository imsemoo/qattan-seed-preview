/* The lower sections in use: strips, the field of days, the last almond, the keyboard.
   node source/sections.cjs <out> */
const { chromium } = require(process.env.PLAYWRIGHT || "playwright-core");
const out = process.argv[2];
(async () => {
  const browser = await chromium.launch({ channel: "msedge", args: ["--use-angle=d3d11"] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on("pageerror", (error) => console.log("error", error.message));
  await page.goto("http://127.0.0.1:8772/en.html"); await page.waitForTimeout(800);
  await page.locator(".strips").scrollIntoViewIfNeeded();
  await page.locator(".strip button").nth(2).focus(); await page.keyboard.press("Enter"); await page.waitForTimeout(1200);
  console.log("open strips", await page.locator('.strip [aria-expanded="true"]').count(), "results shown", await page.locator(".strip-result:visible").count());
  await page.screenshot({ path: `${out}/strip-bean.jpg`, type: "jpeg" });
  await page.locator(".strip").nth(3).click(); await page.waitForTimeout(1200);
  await page.screenshot({ path: `${out}/strip-sunflower.jpg`, type: "jpeg" });
  console.log("clipped titles", await page.evaluate(() => [...document.querySelectorAll(".strip h3")].filter((title) => title.scrollWidth > title.clientWidth + 1).length));
  await page.locator(".grants").scrollIntoViewIfNeeded(); await page.locator(".grant summary").nth(0).hover(); await page.waitForTimeout(1800);
  console.log("days", await page.locator(".field i").count(), "deadlines", await page.locator(".field .deadline").count(), "days after the first grant", await page.locator(".field .later").count());
  await page.screenshot({ path: `${out}/field.jpg`, type: "jpeg" });
  await page.locator(".visit").scrollIntoViewIfNeeded(); await page.waitForTimeout(1500);
  const shade = () => page.evaluate(() => { const pen = document.querySelector(".visit-film").getContext("2d"); return pen.getImageData(1000, 480, 1, 1).data.join(); });
  await page.mouse.move(150, 400); await page.waitForTimeout(1800); const shut = await shade();
  await page.mouse.move(1300, 420); await page.waitForTimeout(1800); const open = await shade();
  console.log("almond follows the hand", shut !== open, shut, open);
  const still = await (await browser.newContext({ reducedMotion: "reduce", viewport: { width: 390, height: 844 } })).newPage();
  await still.goto("http://127.0.0.1:8772/"); await still.waitForTimeout(600);
  console.log("reduced motion: film hidden", await still.evaluate(() => !document.querySelector(".visit-film.ready")));
  await browser.close();
})();
