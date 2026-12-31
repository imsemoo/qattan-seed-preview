/* Header, language link, programme filter, calendar files, the field of days, seed strips, clock. */

const { lang } = document.documentElement;
const WORDS = {
  ar: {
    example: "مثال توضيحي",
    results: (n) => `عدد النتائج ${n}`,
    centre: "مركز القطان الثقافي رام الله",
    closed: "أغلق التقديم",
    lastDay: "اليوم آخر موعد",
    daysLeft: { one: "بقي يوم واحد", two: "بقي يومان", few: "بقي # أيام", many: "بقي # يوما", other: "بقي # يوم" },
  },
  en: {
    example: "Example",
    results: (n) => (n === 1 ? "1 result" : `${n} results`),
    centre: "Qattan Cultural Centre\\, Ramallah",
    closed: "Applications closed",
    lastDay: "Closes today",
    daysLeft: { one: "1 day left", other: "# days left" },
  },
}[lang];

const masthead = document.querySelector(".masthead");
const menuButton = document.querySelector(".menu-button");
const menu = document.querySelector(".main-menu");

function setMenu(open) {
  menu.classList.toggle("open", open);
  masthead.classList.toggle("menu-open", open);
  menuButton.setAttribute("aria-expanded", open);
}
menuButton.addEventListener("click", () => setMenu(menuButton.getAttribute("aria-expanded") !== "true"));
menu.addEventListener("click", (event) => { if (event.target.closest("a")) setMenu(false); });
addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !menu.classList.contains("open")) return;
  setMenu(false);
  menuButton.focus();
});

const journey = document.querySelector(".journey");
const visit = document.querySelector(".visit");
let lastScroll = scrollY;
function placeMasthead() {
  const line = masthead.offsetHeight / 2;
  // The archive turns to paper on its last screen, before the journey ends.
  const journeyEnd = journey.getBoundingClientRect().bottom - (document.documentElement.classList.contains("live") ? innerHeight * 1.3 : 0);
  masthead.classList.toggle("on-paper", journeyEnd < line && visit.getBoundingClientRect().top > line);
  if (Math.abs(scrollY - lastScroll) > 8) {
    masthead.classList.toggle("away", scrollY > lastScroll && scrollY > innerHeight * .5 && !menu.classList.contains("open"));
    lastScroll = scrollY;
  }
}
addEventListener("scroll", placeMasthead, { passive: true });
placeMasthead();

// A link to one event has to show it first, in case the programme is filtered.
document.addEventListener("click", (click) => {
  const target = click.target.closest('a[href^="#"]')?.hash.slice(1);
  if (target && document.getElementById(target)?.matches(".event[hidden]")) document.querySelector('.stages [data-stage="all"]').click();
}, true);

// Changing language opens the same section, not the top of the page.
const languageLink = document.querySelector(".language");
languageLink.addEventListener("click", () => {
  const passed = [...document.querySelectorAll("main section[id]")].filter((section) => section.getBoundingClientRect().top < innerHeight / 2);
  languageLink.hash = passed.at(-1)?.id ?? "";
});

const events = [...document.querySelectorAll(".event")];
const stageButtons = [...document.querySelectorAll(".stages button")];
const programmeStatus = document.querySelector("[data-programme-status]");
for (const button of stageButtons) {
  button.addEventListener("click", () => {
    const { stage } = button.dataset;
    stageButtons.forEach((other) => other.setAttribute("aria-pressed", other === button));
    events.forEach((event) => { event.hidden = stage !== "all" && event.dataset.stage !== stage; });
    programmeStatus.textContent = WORDS.results(events.filter((event) => !event.hidden).length);
  });
}

// "20270415T190000" in Ramallah as the UTC stamp calendars expect, whatever the clocks do that day.
function utcStamp(local) {
  const [year, month, day, hour, minute] = [local.slice(0, 4), local.slice(4, 6), local.slice(6, 8), local.slice(9, 11), local.slice(11, 13)].map(Number);
  const wanted = Date.UTC(year, month - 1, day, hour, minute);
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Hebron", hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(wanted).map(({ type, value }) => [type, Number(value)]));
  const offset = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute) - wanted;
  return calendarStamp(new Date(wanted - offset));
}
const calendarStamp = (date) => date.toISOString().replace(/[-:]|\.\d+/g, "");

const calendarButtons = document.querySelectorAll("[data-start]");
let saveFile = (filename, data) => {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([data], { type: "text/calendar" }));
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 40_000);
};
// Published on claude.ai, a page may only save files through its host. Without that, no button.
if (window.claude?.use) {
  calendarButtons.forEach((button) => { button.hidden = true; });
  window.claude.use("downloads").then((downloads) => {
    if (!downloads) return;
    saveFile = (filename, data) => downloads.save({ filename, data }).catch(() => {}); // the visitor may decline
    calendarButtons.forEach((button) => { button.hidden = false; });
  });
}
for (const button of calendarButtons) {
  button.addEventListener("click", () => {
    const { start, end } = button.dataset;
    saveFile(`${start.slice(0, 8)}.ics`, [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Qattan seed demo//EN", "BEGIN:VEVENT",
      `UID:${start}@qattan-seed.demo`,
      `DTSTAMP:${calendarStamp(new Date())}`,
      `DTSTART:${utcStamp(start)}`, `DTEND:${utcStamp(end)}`,
      `SUMMARY:${WORDS.example} - ${button.closest(".event").querySelector("h3").textContent}`, `LOCATION:${WORDS.centre}`, "END:VEVENT", "END:VCALENDAR", "",
    ].join("\r\n"));
  });
}

const DAY = 86_400_000;
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Hebron" }).format(); // YYYY-MM-DD in Ramallah
const plural = new Intl.PluralRules(lang);
const daysLeft = (n) => (n < 0 ? WORDS.closed : n === 0 ? WORDS.lastDay : WORDS.daysLeft[plural.select(n)].replace("#", n));
const field = document.querySelector(".field");
const grants = [...document.querySelectorAll(".grant")].map((element) => ({
  element,
  left: Math.round((new Date(element.dataset.until) - new Date(today)) / DAY),
}));
for (const { element, left } of grants) {
  // The number itself is set large: "120 days left" keeps its words, in the order the language wants them.
  element.querySelector(".grant-left").innerHTML = daysLeft(left).replace(/\d+/, "<b>$&</b> ");
}

// One almond a day from today to the last deadline, a week to a column (to a row on phones).
const dayName = (options) => new Intl.DateTimeFormat(lang === "ar" ? "ar-LB-u-nu-latn" : "en-GB", { timeZone: "UTC", ...options });
const [monthName, deadlineName] = [dayName({ month: "long" }), dayName({ day: "numeric", month: "long" })];
function place(node, week, weekday, row) {
  node.style.cssText += `--week:${week + 1};--weekday:${weekday + 1};grid-area:${row}/${week + 1}`;
  field.append(node);
}
for (let day = 1; day <= Math.max(...grants.map(({ left }) => left)); day++) {
  const date = new Date(+new Date(today) + day * DAY), week = Math.floor((day - 1) / 7), weekday = (day - 1) % 7;
  const almond = document.createElement("i");
  almond.style.cssText = `--turn:${(day * 137.5) % 360}deg;--late:${week * 45 + weekday * 25}ms`;
  almond.dataset.day = day;
  place(almond, week, weekday, weekday + 2);
  const isDeadline = grants.some(({ left }) => left === day);
  almond.classList.toggle("deadline", isDeadline);
  if (!isDeadline && date.getUTCDate() !== 1) continue;
  const label = document.createElement("span");
  label.textContent = (isDeadline ? deadlineName : monthName).format(date);
  label.classList.toggle("deadline-label", isDeadline);
  // On phones both kinds of label share one column, and the deadline matters more.
  label.classList.toggle("crowded", !isDeadline && grants.some(({ left }) => Math.floor((left - 1) / 7) === week));
  place(label, week, weekday, isDeadline ? 9 : 1);
}
new IntersectionObserver(([entry], watcher) => {
  if (!entry.isIntersecting) return;
  field.classList.add("sown");
  watcher.disconnect();
}, { threshold: .15 }).observe(field);

// Pointing at a grant, or opening it, leaves only the days it still has.
function showDaysOf(grant) {
  for (const almond of field.querySelectorAll("i")) almond.classList.toggle("later", Boolean(grant) && Number(almond.dataset.day) > grant.left);
}
for (const grant of grants) {
  const { element } = grant;
  element.addEventListener("pointerenter", () => showDaysOf(grant));
  element.addEventListener("pointerleave", () => showDaysOf(grants.find((other) => other.element.open)));
  element.addEventListener("toggle", () => {
    if (element.open) grants.forEach((other) => { if (other !== grant) other.element.open = false; });
    showDaysOf(grants.find((other) => other.element.open));
  });
}

const stripButtons = [...document.querySelectorAll(".strip button")];
for (const button of stripButtons) {
  button.addEventListener("click", () => {
    const open = button.getAttribute("aria-expanded") !== "true";
    stripButtons.forEach((other) => other.setAttribute("aria-expanded", other === button && open));
  });
}

// Seeds roll a little as their date passes through the window.
if (!matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const passing = new Set();
  const watcher = new IntersectionObserver((entries) => entries.forEach(({ target, isIntersecting }) => passing[isIntersecting ? "add" : "delete"](target)));
  events.forEach((event) => watcher.observe(event));
  addEventListener("scroll", () => {
    for (const event of passing) {
      const { top, height } = event.getBoundingClientRect();
      event.style.setProperty("--lean", (1 - 2 * (top + height) / (innerHeight + height)).toFixed(3));
    }
  }, { passive: true });
}

const clock = document.querySelector("[data-clock]");
const ramallahTime = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Hebron" });
const tick = () => { clock.textContent = ramallahTime.format(new Date()); };
tick();
setInterval(tick, 15_000);
