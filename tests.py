"""Check CivicConnect workflows without using real locations or contacts."""
from datetime import datetime
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import json, os, sys
from playwright.sync_api import sync_playwright, expect

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_): pass

root = Path(__file__).resolve().parent
with ThreadingHTTPServer(("127.0.0.1", 0), partial(Quiet, directory=root)) as server:
    Thread(target=server.serve_forever, daemon=True).start()
    origin = f"http://127.0.0.1:{server.server_port}"
    with sync_playwright() as play:
        browser = play.chromium.launch(executable_path=os.getenv("CHROMIUM_EXECUTABLE"), headless=True)
        for width in (390, 1280):
            page = browser.new_page(viewport={"width":width,"height":880}, accept_downloads=True)
            errors, requests = [], []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("request", lambda r: requests.append(r.url))
            page.goto(origin)
            assert page.evaluate("document.documentElement.scrollWidth === innerWidth")
            page.locator("#title").fill("Broken trail light")
            page.locator("#area").fill("Sample Park gate")
            page.locator("#category").select_option("Streetlight")
            page.locator("#notes").fill("<img src=x onerror=alert(1)>")
            page.get_by_role("button",name="Save locally").click()
            expect(page.get_by_text("Issue logged locally. Nothing was sent.")).to_be_visible()
            expect(page.get_by_text("<img src=x onerror=alert(1)>",exact=True)).to_be_visible()
            assert page.locator("img").count() == 0
            page.get_by_label("Status for Broken trail light").select_option("Reported")
            page.reload()
            expect(page.locator("#summary")).to_contain_text("Reported: 1")
            page.locator("#filter").select_option("Resolved")
            expect(page.get_by_text("No issues to show.")).to_be_visible()
            page.locator("#filter").select_option("Reported")
            page.locator("#query").fill("no such landmark")
            expect(page.get_by_text("No issues to show.")).to_be_visible()
            page.locator("#query").fill("sample park")
            page.get_by_role("button",name="Edit",exact=True).click()
            page.locator("#title").fill("Trail light repaired")
            page.locator("#notes").fill("Fictional example for the project guide.")
            page.get_by_role("button",name="Save changes").click()
            expect(page.get_by_role("heading",name="Trail light repaired")).to_be_visible()
            page.get_by_label("Status for Trail light repaired").select_option("Resolved")
            page.locator("#filter").select_option("All")
            expect(page.locator("#summary")).to_contain_text("Resolved: 1")
            if len(sys.argv)>1: page.screenshot(path=sys.argv[1]+f"/interface-{width}.png", full_page=True)
            with page.expect_download() as data:
                page.get_by_role("button",name="Download JSON backup").click()
            raw = Path(data.value.path()).read_bytes()
            assert json.loads(raw)["issues"][0]["status"] == "Resolved"
            page.get_by_role("button",name="Delete",exact=True).click()
            page.get_by_role("button",name="Keep issue").click()
            expect(page.get_by_role("heading",name="Trail light repaired")).to_be_visible()
            page.get_by_role("button",name="Delete",exact=True).click()
            page.get_by_role("button",name="Delete issue").click()
            expect(page.get_by_text("No issues to show.")).to_be_visible()
            page.locator("#file").set_input_files({"name":"backup.json","mimeType":"application/json","buffer":raw})
            expect(page.locator("#summary")).to_contain_text("Resolved: 1")
            page.locator("#file").set_input_files({"name":"backup.json","mimeType":"application/json","buffer":raw})
            expect(page.get_by_role("status")).to_contain_text("Restored 0 new")
            page.locator("#file").set_input_files({"name":"bad.json","mimeType":"application/json","buffer":b'{"version":2}'})
            expect(page.get_by_role("status")).to_contain_text("No existing data was changed")
            expect(page.locator("#summary")).to_contain_text("Resolved: 1")
            assert not errors and all(url.startswith(origin) for url in requests), (errors, requests)
            print(f"PASS {width}px: issue lifecycle, filters, storage, backup, plain text, no outside requests")
            page.close()
        browser.close()
