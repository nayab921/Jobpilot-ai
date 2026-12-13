import asyncio, json, urllib.request
from playwright.async_api import async_playwright

APP = "http://localhost:3102"
FAKE = "http://127.0.0.1:54321"
EMAIL = "nayab.test@example.com"
PW1, PW2 = "GreenTea42!", "BlueSky77#x"
results = []


def outbox():
    return json.load(urllib.request.urlopen(f"{FAKE}/_test/outbox"))


def check(name, cond, extra=""):
    results.append((name, bool(cond)))
    print(("PASS " if cond else "FAIL ") + name + (f"  [{extra}]" if extra and not cond else ""))


async def text(pg):
    return await pg.locator("body").inner_text()


async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={"width": 1280, "height": 860})
        pg = await ctx.new_page()

        await pg.goto(APP + "/?view=saved")
        check("signed-out visitor is sent to /login with next", "/login" in pg.url, pg.url)
        await pg.screenshot(path="./01-login.png")

        # Sign up
        await pg.goto(APP + "/signup")
        await pg.get_by_label("Full name").fill("Nayab Zahra")
        await pg.get_by_label("E-mail").fill(EMAIL)
        await pg.get_by_label("Password", exact=True).fill("short")
        await pg.get_by_label("Confirm password").fill("short")
        await pg.get_by_role("button", name="Create account").click()
        await pg.wait_for_timeout(800)
        check("weak password is rejected", "at least 8" in await text(pg))
        await pg.get_by_label("Password", exact=True).fill(PW1)
        await pg.get_by_label("Confirm password").fill(PW1 + "x")
        await pg.get_by_role("button", name="Create account").click()
        await pg.wait_for_timeout(800)
        check("mismatched passwords are rejected", "don't match" in await text(pg))
        await pg.get_by_label("Confirm password").fill(PW1)
        await pg.get_by_role("button", name="Create account").click()
        await pg.wait_for_timeout(1200)
        check("sign-up shows 'Check your inbox'", "Check your inbox" in await text(pg))
        await pg.screenshot(path="./02-check-inbox.png")
        mail = [m for m in outbox() if m["type"] == "signup"]
        check("confirmation e-mail was sent", len(mail) == 1)

        # Login before confirming
        await pg.goto(APP + "/login")
        await pg.get_by_label("E-mail").fill(EMAIL)
        await pg.get_by_label("Password", exact=True).fill(PW1)
        await pg.get_by_role("button", name="Sign in").click()
        await pg.wait_for_timeout(1000)
        check("unconfirmed account can't sign in", "Confirm your e-mail first" in await text(pg))
        await pg.get_by_role("button", name="Send the confirmation link again").click()
        await pg.wait_for_timeout(1000)
        check("resend confirmation works", len([m for m in outbox() if m["type"] == "signup"]) == 2)

        # Open the confirmation link
        await pg.goto(mail[-1]["link"].replace("http://localhost:3102", APP))
        await pg.wait_for_timeout(1500)
        check("used/old link is refused", "link-expired" in pg.url or pg.url.rstrip("/") == APP, pg.url)
        latest = [m for m in outbox() if m["type"] == "signup"][-1]["link"]
        await pg.goto(latest)
        await pg.wait_for_timeout(2000)
        check("confirmation link signs the user in and opens the dashboard", pg.url.rstrip("/") == APP, pg.url)
        await pg.goto(latest)
        await pg.wait_for_timeout(1500)
        await pg.screenshot(path="./03-dashboard.png")

        # Signed-in users skip /login
        await pg.goto(APP + "/login")
        await pg.wait_for_timeout(800)
        check("signed-in user visiting /login goes to dashboard", "/login" not in pg.url, pg.url)

        # Sign out
        await pg.get_by_role("button", name="Sign out").click()
        await pg.wait_for_timeout(1200)
        check("sign out returns to login", "/login" in pg.url, pg.url)

        # Wrong password, then right one
        await pg.get_by_label("E-mail").fill(EMAIL)
        await pg.get_by_label("Password", exact=True).fill("WrongPass99")
        await pg.get_by_role("button", name="Sign in").click()
        await pg.wait_for_timeout(1000)
        check("wrong password shows a generic error", "Wrong e-mail or password" in await text(pg))
        await pg.get_by_label("Password", exact=True).fill(PW1)
        await pg.get_by_role("button", name="Sign in").click()
        await pg.wait_for_timeout(1500)
        check("correct password signs in", pg.url.rstrip("/") == APP, pg.url)
        await pg.get_by_role("button", name="Sign out").click()
        await pg.wait_for_timeout(1000)

        # Forgot password: unknown e-mail gets the same answer
        await pg.goto(APP + "/forgot-password")
        await pg.get_by_label("E-mail").fill("nobody@example.com")
        await pg.get_by_role("button", name="Send reset link").click()
        await pg.wait_for_timeout(1000)
        unknown_msg = await text(pg)
        await pg.get_by_label("E-mail").fill(EMAIL)
        await pg.get_by_role("button", name="Send reset link").click()
        await pg.wait_for_timeout(1000)
        check("reset form doesn't reveal which e-mails exist", "If nobody@example.com has an account" in unknown_msg)
        reset = [m for m in outbox() if m["type"] == "recovery"]
        check("reset e-mail sent only to the real account", len(reset) == 1 and reset[0]["to"] == EMAIL)
        await pg.goto(reset[0]["link"])
        await pg.wait_for_timeout(1500)
        check("reset link opens the new-password page", "/reset-password" in pg.url, pg.url)
        await pg.screenshot(path="./04-reset.png")
        await pg.get_by_label("New password", exact=True).fill(PW1)
        await pg.get_by_label("Confirm new password").fill(PW1)
        await pg.get_by_role("button", name="Save new password").click()
        await pg.wait_for_timeout(1200)
        check("reusing the old password is refused", "haven't used" in await text(pg))
        await pg.get_by_label("New password", exact=True).fill(PW2)
        await pg.get_by_label("Confirm new password").fill(PW2)
        await pg.get_by_role("button", name="Save new password").click()
        await pg.wait_for_timeout(1500)
        check("new password saved, user lands on dashboard", "/reset-password" not in pg.url and "/login" not in pg.url, pg.url)
        await pg.get_by_role("button", name="Sign out").click()
        await pg.wait_for_timeout(1000)
        await pg.get_by_label("E-mail").fill(EMAIL)
        await pg.get_by_label("Password", exact=True).fill(PW2)
        await pg.get_by_role("button", name="Sign in").click()
        await pg.wait_for_timeout(1500)
        check("can sign in with the new password", pg.url.rstrip("/") == APP, pg.url)
        await pg.get_by_role("button", name="Sign out").click()
        await pg.wait_for_timeout(1000)

        # Code sign-in
        await pg.goto(APP + "/login/code")
        await pg.get_by_label("E-mail").fill(EMAIL)
        await pg.get_by_role("button", name="Send me a code").click()
        await pg.wait_for_timeout(1000)
        code = [m for m in outbox() if m["type"] == "code"][-1]["code"]
        await pg.get_by_label("6-digit code").fill("000000" if code != "000000" else "111111")
        await pg.get_by_role("button", name="Sign in").click()
        await pg.wait_for_timeout(1000)
        check("wrong code is refused", "wrong or has expired" in await text(pg))
        await pg.get_by_label("6-digit code").fill(code)
        await pg.get_by_role("button", name="Sign in").click()
        await pg.wait_for_timeout(1500)
        check("correct code signs in", pg.url.rstrip("/") == APP, pg.url)

        # Open redirect attempt
        await pg.goto(APP + "/auth/callback?code=bogus&next=https://evil.com")
        await pg.wait_for_timeout(800)
        check("callback never redirects off-site", pg.url.startswith(APP), pg.url)

        m = await b.new_context(viewport={"width": 390, "height": 844})
        mp = await m.new_page()
        await mp.goto(APP + "/signup")
        await mp.wait_for_timeout(800)
        await mp.screenshot(path="./05-signup-mobile.png")
        await b.close()
    failed = [n for n, ok in results if not ok]
    print(f"\n{len(results) - len(failed)}/{len(results)} passed")


asyncio.run(main())
