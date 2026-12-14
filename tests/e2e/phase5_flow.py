"""Phase 5 browser test (demo mode): move a job to Interview, open its prep sheet, run a full mock interview
(answers, a skip, resume after reload), read the results, practise again, see the trend, delete a session.

Run against a fresh demo server (see README.md): `python phase5_flow.py`.
With fake_groq.py running and the server started with GROQ_API_KEY=gsk_fake, set EXPECT_AI=fixed."""
import asyncio
import os
import re

from playwright.async_api import async_playwright

import phase3_flow
from phase3_flow import CV, fill_master_cv
from phase4_flow import open_first_job

APP = os.environ.get("APP", "http://localhost:3100")
OUT = os.environ.get("OUT", ".")
EXPECT_AI = os.environ.get("EXPECT_AI", "none")
results = []

PROJECT = CV["projects"][0]["name"]
GOOD = (
    f"While building {PROJECT}, I had two weeks before the demo and the live data kept lagging. I decided to cache readings, "
    "I split the page into smaller React components and I tested it on a slow phone. The result: the page loaded in 2 seconds "
    "instead of 9, and we won 3rd position. I learned to measure first, then optimise."
)


def check(name, cond, extra=""):
    results.append(bool(cond))
    print(("PASS " if cond else "FAIL ") + name + (f"  [{extra}]" if extra and not cond else ""))


async def question_number(pg):
    text = await pg.locator("p", has_text=re.compile(r"^Question \d of 6")).first.inner_text()
    return int(re.search(r"Question (\d)", text).group(1))


async def answer(pg, text):
    await pg.get_by_role("textbox", name="Your answer").fill(text)
    await pg.get_by_role("button", name="Submit answer").click()
    await pg.get_by_text("Quick feedback").wait_for()


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={"width": 1440, "height": 950})
        pg = await ctx.new_page()

        await pg.goto(APP + "/interview")
        check("history starts empty", await pg.get_by_text("Your mock interviews and scores will appear here").count() == 1)
        await fill_master_cv(pg, CV)

        # 1. A job reaches the Interview stage
        job_id = await open_first_job(pg)
        await pg.get_by_role("button", name="Save", exact=True).click()
        await pg.wait_for_timeout(800)
        await pg.goto(APP + "/tracker")
        await pg.wait_for_timeout(1000)
        await pg.locator(f"#app-{job_id}").get_by_role("combobox").select_option("interview")
        await pg.wait_for_timeout(1500)
        card = pg.locator(f"#app-{job_id}")
        await card.get_by_text("Notes, dates and history").click()
        await card.get_by_label("Interview (Pakistan time)").fill("2030-03-02T18:00")
        await card.get_by_role("button", name="Save details").click()
        await pg.wait_for_timeout(1200)
        await pg.locator(f"#app-{job_id}").get_by_role("link", name="Prepare for the interview").click()
        await pg.wait_for_url(f"**/interview/{job_id}")
        await pg.wait_for_timeout(800)

        # 2. Prep sheet
        check("prep sheet shows the interview time", await pg.get_by_text("Your interview is on 2 Mar").count() == 1)
        sections = await pg.locator("main section h2").all_inner_texts()
        check("prep sheet has question groups", all(s in sections for s in ("Opening", "Your projects", "Teamwork and situations", "Remote work")), str(sections))
        check("questions point to CV evidence", await pg.get_by_text("Answer with:").count() >= 3)
        check("ends with questions to ask them", await pg.get_by_role("heading", name="Questions to ask them").count() == 1)
        check("sidebar marks Interview prep as current", await pg.locator('nav a[href="/interview"][aria-current="page"]').count() == 1)
        await pg.screenshot(path=f"{OUT}/p5-prep.png", full_page=True)

        # 3. Mock interview
        await pg.get_by_role("button", name="Start mock interview").click()
        await pg.wait_for_url("**/interview/session/*")
        await pg.wait_for_timeout(800)
        session_url = pg.url
        check("mock starts at question 1 of 6", await question_number(pg) == 1)
        check("first question is the opener", await pg.get_by_role("heading", name="Tell me about yourself.").count() == 1)
        check("submit is disabled until you type", await pg.get_by_role("button", name="Submit answer").is_disabled())
        await pg.get_by_text("Show a hint").click()
        check("hint shows what to answer with", await pg.locator("details").get_by_text("Answer with:").first.is_visible())
        await pg.wait_for_timeout(2100)
        check("interview clock runs", (await pg.locator('[aria-label^="Time on this question"]').inner_text()) != "0:00")

        await answer(pg, GOOD)
        score = float((await pg.locator("#fb-title + p").inner_text()).split("/")[0])
        feedback = await pg.locator('section[aria-labelledby="fb-title"]').inner_text()
        check("a strong answer scores well", score >= 7, str(score))
        check("feedback credits the real project", PROJECT in feedback, feedback[:200])
        await pg.screenshot(path=f"{OUT}/p5-feedback.png", full_page=True)

        await pg.reload()
        await pg.wait_for_timeout(1200)
        check("reloading resumes at the next question", await question_number(pg) == 2)
        first_q2 = await pg.locator("h2[tabindex='-1']").inner_text()

        await pg.get_by_role("button", name="Skip this question").click()
        await pg.get_by_text("Quick feedback").wait_for()
        check("a skipped question scores 0", (await pg.locator("#fb-title + p").inner_text()).startswith("0"))
        await pg.get_by_role("button", name="Next question").click()
        for n in range(3, 7):
            await answer(pg, "I would explain it clearly and give an example from my own projects.")
            await pg.get_by_role("button", name="Next question" if n < 6 else "Finish").click()
        check("end screen counts answers", await pg.get_by_text("You answered 5 of 6").count() == 1)
        await pg.get_by_role("button", name="See my results").click()
        await pg.get_by_role("heading", name="Your score").wait_for()

        # 4. Results
        overall = int((await pg.locator("#score + p").inner_text()).split("/")[0])
        check("results show a score out of 100", 0 < overall <= 100, str(overall))
        check("results list all six answers", await pg.locator('section[aria-labelledby="answers"] ol > li').count() == 6)
        check("skipped answer is marked", await pg.get_by_text("Skipped", exact=True).count() == 1)
        if EXPECT_AI == "fixed":
            check("AI review summary shown", await pg.get_by_text("(fake AI review)").count() == 1)
            check("AI scores are clamped to 10", await pg.locator('section[aria-labelledby="answers"] ol > li').first.get_by_text("10", exact=False).count() >= 1)
            check("skipped answer keeps its 0 from the rules", "Skipped" in await pg.locator('section[aria-labelledby="answers"] ol > li').nth(1).inner_text())
        else:
            check("scored by rules without AI", await pg.get_by_text("Scored by JobPilot's own checks.").count() == 1)
        await pg.screenshot(path=f"{OUT}/p5-results.png", full_page=True)

        await pg.goto(session_url)
        await pg.wait_for_timeout(800)
        check("a finished session can't be answered again", await pg.get_by_role("button", name="Submit answer").count() == 0)

        # 5. Practise again: questions rotate, history and trend
        await pg.get_by_role("button", name="Practise again").click()
        await pg.wait_for_url(lambda u: "/interview/session/" in u and u != session_url)
        await pg.wait_for_timeout(800)
        await answer(pg, GOOD)
        await pg.get_by_role("button", name="Next question").click()
        second_q2 = await pg.locator("h2[tabindex='-1']").inner_text()
        check("second round asks a different project or question", second_q2 != first_q2, second_q2)
        for n in range(2, 7):
            await pg.get_by_role("button", name="Skip this question").click()
            await pg.get_by_text("Quick feedback").wait_for()
            await pg.get_by_role("button", name="Next question" if n < 6 else "Finish").click()
        await pg.get_by_role("button", name="See my results").click()
        await pg.get_by_role("heading", name="Your score").wait_for()

        await pg.goto(APP + "/interview")
        await pg.wait_for_timeout(1000)
        check("upcoming interview is listed", await pg.locator('section[aria-labelledby="upcoming"]').get_by_text("Interview 2 Mar").count() == 1)
        check("history lists both sessions", await pg.locator('section[aria-labelledby="history"] li').count() == 2)
        check("trend line appears after two sessions", await pg.get_by_text("Last 2 sessions").count() == 1)
        await pg.screenshot(path=f"{OUT}/p5-hub.png", full_page=True)

        await pg.locator('section[aria-labelledby="history"] li a').first.click()
        await pg.wait_for_timeout(800)
        await pg.get_by_role("button", name="Delete this practice session").click()
        await pg.wait_for_url(APP + "/interview")
        await pg.wait_for_timeout(800)
        check("deleting removes it from history", await pg.locator('section[aria-labelledby="history"] li').count() == 1)

        # 6. General practice, bad IDs, mobile
        await pg.goto(APP + "/interview/general")
        await pg.wait_for_timeout(800)
        check("general practice sheet works without a job", await pg.get_by_role("heading", name="General interview practice").count() == 1)
        for name, sid in (("unknown", "not-a-real-id"), ("missing", "00000000-0000-0000-0000-000000000000")):
            r = await pg.goto(APP + f"/interview/session/{sid}")
            # Inside Suspense the 404 page streams in after a 200 status, so wait for its text.
            shown = r.status == 404
            if not shown:
                try:
                    await pg.get_by_text("could not be found", exact=False).first.wait_for(timeout=5000)
                    shown = True
                except Exception:
                    pass
            check(f"{name} session shows not found", shown)

        await pg.set_viewport_size({"width": 390, "height": 844})
        await pg.goto(APP + "/interview/general")
        await pg.wait_for_timeout(800)
        await pg.get_by_role("button", name="Start mock interview").click()
        await pg.wait_for_url("**/interview/session/*")
        await pg.wait_for_timeout(1000)
        overflow = await pg.evaluate("document.documentElement.scrollWidth > innerWidth + 1")
        check("mock interview fits a phone screen", not overflow)
        await pg.screenshot(path=f"{OUT}/p5-mobile.png", full_page=True)

        await b.close()
    every = results + phase3_flow.results
    print(f"\n{sum(every)}/{len(every)} passed")


if __name__ == "__main__":
    asyncio.run(main())
