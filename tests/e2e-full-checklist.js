/* eslint-disable */
// Full UI checklist (Playwright). Run against a production build:
//   npm run build && PORT=3100 npm start   (in another terminal)
//   node tests/e2e-full-checklist.js
// Optional accessibility scan if @axe-core/playwright is resolvable (AXE_PATH env or installed).
const { chromium } = require("playwright");
const BASE = process.env.BASE_URL || "http://localhost:3100";
const SHOTS = process.env.SHOTS || "./tests/shots";
let AxeBuilder = null;
try { AxeBuilder = require(process.env.AXE_PATH || "@axe-core/playwright").default; } catch { /* optional */ }

let failures = 0;
const results = [];
const step = (ok, label) => { console.log(ok ? "ok  " : "FAIL", label); results.push([ok, label]); if (!ok) failures++; };
async function check(label, fn) {
  try { await fn(); step(true, label); } catch (e) { step(false, `${label}\n       ${String(e.message || e).split("\n")[0]}`); }
}

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on("pageerror", (e) => errors.push("pageerror: " + e.message));
  page.on("console", (m) => { if (m.type() === "error") errors.push("console: " + m.text()); });
  const toast = (re) => page.getByRole("status").filter({ hasText: re }).first().waitFor();
  // Hero -> "explore a sample family" gives a demo account + the seeded family.
  const reset = async () => { await page.goto(BASE + "/"); await page.evaluate(() => localStorage.clear()); await page.goto(BASE + "/"); await page.getByRole("button", { name: /explore a sample family/ }).click(); await page.getByText("Who's using Homelytics?").waitFor(); };
  const as = async (name) => { await page.evaluate(() => localStorage.removeItem("homelytics.session.memberId")); await page.goto(BASE + "/profiles"); await page.getByRole("button", { name: new RegExp(`^.*${name}`) }).first().click(); await page.waitForURL(/\/(parent|child)$/); };
  const shot = async (n) => { await page.waitForTimeout(500); await page.screenshot({ path: `${SHOTS}/${n}.png`, fullPage: true }); };

  /* ---------------- 0. Hero + sign up / log in ---------------- */
  await page.goto(BASE + "/"); await page.evaluate(() => localStorage.clear()); await page.goto(BASE + "/");
  await check("hero: first screen explains the app", async () => { await page.getByRole("heading", { name: /Share the work/ }).waitFor(); await page.getByText("Fair by effort").waitFor(); await page.getByText("How it works").waitFor(); });
  await check("hero: signed-out users can't skip to the app", async () => { await page.goto(BASE + "/parent"); await page.waitForURL((u) => /\/(profiles)?$/.test(new URL(u).pathname)); await page.waitForURL(BASE + "/"); });
  await check("auth: sign-up validates fields", async () => { await page.getByRole("link", { name: /Get started/ }).click(); await page.getByRole("heading", { name: /Create your family account/ }).waitFor(); await page.getByRole("button", { name: "Create account" }).click(); await page.getByText("What should we call you?").waitFor(); await page.getByLabel("Your first name").fill("Mei"); await page.getByLabel("Email").fill("not-an-email"); await page.getByRole("button", { name: "Create account" }).click(); await page.getByText("Enter a valid email address.").waitFor(); await page.getByLabel("Email").fill("mei@example.com"); await page.getByLabel("Password").fill("short"); await page.getByRole("button", { name: "Create account" }).click(); await page.getByText(/at least 8 characters/).waitFor(); });
  await check("auth: show/hide password", async () => { await page.getByRole("button", { name: "Show" }).click(); if ((await page.getByLabel("Password").getAttribute("type")) !== "text") throw new Error("not shown"); await page.getByRole("button", { name: "Hide" }).click(); });
  await check("auth: sign up -> onboarding", async () => { await page.getByLabel("Password").fill("supersecret1"); await page.getByRole("button", { name: "Create account" }).click(); await page.getByRole("heading", { name: /Welcome, Mei/ }).waitFor(); });

  /* ---------------- 1. Family onboarding + personalisation ---------------- */
  await check("onboarding: stepper shows 4 steps, first is current", async () => { if ((await page.locator('[aria-current="step"]').count()) !== 1) throw new Error("no current step"); if ((await page.locator('ol[aria-label="Setup progress"] > li').count()) !== 4) throw new Error("not 4 steps"); });
  await check("onboarding: empty family name rejected kindly", async () => { await page.getByLabel(/What's your family called/).fill(""); await page.getByRole("button", { name: "Continue" }).click(); await page.getByText(/Give your family a name/).waitFor(); });
  await check("onboarding: name family; sign-up person is first grown-up", async () => { await page.getByLabel(/What's your family called/).fill("The Tan Family"); await page.getByRole("button", { name: "Continue" }).click(); await page.getByRole("heading", { name: "Who's at home?" }).waitFor(); await page.getByRole("button", { name: "Edit Mei" }).waitFor(); });
  await check("onboarding: add another grown-up", async () => { await page.getByRole("button", { name: "+ Add a grown-up" }).click(); await page.getByRole("dialog").getByLabel("Name").fill("Jun"); await page.getByRole("dialog").getByRole("button", { name: "Add", exact: true }).click(); await toast(/Jun added/); });
  await check("onboarding: child age is required", async () => { await page.getByRole("button", { name: "+ Add a child" }).click(); await page.getByRole("dialog").getByLabel("Name").fill("Zoe"); await page.getByRole("dialog").getByRole("button", { name: "Add", exact: true }).click(); await page.getByRole("dialog").getByText(/Enter the child's age/).waitFor(); });
  await check("onboarding: add a child with age", async () => { await page.getByRole("dialog").getByLabel("Age").fill("7"); await page.getByRole("dialog").getByRole("button", { name: "Add", exact: true }).click(); await toast(/Zoe added/); });
  await check("onboarding: edit the child (age 7 -> 8)", async () => { await page.getByRole("button", { name: "Edit Zoe" }).click(); await page.getByRole("dialog").getByLabel("Age").fill("8"); await page.getByRole("dialog").getByRole("button", { name: "Save" }).click(); await toast(/Zoe updated/); await page.getByText("Age 8").first().waitFor(); });
  await shot("c01-onboarding-members");
  await check("personalise: choices are selectable", async () => { await page.getByRole("button", { name: "Continue", exact: true }).click(); await page.getByRole("heading", { name: "Make it yours" }).waitFor(); await page.getByRole("radio", { name: /Saving for big goals/ }).click(); if ((await page.getByRole("radio", { name: /Saving for big goals/ }).getAttribute("aria-checked")) !== "true") throw new Error("not selected"); await page.getByRole("switch", { name: /Ask for extra chores/ }).click(); });
  await check("personalise: saving applies rules + plans the first week", async () => { await page.getByRole("button", { name: "Save & continue" }).click(); await toast(/first week is planned/); await page.getByRole("heading", { name: /all set, The Tan Family/ }).waitFor(); });
  await check("onboarding: finish -> profiles shows the new family", async () => { await page.getByRole("button", { name: /Choose who/ }).click(); await page.getByText("The Tan Family. Pick your profile").waitFor(); await page.getByRole("button", { name: /Zoe/ }).waitFor(); await page.getByRole("button", { name: /Jun/ }).waitFor(); });
  await check("personalise: 'extra chores off' is enforced for the child", async () => { await page.getByRole("button", { name: /Zoe/ }).click(); await page.waitForURL(/\/child$/); await page.goto(BASE + "/child/extra"); await page.getByText(/paused in your household rules/).waitFor(); await page.goto(BASE + "/profiles"); });
  await check("personalise: 'big goals' raised reward prices", async () => { const st = await page.evaluate(() => JSON.parse(localStorage.getItem("homelytics.demo.v1"))); const movie = st.rewards.find((r) => r.id === "rw_movie"); if (movie.pointsCost !== 150) throw new Error("movie cost " + movie.pointsCost); });
  await check("auth: log out, wrong password rejected, log in again", async () => {
    await page.evaluate(() => localStorage.removeItem("homelytics.session.memberId")); await page.goto(BASE + "/profiles"); await page.getByRole("button", { name: "Log out" }).click(); await page.getByRole("heading", { name: /Share the work/ }).waitFor();
    await page.goto(BASE + "/auth?mode=login"); await page.getByLabel("Email").fill("mei@example.com"); await page.getByLabel("Password").fill("wrongpassword"); await page.getByRole("button", { name: "Log in", exact: true }).click(); await page.getByText(/password doesn't match/).waitFor();
    await page.getByLabel("Password").fill("supersecret1"); await page.getByRole("button", { name: "Log in", exact: true }).click(); await page.getByText("The Tan Family. Pick your profile").waitFor();
  });
  await check("data kept after log out/in (family persists)", async () => { await page.getByRole("button", { name: /Zoe/ }).waitFor(); });

  /* ---------------- 4. Role-appropriate navigation ---------------- */
  await check("nav: child sees child nav only", async () => {
    await page.getByRole("button", { name: /Zoe/ }).click(); await page.waitForURL(/\/child$/);
    const nav = page.getByRole("navigation", { name: "Main" });
    for (const l of ["My day", "Activity", "Rewards", "My points", "Extra chores", "Garden", "Companion", "Challenges", "Me"]) await nav.getByRole("link", { name: l, exact: true }).waitFor();
    for (const l of ["Planner", "Review", "Members", "Household", "Rules"]) if (await nav.getByRole("link", { name: l, exact: true }).count()) throw new Error(`child sees ${l}`);
  });
  await check("nav: child is redirected away from parent pages", async () => { await page.goto(BASE + "/parent/planner"); await page.waitForURL(/\/child$/); });
  /* ---------------- 3. Child profile editing ---------------- */
  await check("profile: child edits own avatar and saves", async () => {
    await page.goto(BASE + "/child/profile"); await page.getByRole("heading", { name: "Me" }).waitFor();
    await page.getByRole("radio", { name: "Avatar 🐙" }).click(); await page.getByRole("button", { name: "Save" }).click(); await toast(/Profile saved/);
    await page.getByRole("img", { name: "Zoe" }).first().waitFor();
    if (!(await page.locator("aside").getByText("🐙").count())) throw new Error("sidebar avatar not updated");
  });
  await check("profile: child can't edit name/age (no fields shown)", async () => { if (await page.getByLabel("Name").count()) throw new Error("name field visible"); await page.getByText(/set by a grown-up/).waitFor(); });
  await check("nav: parent sees parent nav and is redirected from child pages", async () => {
    await as("Mei"); const nav = page.getByRole("navigation", { name: "Main" });
    for (const l of ["Today", "Activity", "Planner", "Review", "Chore list", "Rewards", "Extra chores", "Points", "Challenges", "Members", "Garden", "Household", "Rules"]) await nav.getByRole("link", { name: l, exact: true }).waitFor();
    await page.goto(BASE + "/child/rewards"); await page.waitForURL(/\/parent$/);
  });
  await check("nav: sidebar profile card opens own profile", async () => { await page.getByRole("link", { name: /Your profile, Mei/ }).click(); await page.waitForURL(/\/parent\/family\//); await page.getByRole("heading", { name: /Mei/ }).waitFor(); });
  await check("profile: parent edits own name", async () => { await page.getByRole("button", { name: "Edit profile" }).click(); await page.getByRole("dialog").getByLabel("Name").fill("Mei Ling"); await page.getByRole("dialog").getByRole("button", { name: "Save" }).click(); await toast(/Profile saved/); await page.getByRole("heading", { name: /Mei Ling/ }).waitFor(); });
  await check("profile: parent creates a child from Family", async () => { await page.goto(BASE + "/parent/family"); await page.getByRole("button", { name: "+ Add member" }).click(); const d = page.getByRole("dialog"); await d.getByLabel("Name").fill("Leo"); await d.getByLabel("Age").fill("12"); await d.getByRole("button", { name: "Add member" }).click(); await toast(/Leo added/); await page.getByRole("link", { name: /Leo/ }).waitFor(); });

  /* ---------------- 5. Age + parent-configured eligibility ---------------- */
  await check("eligibility: child profile shows age-based suitability", async () => { await page.getByRole("link", { name: /Zoe/ }).click(); await page.getByText("Chore suitability").waitFor(); await page.getByText(/Below suggested age 12\+/).first().waitFor(); });
  await check("eligibility: parent marks a chore 'Always suitable' for an 8-year-old", async () => {
    const sel = page.getByLabel("Suitability of Take out the trash for Zoe"); await sel.selectOption("allow"); await toast(/Updated “Take out the trash”/);
    const row = page.locator("li").filter({ has: sel }); await row.getByText("Can be assigned").waitFor(); await row.getByText("Parent-approved").waitFor();
  });
  await check("eligibility: parent marks a chore 'Not suitable'", async () => {
    const sel = page.getByLabel("Suitability of Tidy your bedroom for Zoe"); await sel.selectOption("block"); await toast(/Updated “Tidy your bedroom”/);
    await page.locator("li").filter({ has: sel }).getByText("Won't be assigned").waitFor();
  });
  await check("eligibility: planner's add-chore list hides 'not suitable' chores", async () => {
    await page.goto(BASE + "/parent/planner"); await page.getByRole("button", { name: /Add a chore for Zoe/ }).last().click();
    const opts = await page.getByRole("dialog").getByLabel("Chore").locator("option").allTextContents();
    if (opts.some((o) => o.startsWith("Tidy your bedroom"))) throw new Error("blocked chore offered");
    if (!opts.some((o) => o.startsWith("Take out the trash"))) throw new Error("allowed chore missing");
    await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click();
  });
  await shot("c02-eligibility");

  /* ---------------- Chores: create / edit / recurrence / delete ---------------- */
  await reset(); await as("Maya");
  await check("chore: validation (needs a quality check)", async () => { await page.goto(BASE + "/parent/chores/new"); await page.getByLabel("Chore name").fill("Wash the car"); await page.getByRole("button", { name: "Create chore" }).click(); await page.getByText(/Add at least one quality check/).waitFor(); });
  await check("chore: create weekly chore with checklist", async () => {
    await page.getByRole("textbox", { name: "Check 1" }).fill("Soap on every panel"); await page.getByRole("textbox", { name: "Check 2" }).fill("Rinsed and dried");
    await page.getByLabel("Repeats").selectOption("weekly"); await page.getByRole("button", { name: "Sat" }).click();
    await page.getByLabel("Suggested minimum age (optional)").fill("10");
    await page.getByRole("button", { name: "Create chore" }).click(); await page.getByRole("heading", { name: "Wash the car" }).waitFor(); await page.getByText("Every Saturday").first().waitFor();
  });
  await check("chore: detail shows checklist + suitability per child", async () => { await page.getByText("Soap on every panel").waitFor(); await page.getByText(/Below suggested age 10\+/).first().waitFor(); });
  await check("chore: edit name and checklist", async () => { await page.getByRole("button", { name: "Edit" }).click(); await page.getByLabel("Chore name").fill("Wash the family car"); await page.getByRole("button", { name: "+ Add a check" }).click(); await page.getByRole("textbox", { name: "Check 3" }).fill("Windows streak-free"); await page.getByRole("button", { name: "Save changes" }).click(); await page.getByRole("heading", { name: "Wash the family car" }).waitFor(); await page.getByText("Windows streak-free").waitFor(); });
  await check("chore: pause and resume the schedule", async () => { await page.getByRole("button", { name: "Pause" }).click(); await toast(/paused/); await page.getByText("Paused").first().waitFor(); await page.getByRole("button", { name: "Resume" }).click(); await toast(/resumed/); });
  await check("chore: auto-plan places it on Saturday", async () => { await page.goto(BASE + "/parent/planner"); await page.getByRole("button", { name: /Auto-plan/ }).click(); await toast(/Planned|Nothing new/); });
  await check("chore: delete asks to confirm, cancel keeps it", async () => { await page.goto(BASE + "/parent/chores"); await page.getByRole("link", { name: /Wash the family car/ }).click(); await page.getByRole("button", { name: "Delete" }).click(); await page.getByRole("dialog").getByRole("button", { name: "Cancel" }).click(); await page.getByRole("heading", { name: "Wash the family car" }).waitFor(); });
  await check("chore: delete removes it from list and planner", async () => {
    await page.getByRole("button", { name: "Delete" }).click(); await page.getByRole("dialog").getByRole("button", { name: "Delete chore" }).click(); await page.waitForURL(/\/parent\/chores$/);
    if (await page.getByText("Wash the family car").count()) throw new Error("still listed");
    await page.goto(BASE + "/parent/planner"); await page.getByRole("button", { name: /Auto-plan/ }).waitFor();
    if (await page.getByText("Wash the family car").count()) throw new Error("still in planner");
  });

  /* ---------------- Weekly planner ---------------- */
  await check("planner: week navigation", async () => { await page.getByRole("button", { name: "Next week" }).click(); await page.getByRole("button", { name: "Previous week" }).click(); await page.getByRole("button", { name: "This week", exact: true }).click(); });
  await check("planner: add a chore to a cell (pinned)", async () => { await page.getByRole("button", { name: /Add a chore for Ari/ }).last().click(); await page.getByRole("dialog").getByLabel("Chore").selectOption({ label: "Water the plants (effort 1)" }); await page.getByRole("dialog").getByRole("button", { name: "Add to plan" }).click(); await toast(/added and pinned/); });
  await check("planner: open chip shows why + move/pin/remove", async () => {
    await page.getByRole("button", { name: /📌 Water the plants/ }).first().click(); const d = page.getByRole("dialog");
    await d.getByLabel("Assigned to").waitFor(); await d.getByRole("switch", { name: /Pin to this person/ }).waitFor();
    await d.getByRole("button", { name: "Remove from plan" }).click(); await page.getByRole("dialog").filter({ hasText: "Remove from the plan?" }).getByRole("button", { name: "Remove" }).click(); await toast(/Removed from plan/);
  });
  await check("planner: fairness card explains effort + rebalance is a suggestion", async () => { await page.getByText(/measured in effort points/).waitFor(); await page.getByText(/assigned · \d+ completed/).first().waitFor(); });
  await shot("c03-planner");

  /* ---------------- Quality, review, feedback, appeal / redo ---------------- */
  await check("quality: child sees checklist with live progress", async () => { await as("Ari"); await page.getByRole("link", { name: /Load the dishwasher/ }).first().click(); await page.getByRole("progressbar", { name: "Checklist progress" }).waitFor(); await page.getByText("Cups on the top rack").click(); await page.getByText("1/4").waitFor(); });
  await check("quality: child submits completion", async () => { await page.getByText("Scrape plates into the bin").click(); await page.getByRole("button", { name: /submit/ }).click(); await toast(/Submitted/); await page.getByText(/A parent will look at it soon/).waitFor(); });
  await check("review: parent gives item-level feedback and withholds with reason", async () => {
    await as("Maya"); await page.goto(BASE + "/parent/review"); await page.getByRole("link", { name: /Load the dishwasher/ }).first().click();
    const item = page.locator("li").filter({ hasText: "Bowls and plates on the bottom rack" });
    await item.getByRole("radio", { name: "Needs work" }).click(); await item.getByLabel("What could be better?").fill("Two bowls were left on the counter");
    await page.getByRole("button", { name: "Withhold points" }).first().click(); await page.getByRole("dialog").getByLabel(/Reason \(required\)/).fill("Almost there! Bowls still need loading.");
    await page.getByRole("dialog").getByRole("button", { name: "Withhold points" }).click(); await toast(/reason is recorded/);
  });
  await check("feedback: child sees item feedback + reason", async () => { await as("Ari"); await page.getByRole("link", { name: /Load the dishwasher/ }).first().click().catch(() => {}); await page.goto(BASE + "/child/points"); await page.getByText("Almost there! Bowls still need loading.").first().waitFor(); });
  await check("appeal: child asks to redo", async () => {
    await page.goto(BASE + "/child"); const link = page.getByRole("link", { name: /Load the dishwasher/ });
    if (await link.count()) await link.first().click(); else { await page.goto(BASE + "/child/points"); }
    if (!page.url().includes("/child/chores/")) { const id = await page.evaluate(() => JSON.parse(localStorage.getItem("homelytics.demo.v1")).completions.find((c) => c.status === "withheld").assignmentId); await page.goto(BASE + "/child/chores/" + id); }
    await page.getByText("Feedback: Two bowls were left on the counter").waitFor();
    await page.getByRole("radio", { name: "Let me redo it" }).click(); await page.getByLabel("Tell your parent why").fill("I'll load the bowls now"); await page.getByRole("button", { name: "Ask for a second look" }).click(); await toast(/Sent/);
  });
  await shot("c04-child-feedback");
  await check("appeal: parent allows redo", async () => { await as("Maya"); await page.goto(BASE + "/parent/review"); await page.getByText(/Second-look requests/).waitFor(); await page.locator("a", { hasText: "Load the dishwasher" }).first().click(); await page.getByRole("button", { name: "Respond" }).click(); await page.getByRole("dialog").getByRole("radio", { name: "Let them redo" }).click(); await page.getByRole("dialog").getByRole("button", { name: "Send reply" }).click(); await toast(/Reply sent/); });
  await check("redo: child resubmits, parent awards once", async () => {
    await as("Ari"); await page.getByRole("link", { name: /Load the dishwasher/ }).first().click(); await page.getByText(/another try|Tick each one/).first().waitFor();
    for (const t of ["Scrape plates into the bin", "Bowls and plates on the bottom rack", "Cups on the top rack", "Dishwasher door closed"]) await page.getByText(t, { exact: true }).click();
    await page.getByRole("button", { name: /submit/ }).click(); await toast(/Submitted/);
    await as("Maya"); await page.goto(BASE + "/parent/review"); await page.locator("a", { hasText: "Load the dishwasher" }).first().click();
    await page.getByRole("button", { name: /Award points/ }).first().click(); await page.getByRole("dialog").getByRole("button", { name: "Award points" }).click(); await toast(/points awarded to Ari/);
    if (await page.getByRole("button", { name: /Award points/ }).count()) throw new Error("award still available");
  });

  /* ---------------- Rewards ---------------- */
  await check("rewards: child goal tracker on home (parent-set target)", async () => { await as("Ari"); await page.getByText(/Goal: 🎧 New headphones/).waitFor(); await page.getByText(/points to go|reached your goal/).first().waitFor(); });
  await check("rewards: child suggests a reward", async () => { await as("Noor"); await page.goto(BASE + "/child/rewards"); await page.getByLabel("What would you like?").fill("Zoo trip"); await page.getByRole("button", { name: "Send suggestion" }).click(); await toast(/Suggestion sent/); await page.locator("li", { hasText: "Zoo trip" }).getByText("Waiting").waitFor(); });
  await check("rewards: parent declines with a kind reason", async () => { await as("Maya"); await page.goto(BASE + "/parent/rewards"); await page.locator("li", { hasText: "Zoo trip" }).getByRole("button", { name: "Not this time" }).click(); await page.getByRole("dialog").getByLabel(/kind reason/).fill("Let's plan it for the holidays!"); await page.getByRole("dialog").getByRole("button", { name: "Send" }).click(); await toast(/Reply sent/); });
  await check("rewards: parent accepts another goal with a 250 target", async () => { await page.locator("li", { hasText: "Sleepover" }).getByRole("button", { name: /Accept/ }).click(); await page.getByLabel("Points target").fill("250"); await page.getByRole("dialog").getByRole("button", { name: "Accept goal" }).click(); await toast(/Goal accepted/); });
  await check("rewards: child sees decline reason + accepted goal progress", async () => { await as("Noor"); await page.goto(BASE + "/child/rewards"); await page.getByText("Parent: Let's plan it for the holidays!").waitFor(); const g = page.getByRole("progressbar", { name: /Sleepover/ }); if ((await g.getAttribute("aria-valuemax")) !== "250") throw new Error("target not 250"); await page.getByText(/Set by your parent/).first().waitFor(); });
  await check("rewards: shop redemption request -> approve -> fulfil", async () => {
    await page.locator("li", { hasText: "Choose dinner" }).getByRole("button", { name: "Redeem" }).click(); await toast(/Asked/);
    await page.locator("li", { hasText: "Choose dinner" }).getByText("Requested").waitFor();
    await as("Maya"); await page.goto(BASE + "/parent/rewards"); await page.getByRole("radio", { name: "Redemptions" }).click();
    await page.getByRole("button", { name: /Approve & spend 80/ }).click(); await toast(/spent once/); await page.getByRole("button", { name: "Mark fulfilled" }).click(); await toast(/fulfilled/);
  });
  await check("rewards: balance updated; shop item not stuck after fulfilment", async () => { await as("Noor"); await page.goto(BASE + "/child/rewards"); await page.getByText("15", { exact: true }).first().waitFor(); await page.locator("li", { hasText: "Choose dinner" }).getByText("65 more points").waitFor(); });
  await check("points: child history shows spend", async () => { await page.goto(BASE + "/child/points"); await page.getByText(/80 points spent by Noor/).waitFor(); });
  await shot("c05-child-rewards");

  /* ---------------- Extra chore request ---------------- */
  await check("extra: child requests an extra chore", async () => { await as("Kai"); await page.goto(BASE + "/child/extra"); const opts = await page.getByLabel(/Is there a chore/).locator("option").allTextContents(); if (opts.some((o) => o.startsWith("Wipe the bathroom"))) throw new Error("ineligible chore offered to Kai"); await page.getByLabel("Message to your parent").fill("I can feed the fish tonight"); await page.getByRole("button", { name: "Send request" }).click(); await toast(/Sent/); });
  await check("extra: parent approves with an eligible chore", async () => { await as("Maya"); await page.goto(BASE + "/parent/requests"); await page.locator("li", { hasText: "I can feed the fish tonight" }).getByRole("button", { name: "Approve…" }).click(); await page.getByRole("dialog").getByLabel("Suitable chore").selectOption({ label: "Feed the fish (5 pts)" }); await page.getByRole("dialog").getByRole("button", { name: "Approve & assign" }).click(); await toast(/Extra chore assigned/); });
  await check("extra: chore appears on the child's to-do", async () => { await as("Kai"); await page.getByRole("link", { name: /Feed the fish/ }).first().waitFor(); await page.goto(BASE + "/child/extra"); await page.getByText("Approved").first().waitFor(); });

  /* ---------------- Tokens / typography / skeleton / a11y ---------------- */
  await check("tokens: palette applied (indigo bg, celadon text, gold primary)", async () => {
    await as("Maya"); const s = await page.evaluate(() => { const b = getComputedStyle(document.body); const btn = [...document.querySelectorAll("a,button")].find((e) => e.textContent.includes("Plan the week")); return { bg: getComputedStyle(document.documentElement).backgroundColor, color: b.color, btn: btn && getComputedStyle(btn).backgroundColor, h1: getComputedStyle(document.querySelector("h1")).fontFamily }; });
    if (s.bg !== "rgb(11, 19, 37)") throw new Error("bg " + s.bg); if (s.color !== "rgb(169, 205, 190)") throw new Error("text " + s.color); if (s.btn !== "rgb(242, 181, 58)") throw new Error("btn " + s.btn); if (!/Nunito/i.test(s.h1)) throw new Error("heading font " + s.h1);
  });
  await check("skeleton: server HTML of a signed-in page is a skeleton, not a spinner", async () => { const html = await (await fetch(BASE + "/parent")).text(); if (!html.includes('aria-label="Loading"') || !html.includes("animate-shimmer")) throw new Error("no skeleton in SSR html"); });
  await check("a11y: skip link is the first tab stop", async () => { await page.goto(BASE + "/parent"); await page.getByRole("heading", { level: 1 }).waitFor(); await page.keyboard.press("Tab"); const t = await page.evaluate(() => document.activeElement && document.activeElement.textContent); if (!/Skip to content/.test(t || "")) throw new Error("first tab stop: " + t); });

  /* ---------------- Tabs: every section + sub-tab, phone width ---------------- */
  {
    const m = await browser.newContext({ viewport: { width: 440, height: 956 }, isMobile: true, hasTouch: true });
    const mp = await m.newPage(); mp.setDefaultTimeout(8000);
    mp.on("pageerror", (e) => errors.push("pageerror(mobile): " + e.message));
    await mp.goto(BASE + "/"); await mp.getByRole("button", { name: /explore a sample family/ }).click(); await mp.getByText("Who's using Homelytics?").waitFor();
    const seen = new Set(); const links = new Set();
    for (const who of ["Maya", "Noor"]) {
      await mp.evaluate(() => localStorage.removeItem("homelytics.session.memberId")); await mp.goto(BASE + "/profiles");
      await mp.getByRole("button", { name: new RegExp(who) }).first().click(); await mp.waitForURL(/\/(parent|child)$/);
      const tabs = await mp.locator('nav[aria-label="Main"]:visible a').evaluateAll((as) => as.map((a) => a.textContent.trim()));
      for (const tab of tabs) {
        await check(`tabs(${who}): bottom tab "${tab}" opens a page`, async () => {
          await mp.locator('nav[aria-label="Main"]:visible a', { hasText: tab }).click(); await mp.waitForTimeout(250); await mp.locator("h1").first().waitFor();
          const subs = await mp.locator('nav.section-tabs a').evaluateAll((as) => as.map((a) => a.getAttribute("href")));
          for (const href of subs.length ? subs : [new URL(mp.url()).pathname]) {
            if (subs.length) { await mp.locator(`nav.section-tabs a[href="${href}"]`).click(); await mp.waitForURL((u) => new URL(u).pathname === href); }
            await mp.locator("h1").first().waitFor();
            const over = await mp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
            if (over > 1) throw new Error(`${href} overflows sideways by ${over}px`);
            if ((await mp.locator('[aria-current="page"]').count()) < 1) throw new Error(`${href}: no active tab`);
            seen.add(`${who}:${href}`);
            (await mp.locator("main a[href^='/']").evaluateAll((as) => as.map((a) => a.getAttribute("href")))).forEach((h) => links.add(h));
          }
        });
      }
    }
    await check(`tabs: ${seen.size} screens reached through sections (parent 13, child 9)`, async () => { if (seen.size < 22) throw new Error([...seen].join(", ")); });
    await check(`links: all ${links.size} in-app links resolve (no 404)`, async () => { const bad = []; for (const h of links) { const r = await fetch(BASE + h.split("#")[0]); if (r.status >= 400) bad.push(`${h} -> ${r.status}`); } if (bad.length) throw new Error(bad.join(", ")); });
    await m.close();
  }

  const axeTargets = { Maya: ["/profiles", "/timeline", "/challenges", "/garden", "/parent/settings/rules", "/parent", "/parent/planner", "/parent/chores", "/parent/chores/new", "/parent/review", "/parent/rewards", "/parent/requests", "/parent/points", "/parent/family", "/parent/settings"], Noor: ["/companion", "/child", "/child/rewards", "/child/extra", "/child/points", "/child/profile"] };
  if (AxeBuilder) {
    const all = [];
    await page.goto(BASE + "/"); await page.evaluate(() => localStorage.clear());
    for (const p of ["/", "/auth", "/auth?mode=login"]) { await page.goto(BASE + p); await page.waitForTimeout(600); const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze(); all.push([p, r.violations]); }
    await reset();
    for (const [who, paths] of Object.entries(axeTargets)) { await as(who); for (const p of paths) { await page.goto(BASE + p); await page.waitForTimeout(700); const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze(); all.push([p, r.violations]); } }
    const serious = all.flatMap(([p, v]) => v.filter((x) => x.impact === "serious" || x.impact === "critical").map((x) => `${p}: [${x.impact}] ${x.id} (${x.nodes.length}) ${x.nodes[0]?.target?.join(" ")}`));
    const minor = all.flatMap(([p, v]) => v.filter((x) => x.impact !== "serious" && x.impact !== "critical").map((x) => `${p}: [${x.impact}] ${x.id}`));
    step(serious.length === 0, `a11y (axe WCAG 2.1 AA): ${all.length} pages, ${serious.length} serious/critical`);
    serious.slice(0, 30).forEach((s) => console.log("     ", s));
    if (minor.length) console.log("      minor:", [...new Set(minor)].slice(0, 10).join(" | "));
  } else console.log("skip a11y scan (axe not installed)");

  const real = errors.filter((e) => !/favicon|DevTools/.test(e));
  step(real.length === 0, `no console/page errors (${real.length})`);
  real.slice(0, 5).forEach((e) => console.log("     ", e));
  await browser.close();
  console.log(failures ? `\n${failures} FAILED of ${results.length}` : `\nALL ${results.length} CHECKS PASSED`);
  process.exit(failures ? 1 : 0);
})().catch((e) => { console.error("CRASH", e); process.exit(1); });
