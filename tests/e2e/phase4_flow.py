"""Phase 4 browser test (demo mode): save a job, prepare the application pack, mark it applied, then use the tracker:
move stages, add notes and an interview time, and see a follow-up reminder with its draft e-mail.

Run against a fresh demo server (see README.md): `python phase4_flow.py`."""
import asyncio
import os
import re

from playwright.async_api import async_playwright

import phase3_flow
from phase3_flow import CV, fill_master_cv

APP = os.environ.get("APP", "http://localhost:3100")
EXPECT_AI = os.environ.get("EXPECT_AI", "none")  # none | fixed (fake_groq.py running)
OUT = os.environ.get("OUT", ".")
results = []


def check(name, cond, extra=""):
    results.append(bool(cond))
    print(("PASS " if cond else "FAIL ") + name + (f"  [{extra}]" if extra and not cond else ""))


async def open_first_job(pg, query="?sort=match&field=ai_ml", index=0):
    await pg.goto(APP + "/" + query)
    await pg.wait_for_timeout(1200)
    await pg.locator('section[aria-label="Job list"] li a').nth(index).click()
    await pg.wait_for_timeout(1200)
    return re.search(r"job=([0-9a-f]+)", pg.url).group(1)


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={"width": 1500, "height": 950}, permissions=["clipboard-read", "clipboard-write"])
        pg = await ctx.new_page()

        await pg.goto(APP + "/tracker")
        check("empty tracker explains what to do", await pg.get_by_text("Your applications will appear here").count() == 1)

        await fill_master_cv(pg, CV)

        # 1. From a job to the application pack
        job_id = await open_first_job(pg)
        await pg.get_by_text("Prepare my application.").click()
        await pg.wait_for_url(f"**/apply/{job_id}")
        await pg.wait_for_timeout(800)
        check("pack page opens", await pg.get_by_role("heading", name=re.compile("^Apply to ")).count() == 1)
        check("pack has five steps", await pg.locator("ol > li h2").count() == 5)

        await pg.get_by_role("button", name="Write my cover letter").click()
        await pg.wait_for_timeout(2500)
        letter = await pg.get_by_role("textbox", name="Letter text (edit freely)", exact=True).input_value()
        check("cover letter written", len(letter) > 200, letter[:80])

        await pg.get_by_role("button", name="Fill answers from my CV").click()
        await pg.wait_for_timeout(2500)
        start = await pg.get_by_role("textbox", name="When can you start?", exact=True).input_value()
        why = await pg.get_by_role("textbox", name="Why do you want to work here?", exact=True).input_value()
        check("answers filled from the CV", start == "I can start immediately." and len(why) > 40, start)
        about = await pg.get_by_role("textbox", name="Tell us about yourself", exact=True).input_value()
        if EXPECT_AI == "fixed":
            notes = await pg.get_by_role("status").all_inner_texts()
            check("honest AI answers are kept", about.endswith("(fake AI)"), about)
            check("an AI answer that invents a skill is replaced by the template",
                  "Kubernetes" not in why and any("Kept the template for: Why do you want to work here?" in n for n in notes), why)
        else:
            check("template answers without AI", "(fake AI)" not in about, about)

        await pg.get_by_role("textbox", name="What are your salary expectations?", exact=True).fill("Open to discuss, around USD 1,000 a month.")
        await pg.get_by_role("button", name="Copy answer: When can you start?").click()
        clip = await pg.evaluate("navigator.clipboard.readText()")
        check("copy puts the answer on the clipboard", clip == "I can start immediately.", clip)

        await pg.get_by_role("button", name="Save pack").click()
        await pg.wait_for_timeout(1000)
        check("pack saves", await pg.get_by_text("Saved. You can come back").count() == 1)

        await pg.reload()
        await pg.wait_for_timeout(1200)
        salary = await pg.get_by_role("textbox", name="What are your salary expectations?", exact=True).input_value()
        check("saved answers come back after reload", salary.startswith("Open to discuss"), salary)
        check("saved job shows as Saved", await pg.get_by_text("Saved", exact=True).count() >= 1)
        await pg.screenshot(path=f"{OUT}/p4-pack.png", full_page=True)

        # 2. Mark as applied -> tracker
        await pg.get_by_role("button", name="I've applied").click()
        await pg.wait_for_url("**/tracker?applied=*")
        await pg.wait_for_timeout(1000)
        check("tracker confirms the application", await pg.get_by_text("is in your tracker").count() == 1)
        applied_col = pg.locator('section[aria-labelledby="col-applied"]')
        check("job is in the Applied column", await applied_col.locator(f"#app-{job_id}").count() == 1)
        check("applied today", await applied_col.get_by_text("Applied today").count() == 1)
        check("this week's count shows 1 applied",
              (await pg.locator("dl div").filter(has_text="Applied this week").locator("dd").inner_text()) == "1")
        await pg.screenshot(path=f"{OUT}/p4-tracker.png", full_page=True)

        # 3. A second job: saved only, then a follow-up that is due
        second = await open_first_job(pg, "?sort=match&field=frontend", 1)
        await pg.get_by_role("button", name="Save", exact=True).click()
        await pg.wait_for_timeout(800)
        await pg.goto(APP + "/tracker")
        await pg.wait_for_timeout(1000)
        saved_card = pg.locator(f"#app-{second}")
        check("saved job is in the Saved column",
              await pg.locator('section[aria-labelledby="col-saved"]').locator(f"#app-{second}").count() == 1)
        check("saved card offers to prepare the application", await saved_card.get_by_role("link", name="Prepare application").count() == 1)
        await saved_card.get_by_role("combobox").select_option("applied")
        await pg.wait_for_timeout(1500)
        card = pg.locator(f"#app-{second}")
        await card.get_by_text("Notes, dates and history").click()
        await card.get_by_label("Follow up on").fill("2026-01-05")
        await card.get_by_label("Notes").fill("Recruiter: Ayesha (fictional). Asked for GitHub.")
        await card.get_by_role("button", name="Save details").click()
        await pg.wait_for_timeout(1500)
        check("follow-up becomes due", await pg.get_by_role("heading", name="1 follow-up is due").count() == 1)
        check("sidebar shows the due count", await pg.locator('nav a[href="/tracker"] span[title="1 follow-up due"]').count() == 1)
        await pg.get_by_text("Read the draft e-mail").click()
        draft = await pg.locator('section[aria-labelledby="due-title"]').inner_text()
        check("draft e-mail names the role and the user", "Following up:" in draft and CV["contact"]["name"] in draft)
        await pg.screenshot(path=f"{OUT}/p4-followup.png", full_page=True)
        await pg.get_by_role("button", name="I've followed up").click()
        await pg.wait_for_timeout(1500)
        check("follow-up clears after following up", await pg.get_by_role("heading", name="1 follow-up is due").count() == 0)

        # 4. Bad input is refused by the server
        card = pg.locator(f"#app-{second}")
        if not await card.get_by_label("Notes").is_visible():
            await card.get_by_text("Notes, dates and history").click()
        await card.get_by_label("Follow up on").evaluate("el => { el.type = 'text'; el.value = 'next week'; }")
        await card.get_by_role("button", name="Save details").click()
        await pg.wait_for_timeout(1000)
        check("invalid date is rejected", await card.get_by_text("Enter a valid follow-up date.").count() == 1)

        # 5. Interview stage, time and history
        first = pg.locator(f"#app-{job_id}")
        await first.get_by_role("combobox").select_option("interview")
        await pg.wait_for_timeout(1500)
        first = pg.locator('section[aria-labelledby="col-interview"]').locator(f"#app-{job_id}")
        check("moves to the Interview column", await first.count() == 1)
        await first.get_by_text("Notes, dates and history").click()
        await first.get_by_label("Interview (Pakistan time)").fill("2030-01-15T16:30")
        await first.get_by_role("button", name="Save details").click()
        await pg.wait_for_timeout(1500)
        first = pg.locator(f"#app-{job_id}")
        check("interview time shows on the card", await first.get_by_text("Interview 15 Jan").count() == 1)
        if not await first.locator("details").evaluate("d => d.open"):
            await first.get_by_text("Notes, dates and history").click()
        history = await first.locator("details ol").inner_text()
        check("history lists every stage", all(s in history for s in ("Saved", "Applied", "Interview")), history.replace("\n", " | "))
        check("reply rate counts the interview",
              (await pg.locator("dl div").filter(has_text="Reply rate overall").locator("dd").inner_text()) == "50%")

        # 6. The job panel links to the tracker instead of Save/Hide
        await pg.goto(APP + f"/?job={job_id}")
        await pg.wait_for_timeout(1200)
        check("job panel shows it's in applications", await pg.get_by_text("In your applications: Interview").count() == 1)

        # 7. Mobile layout
        await pg.set_viewport_size({"width": 390, "height": 844})
        await pg.goto(APP + "/tracker")
        await pg.wait_for_timeout(1200)
        overflow = await pg.evaluate("""() => {
            const wide = [...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1
              && !e.closest('.overflow-x-auto')).map(e => e.tagName + '.' + String(e.className).slice(0, 60));
            return document.documentElement.scrollWidth > innerWidth + 1 ? wide.slice(0, 5).join(' / ') || 'yes' : '';
        }""")
        check("no page-wide sideways scroll on mobile", not overflow, overflow)
        await pg.screenshot(path=f"{OUT}/p4-mobile.png", full_page=True)

        await b.close()
    every = results + phase3_flow.results
    print(f"\n{sum(every)}/{len(every)} passed")


if __name__ == "__main__":
    asyncio.run(main())
