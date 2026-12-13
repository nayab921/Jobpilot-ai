"""Phase 3 browser test (demo mode): fill the master CV in the editor, tailor it to a job, check one A4 page,
then write cover letters with and without AI (a fake Groq server tests the fact check)."""
import asyncio, json, os, sys
from playwright.async_api import async_playwright

APP = os.environ.get("APP", "http://localhost:3100")
CV = json.load(open(sys.argv[1] if len(sys.argv) > 1 else "cv_fixture.json"))
EXPECT_AI = os.environ.get("EXPECT_AI", "none")  # none | fixed | fallback
OUT = os.environ.get("OUT", ".")
results = []


def check(name, cond, extra=""):
    results.append(bool(cond))
    print(("PASS " if cond else "FAIL ") + name + (f"  [{extra}]" if extra and not cond else ""))


async def fill_section(pg, add_label, items, fields):
    for item in items:
        await pg.get_by_role("button", name=add_label).click()
        card = pg.locator("div.rounded-xl.border.bg-surface").last
        for label, key in fields:
            value = item[key]
            box = card.get_by_label(label, exact="point" not in label)
            await box.fill("\n".join(value) if isinstance(value, list) and "point" in label else ", ".join(value) if isinstance(value, list) else value)


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={"width": 1500, "height": 950})
        pg = await ctx.new_page()

        if True:  # the demo server keeps the CV in memory, so fill it on every run
            await pg.goto(APP + "/cv")
            await pg.wait_for_timeout(800)
            c = CV["contact"]
            for label, key in [("Full name", "name"), ("E-mail", "email"), ("Phone", "phone"), ("Location", "location")]:
                await pg.get_by_label(label, exact=True).first.fill(c[key])
            await pg.get_by_role("button", name="Add a link").click()
            await pg.get_by_label("Link text").fill(c["links"][0]["label"])
            await pg.get_by_label("URL").fill(c["links"][0]["url"])
            await pg.locator("textarea").first.fill(CV["summary"])
            await fill_section(pg, "Add education", CV["education"],
                               [("School", "school"), ("Degree", "degree"), ("Location", "location"), ("Dates", "dates"), ("Details (one per line)", "details")])
            await fill_section(pg, "Add a skill group", CV["skills"], [("Group name", "group"), ("Skills", "items")])
            await fill_section(pg, "Add a project", CV["projects"],
                               [("Project name", "name"), ("Award or label (optional)", "note"), ("Tech (comma separated)", "tech"),
                                ("Link (optional)", "link"), ("What you did (one point per line)", "bullets")])
            await fill_section(pg, "Add experience", CV["experience"],
                               [("Role", "role"), ("Organisation", "org"), ("Location", "location"), ("Dates", "dates"),
                                ("What you did (one point per line)", "bullets")])
            await pg.get_by_label("Section title").fill(CV["extrasTitle"])
            await fill_section(pg, "Add an activity", CV["extras"], [("Title", "title"), ("Details", "text")])

            # Invalid link is refused by the server
            await pg.get_by_label("URL").fill("javascript:alert(1)")
            await pg.get_by_role("button", name="Save master CV").click()
            await pg.wait_for_timeout(1000)
            check("unsafe link is rejected on save", "http" in " ".join(await pg.get_by_role("alert").all_inner_texts()))
            await pg.get_by_label("URL").fill(c["links"][0]["url"])
            await pg.get_by_role("button", name="Save master CV").click()
            await pg.wait_for_timeout(1200)
            check("master CV saves", await pg.get_by_text("Saved. Tailored CVs now use this version.").count() == 1)
            await pg.screenshot(path=f"{OUT}/p3-editor.png")
            await pg.get_by_role("button", name="Fill from my CV text with AI").count()

        # Tailor for the best-matching AI job
        await pg.goto(APP + "/?sort=match&field=ai_ml")
        await pg.wait_for_timeout(1200)
        await pg.locator('section[aria-label="Job list"] li a').first.click()
        await pg.wait_for_timeout(1200)
        await pg.get_by_text("Tailor my CV for this job.").click()
        await pg.wait_for_timeout(2000)
        check("tailor page opens", "/tailor/" in pg.url, pg.url)
        changes = await pg.locator("#changes-title + ul li").all_inner_texts()
        check("tailor page explains the changes", len(changes) >= 1, str(changes))
        check("one-page warning not shown", await pg.get_by_text("longer than one page").count() == 0)
        await pg.screenshot(path=f"{OUT}/p3-tailor-{EXPECT_AI}.png")

        pdf = await pg.pdf(format="A4", print_background=True, prefer_css_page_size=True)
        open(f"{OUT}/p3-tailored.pdf", "wb").write(pdf)
        pages = pdf.count(b"/Type /Page") - pdf.count(b"/Type /Pages")
        check("printed CV is exactly one A4 page", pages == 1, f"pages={pages}")

        async with pg.expect_download() as dl:
            await pg.get_by_role("button", name="LaTeX file").click()
        path = await (await dl.value).path()
        tex = open(path).read()
        check("LaTeX download is a full document", tex.startswith("% Generated by JobPilot AI") and "\\end{document}" in tex)

        await pg.get_by_role("button", name="Write my cover letter").click()
        await pg.wait_for_timeout(2500)
        letter = await pg.locator("#letter").input_value()
        status = " ".join(await pg.get_by_role("status").all_inner_texts())
        check("a cover letter appears", letter.startswith("Dear Hiring Team,"), letter[:60])
        check("letter never claims Kubernetes", "Kubernetes" not in letter)
        if EXPECT_AI == "none":
            check("without AI it says it used the template", "template" in status.lower(), status)
        elif EXPECT_AI == "fixed":
            check("AI letter was fact-checked and kept after one retry", "Checked: it only mentions skills" in status, status)
        elif EXPECT_AI == "fallback":
            check("AI letter with invented skills is replaced by the template", "aren't in your CV (Kubernetes)" in status, status)
        await pg.screenshot(path=f"{OUT}/p3-letter-{EXPECT_AI}.png")
        await b.close()
    print(f"\n{sum(results)}/{len(results)} passed")


asyncio.run(main())
