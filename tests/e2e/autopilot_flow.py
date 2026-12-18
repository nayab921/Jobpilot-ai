"""Autopilot test (demo mode + fake_groq.py): CV PDF upload, CV for a role, and the approval queue.
Usage: APP=http://localhost:3105 CHROME=/usr/bin/google-chrome python autopilot_flow.py"""
import os, sys
from playwright.sync_api import sync_playwright
APP=os.environ.get("APP","http://localhost:3105"); ok=0; bad=0
def check(name, cond):
    global ok, bad
    print(("PASS " if cond else "FAIL ")+name); ok+=bool(cond); bad+=(not cond)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.environ.get("CHROME") or None)
    ctx=b.new_context(); ctx.grant_permissions(["clipboard-read","clipboard-write"])
    pg=ctx.new_page()
    pg.goto(APP+"/autopilot"); pg.wait_for_timeout(1500)
    check("autopilot asks for CV first", pg.get_by_text("Upload my CV").count()>0)
    pg.goto(APP+"/cv"); pg.wait_for_load_state("networkidle")
    pg.set_input_files("#cv-pdf", "sys.argv[1] if len(sys.argv)>1 else "cv_sample.pdf"")
    pg.wait_for_selector("text=Read your PDF", timeout=30000)
    check("PDF upload fills editor", pg.locator("input[value='Sara Example']").count()>0)
    pg.goto(APP+"/profile"); pg.wait_for_timeout(1000)
    check("profile got skills from CV", "Python" in pg.content())
    pg.goto(APP+"/cv/build")
    pg.get_by_role("button", name="Frontend Developer").click()
    pg.wait_for_selector("text=Projects to add for this role", timeout=30000)
    check("role CV has AI summary", "(fake AI)" in pg.locator(".cv-print").inner_text())
    pg.locator("input[type=checkbox]").first.check()
    check("ticked idea shows in CV", "Realtime Chat App" in pg.locator(".cv-print").inner_text())
    pg.get_by_role("button", name="Add ticked projects to my master CV").click()
    pg.wait_for_selector("text=Added to your master CV", timeout=10000)
    check("idea added to master", True)
    pg.goto(APP+"/autopilot")
    pg.wait_for_selector("text=Prepared", timeout=90000)
    pg.reload(); pg.wait_for_timeout(1500)
    n=pg.get_by_role("button", name="Approve & apply").count()
    check(f"autopilot prepared {n} applications", n>0)
    pg.get_by_text("what was prepared").first.click()
    check("cover letter shown", "Dear Hiring Team" in pg.locator("textarea").first.input_value())
    with ctx.expect_page() as newp:
        pg.get_by_role("button", name="Approve & apply").first.click()
    pg.wait_for_selector("text=marked applied", timeout=15000)
    check("approve opens job + marks applied", newp.value is not None)
    pg.goto(APP+"/tracker"); pg.wait_for_timeout(1000)
    check("tracker shows applied", "Applied" in pg.content())
    b.close()
print(f"{ok}/{ok+bad} passed"); sys.exit(1 if bad else 0)
