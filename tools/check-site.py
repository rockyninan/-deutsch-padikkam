"""Health check for Deutsch Padikkam. Usage:  python3 tools/check-site.py [base_url]
Needs: pip install playwright && playwright install chromium (or a system Chrome).
Prints one line per check and exits with code 1 if anything failed."""
import asyncio, re, sys, shutil, urllib.request
from playwright.async_api import async_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else "https://deutschpadikkam.netlify.app").rstrip("/")
ROUTES = ["home", "a1", "a1-1", "a2-10", "talk", "talk-1", "real", "culture", "daily", "method", "feedback",
          "games", "g-artikel", "g-memory", "g-satz", "g-hoeren"]
fails, notes = [], []
def bad(msg): fails.append(msg); print("FAIL", msg)
def ok(msg): print("ok  ", msg)

def fetch(url):
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "dp-check"}), timeout=20) as r:
            return r.status, r.read().decode("utf-8", "replace")
    except Exception as e:
        return getattr(e, "code", 0), ""

async def main():
    # sitemap: every URL must answer 200
    st, sm = fetch(BASE + "/sitemap.xml")
    urls = re.findall(r"<loc>([^<]+)</loc>", sm) if st == 200 else []
    if not urls: bad(f"sitemap.xml missing or empty (status {st})")
    for u in urls:
        s, _ = fetch(u.replace("https://deutschpadikkam.netlify.app", BASE))
        if s != 200: bad(f"{u} answered {s}")
    if urls: ok(f"sitemap: {len(urls)} URLs checked")
    for f in ["/robots.txt", "/impressum.html", "/datenschutz.html", "/manifest.webmanifest", "/og-image.png", "/favicon.svg"]:
        s, _ = fetch(BASE + f)
        if s != 200: bad(f"{f} answered {s}")

    exe = shutil.which("google-chrome") or shutil.which("chromium")
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=exe) if exe else await p.chromium.launch()
        for w, h, label in [(390, 844, "phone"), (1280, 800, "desktop")]:
            pg = await b.new_page(viewport={"width": w, "height": h})
            errs, missing = [], []
            pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
            pg.on("response", lambda r: missing.append(f"{r.status} {r.url}") if r.status >= 400 else None)
            for r in ROUTES:
                await pg.goto(f"{BASE}/#{r}", wait_until="load"); await pg.wait_for_timeout(500)
                sw = await pg.evaluate("document.documentElement.scrollWidth")
                if sw > w + 1: bad(f"{label} #{r}: page scrolls sideways ({sw}px wide)")
                if not (await pg.inner_text("#app")).strip(): bad(f"{label} #{r}: page is empty")
            fonts = await pg.evaluate("[...document.fonts].filter(f=>f.status==='loaded').map(f=>f.family)")
            if "Baloo Chettan 2" not in fonts: bad(f"{label}: Baloo Chettan 2 font did not load")
            for e in set(errs): bad(f"{label}: browser error: {e[:160]}")
            for m in set(missing): bad(f"{label}: missing file: {m}")
            if not errs and not missing: ok(f"{label}: {len(ROUTES)} pages, no errors, no missing files")
            await pg.close()

        # play every game once
        pg = await b.new_page(viewport={"width": 390, "height": 844}); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        try:
            await pg.goto(BASE + "/#g-artikel"); await pg.click(".gstart")
            for _ in range(10): await pg.click(".artbtn.a-der"); await pg.click(".gnext")
            assert await pg.locator(".gend").count() == 1, "der/die/das did not finish"
            await pg.goto(BASE + "/#g-memory"); await pg.click(".gstart")
            pairs = await pg.evaluate("(()=>{const m={};G.cards.forEach((c,i)=>{(m[c.p]=m[c.p]||[]).push(i)});return Object.values(m)})()")
            for a, c in pairs:
                await pg.click(f'.mcard[data-i="{a}"]'); await pg.click(f'.mcard[data-i="{c}"]'); await pg.wait_for_timeout(80)
            await pg.wait_for_timeout(1000); assert await pg.locator(".gend").count() == 1, "memory did not finish"
            await pg.goto(BASE + "/#g-satz"); await pg.click(".gstart")
            for _ in range(6):
                for j in await pg.evaluate("G.pool.map(x=>x.j)"): await pg.click(f'.spool .schip[data-j="{j}"]')
                await pg.click(".gcheck"); await pg.click(".gnext")
            assert await pg.locator(".gend").count() == 1, "sentence builder did not finish"
            await pg.goto(BASE + "/#g-hoeren"); await pg.click(".gstart")
            for _ in range(8): await pg.click('.hopt[data-j="0"]'); await pg.click(".gnext")
            assert await pg.locator(".gend").count() == 1, "listening game did not finish"
            ok("all 4 games play to the end")
        except Exception as e:
            bad(f"games: {e}")
        for e in set(errs): bad(f"games: browser error: {e[:160]}")

        # links on lesson pages
        links = set()
        for u in urls:
            if "/lessons/" in u:
                _, html = fetch(u.replace("https://deutschpadikkam.netlify.app", BASE))
                links |= set(re.findall(r'href="(/[^"#]*)"', html))
        for l in sorted(links):
            s, _ = fetch(BASE + l)
            if s != 200: bad(f"broken link on lesson pages: {l} ({s})")
        if links: ok(f"lesson pages: {len(links)} internal links checked")
        await b.close()

asyncio.run(main())
print(f"\n{len(fails)} problem(s) found" if fails else "\nAll checks passed")
sys.exit(1 if fails else 0)
