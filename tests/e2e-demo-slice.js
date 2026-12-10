const { chromium } = require("playwright");
const BASE = "http://localhost:3100";
const SHOTS = process.env.SHOTS || "./tests/shots";
let failures = 0;
const step = (ok, label) => { console.log(ok ? "ok  " : "FAIL", label); if (!ok) failures++; };

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  const page = await ctx.newPage();
  const _shot = page.screenshot.bind(page); page.screenshot = async (o) => { await page.waitForTimeout(700); return _shot(o); };
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });

  const pick = async (name) => { await page.goto(BASE + "/profiles"); await page.getByRole("button", { name: new RegExp(name) }).click(); };
  const switchTo = async (name) => { await page.evaluate(() => localStorage.removeItem("homelytics.session.memberId")); await pick(name); };

  // --- hero -> sample family -> profile picker + demo label
  await page.goto(BASE + "/");
  await page.getByRole("button", { name: /explore a sample family/ }).click();
  await page.getByText("Who's using Homelytics?").waitFor();
  step(await page.getByText(/Demo mode/).first().isVisible(), "demo banner visible on picker");
  await page.screenshot({ path: `${SHOTS}/01-picker.png` });

  // --- parent home
  await page.getByRole("button", { name: /Maya/ }).click();
  await page.getByRole("heading", { name: /Maya/ }).waitFor();
  step(page.url().endsWith("/parent"), "parent lands on /parent");
  await page.screenshot({ path: `${SHOTS}/02-parent-home.png`, fullPage: true });

  // --- create a chore
  await page.goto(BASE + "/parent/chores/new");
  await page.getByLabel("Chore name").fill("Wipe the kitchen counters");
  await page.getByRole("textbox", { name: "Check 1" }).fill("Crumbs wiped into the sink");
  await page.getByRole("textbox", { name: "Check 2" }).fill("Counter dry");
  await page.getByRole("button", { name: "Create chore" }).click();
  await page.getByRole("heading", { name: "Wipe the kitchen counters" }).waitFor();
  step(true, "chore created and detail shown");
  await page.screenshot({ path: `${SHOTS}/03-chore-detail.png`, fullPage: true });

  // --- planner auto-plan
  await page.goto(BASE + "/parent/planner");
  await page.getByRole("button", { name: /Auto-plan/ }).click();
  await page.getByText(/Planned \d+ chore|Nothing new to plan/).first().waitFor();
  step(true, "auto-plan ran with toast");
  await page.screenshot({ path: `${SHOTS}/04-planner.png`, fullPage: true });

  // --- review: withhold w/o reason blocked, then award
  await page.goto(BASE + "/parent/review");
  await page.getByText("Feed the fish").first().click();
  await page.getByRole("button", { name: "Withhold points" }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Withhold points" }).click();
  step(await page.getByText(/Please explain why points are being withheld/).first().isVisible(), "withhold without reason is blocked in UI");
  await page.screenshot({ path: `${SHOTS}/05-withhold-blocked.png` });
  await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  await page.getByRole("button", { name: /Award points/ }).first().click();
  await page.getByRole("dialog").getByRole("button", { name: "Award points" }).click();
  await page.getByText(/points awarded to Noor/).first().waitFor();
  step(true, "award confirmed");
  step((await page.getByRole("button", { name: /Award points/ }).count()) === 0, "award button gone after decision (no double award)");

  // --- child (Ari): submit a chore with a withhold + appeal path set up by parent later
  await switchTo("Ari");
  await page.getByRole("heading", { name: /Hi, Ari/ }).waitFor();
  await page.screenshot({ path: `${SHOTS}/06-child-home.png`, fullPage: true });
  await page.getByText("Load the dishwasher").first().click();
  await page.getByText("Scrape plates into the bin").click();
  await page.getByText("Dishwasher door closed").click();
  await page.getByRole("button", { name: /submit/ }).click();
  await page.getByText(/Submitted! A parent will take a look/).first().waitFor();
  step(true, "child submitted completion");
  await page.screenshot({ path: `${SHOTS}/07-child-chore-submitted.png`, fullPage: true });

  // --- parent withholds with reason
  await switchTo("Maya");
  await page.goto(BASE + "/parent/review");
  await page.getByText("Load the dishwasher").first().click();
  await page.getByRole("button", { name: "Withhold points" }).first().click();
  await page.getByLabel(/Reason \(required\)/).fill("Cups weren't on the top rack, so check 3 isn't met yet.");
  await page.getByRole("dialog").getByRole("button", { name: "Withhold points" }).click();
  await page.getByText(/Points withheld, and the reason is recorded/).first().waitFor();
  step(true, "withhold with reason recorded");

  // --- child sees reason + appeals
  await switchTo("Ari");
  await page.goto(BASE + "/child/points");
  await page.getByText(/Cups weren't on the top rack/).first().waitFor({ timeout: 10000 }); step(true, "child sees withheld reason in history");
  await page.getByRole("radio", { name: "Withheld & removed" }).click();
  step((await page.getByText(/Cups weren't on the top rack/).count()) >= 1, "withheld filter shows event");
  await page.screenshot({ path: `${SHOTS}/08-child-points.png`, fullPage: true });
  await page.goto(BASE + "/child");
  await page.getByText("Load the dishwasher").first().click();
  await page.getByLabel("Tell your parent why").fill("I did put the cups on top rack");
  await page.getByRole("button", { name: "Ask for a second look" }).click();
  await page.getByText(/Sent. A parent will reply/).first().waitFor();
  step(true, "child appeal submitted");

  // --- parent resolves appeal -> awards once
  await switchTo("Maya");
  await page.goto(BASE + "/parent/review");
  await page.getByText(/Second-look requests/).waitFor();
  await page.locator("a", { hasText: "Load the dishwasher" }).first().click();
  await page.getByRole("button", { name: "Respond" }).click();
  await page.getByRole("radio", { name: "Award points" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Send reply" }).click();
  await page.getByText(/Reply sent and recorded/).first().waitFor();
  step(true, "appeal approved");

  // --- Noor requests a reward; Maya accepts with target 250; Noor sees progress
  await switchTo("Noor");
  await page.goto(BASE + "/child/rewards");
  await page.getByLabel("What would you like?").fill("Trampoline day");
  await page.getByRole("button", { name: "Send suggestion" }).click();
  await page.getByText(/Suggestion sent/).first().waitFor();
  await switchTo("Maya");
  await page.goto(BASE + "/parent/rewards");
  await page.locator("li", { hasText: "Trampoline day" }).getByRole("button", { name: /Accept/ }).click();
  await page.getByLabel("Points target").fill("250");
  await page.getByRole("dialog").getByRole("button", { name: "Accept goal" }).click();
  await page.getByText(/Goal accepted/).first().waitFor();
  await page.screenshot({ path: `${SHOTS}/09-parent-rewards.png`, fullPage: true });
  await switchTo("Noor");
  await page.goto(BASE + "/child/rewards");
  step(await page.getByText("Trampoline day").first().isVisible() && await page.getByText(/to go/).first().isVisible(), "child sees accepted goal with target + progress");
  step(await page.getByRole("progressbar", { name: /Trampoline day/ }).first().getAttribute("aria-valuemax") === "250", "progress bar max is the parent-set 250");
  await page.screenshot({ path: `${SHOTS}/10-child-rewards.png`, fullPage: true });

  // --- redemption flow
  await page.getByRole("button", { name: "Redeem" }).first().click();
  await page.getByText(/Asked! A parent will confirm/).first().waitFor();
  await switchTo("Maya");
  await page.goto(BASE + "/parent/rewards");
  await page.getByRole("radio", { name: "Redemptions" }).click();
  await page.getByRole("button", { name: /Approve & spend/ }).first().click();
  await page.getByText(/points spent once/).first().waitFor();
  step(true, "redemption approved, points spent once");

  // --- history reflects everything; timeline-ish ledger
  await page.goto(BASE + "/parent/points");
  step(await page.getByText(/points spent by Noor/).first().isVisible(), "ledger shows redemption spend");
  await page.getByRole("radio", { name: "Withheld & deducted" }).click();
  step(await page.getByText(/Points withheld for Ari/).first().isVisible(), "withheld/deducted filter works");
  await page.screenshot({ path: `${SHOTS}/11-parent-points.png`, fullPage: true });

  // --- role guard: child cannot open parent pages
  await switchTo("Kai");
  await page.goto(BASE + "/parent/review");
  await page.waitForURL(/\/child$/);
  step(true, "child redirected away from parent area (demo guard)");

  // --- mobile layouts
  const m = await browser.newContext({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2 });
  const mp = await m.newPage();
  const _mshot = mp.screenshot.bind(mp); mp.screenshot = async (o) => { await mp.waitForTimeout(700); return _mshot(o); };
  await mp.goto(BASE + "/");
  await mp.getByRole("button", { name: /explore a sample family/ }).click();
  await mp.getByRole("button", { name: /Maya/ }).click();
  await mp.getByRole("heading", { name: /Maya/ }).waitFor();
  await mp.screenshot({ path: `${SHOTS}/m1-parent-home.png`, fullPage: true });
  await mp.goto(BASE + "/parent/planner");
  await mp.getByRole("button", { name: /Auto-plan/ }).waitFor();
  await mp.screenshot({ path: `${SHOTS}/m2-planner.png`, fullPage: true });
  const overflow = await mp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  step(!overflow, "no horizontal overflow on mobile planner");
  await mp.evaluate(() => localStorage.removeItem("homelytics.session.memberId"));
  await mp.goto(BASE + "/profiles");
  await mp.getByRole("button", { name: /Noor/ }).click();
  await mp.getByRole("heading", { name: /Hi, Noor/ }).waitFor();
  await mp.screenshot({ path: `${SHOTS}/m3-child-home.png`, fullPage: true });
  step(!(await mp.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)), "no horizontal overflow on mobile child home");

  const real = errors.filter((e) => !/favicon|Download the React DevTools/.test(e));
  step(real.length === 0, `no console/page errors (${real.length})`);
  real.slice(0, 5).forEach((e) => console.log("   ", e));
  await browser.close();
  console.log(failures ? `\n${failures} FAILED` : "\nE2E PASSED");
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error("CRASH", e); process.exit(1); });
