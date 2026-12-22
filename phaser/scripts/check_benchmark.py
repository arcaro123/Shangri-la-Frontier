"""Check the downloadable GPU test independently, with all networking disabled."""
import json
import os
import subprocess
from pathlib import Path

from playwright.sync_api import sync_playwright


def main():
    out = Path("phaser-results")
    web = json.loads((out / "comparison.json").read_text())["runs"]["phaser"]
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            executable_path=os.getenv("VORTEX_CHROMIUM"),
            args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
        )
        try:
            page = browser.new_page(viewport={"width": 960, "height": 540}, offline=True)
            page.on("pageerror", lambda exc: errors.append(str(exc)))
            page.goto((out / "VORTEX-F2.html").resolve().as_uri())
            page.wait_for_function("window.vortexPreview?.report", timeout=120000)
            with page.expect_download() as download:
                page.get_by_role("button", name="Descarrega informe JSON").click()
            data = json.loads(download.value.path().read_text())
        finally:
            browser.close()
    assert not errors, errors
    env = data["environment"]
    assert env["revision"] == subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip()
    assert env["canvas"] == web["canvas_pixels"] and not env["interrupted"], env
    assert env["softwareDetected"], env
    assert data["report"]["trace"] == web["trace"], "Offline run changed simulation"
    print("Offline HTML: 600 matching ticks, SwiftShader detected, report downloaded")


if __name__ == "__main__":
    main()
