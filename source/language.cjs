/* The two pages must match in structure, and the language link must keep your place.
   node source/language.cjs <folder for shots> */
const { chromium } = require(process.env.PLAYWRIGHT || "playwright-core");
const HOME = "http://127.0.0.1:8772/";
(async () => {
  const browser = await chromium.launch({ channel: "msedge", args: ["--use-angle=d3d11"] });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const shape = () => page.evaluate(() => [...document.querySelectorAll("body *")].map((e) => [e.tagName, e.id, e.getAttribute("href")?.replace(/index|en/g, "") ?? "", e.dataset.start ?? "", e.dataset.until ?? ""].join("|")).filter((line) => !line.startsWith("BR")).join("\n"));
  await page.goto(HOME); const arabic = await shape();
  await page.goto(HOME + "en.html"); const english = await shape();
  console.log("same structure:", arabic === english);
  for (const [from, id] of [["en.html", "grants"], ["index.html", "bean"]]) {
    await page.goto(HOME + from); await page.waitForTimeout(600);
    await page.evaluate((s) => scrollTo({ top: document.getElementById(s).getBoundingClientRect().top + scrollY + 20, behavior: "instant" }), id);
    await page.evaluate(() => document.querySelector(".language").click()); await page.waitForTimeout(1500);
    console.log(from, id, "->", page.url(), Math.round(await page.evaluate((s) => document.getElementById(s).getBoundingClientRect().top, id)));
  }
  for (const [width, height] of [[360, 640], [768, 1024], [812, 375], [1024, 700]]) for (const file of ["index.html", "en.html"]) {
    await page.setViewportSize({ width, height }); await page.goto(HOME + file); await page.waitForTimeout(1000);
    await page.screenshot({ path: `${process.argv[2]}/hero-${file[0]}-${width}.jpg`, type: "jpeg" });
  }
  await browser.close();
})();
