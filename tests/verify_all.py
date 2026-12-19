#!/usr/bin/env python3
"""
End-to-end verification suite for 《雨夜回信：旧书店的第十七封信》.

Covers:
1. Static & asset integrity (assets/manifest.json, src/data/*.js references, SOURCES.md, README.md,
   start.bat, server.mjs, package.json, index.html, zero external URLs in runtime code).
2. Isolated HTTP server lifecycle (node server.mjs on ephemeral free port), 200 OK on / and
   all 17 assets, Range 206 Partial Content on audio, path traversal protection.
3. Full Playwright browser E2E playthrough (Flow A + Flow B + fault tolerance + XSS safety +
   clue drawer flip + audio/image health + mute + localStorage reload persistence + restart).
"""

from __future__ import annotations

import json
import os
import re
import socket
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

from playwright.sync_api import Page, sync_playwright


PROJECT_ROOT = Path(__file__).resolve().parent.parent
MANIFEST_PATH = PROJECT_ROOT / "assets" / "manifest.json"
CHROME_PATH = Path(r"C:\Program Files\Google\Chrome\Application\chrome.exe")
EDGE_PATH = Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe")


def log_step(msg: str) -> None:
    print(f"[verify] {msg}", flush=True)


def find_free_port(preferred: int = 4179) -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        try:
            s.bind(("127.0.0.1", preferred))
            return preferred
        except OSError:
            pass
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


def verify_static_and_assets() -> dict:
    log_step("1/3 Running static & asset integrity checks...")

    required_files = [
        "index.html",
        "package.json",
        "server.mjs",
        "start.bat",
        "README.md",
        "SOURCES.md",
        "assets/manifest.json",
    ]
    for rel in required_files:
        fp = PROJECT_ROOT / rel
        if not fp.is_file() or fp.stat().st_size <= 0:
            raise AssertionError(f"Missing or empty required project file: {fp}")

    start_bat_text = (PROJECT_ROOT / "start.bat").read_text(encoding="utf-8")
    if "chcp 65001" not in start_bat_text.lower():
        raise AssertionError("start.bat must set chcp 65001")
    if "server.mjs" not in start_bat_text:
        raise AssertionError("start.bat must launch server.mjs")

    readme_text = (PROJECT_ROOT / "README.md").read_text(encoding="utf-8")
    if len(readme_text.strip()) < 100 or "start.bat" not in readme_text:
        raise AssertionError("README.md is incomplete or missing start.bat instructions")

    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    if manifest.get("schemaVersion") != 1:
        raise AssertionError(f"Invalid manifest schemaVersion: {manifest.get('schemaVersion')}")

    script_refs = manifest.get("scriptReferences")
    if not isinstance(script_refs, list) or len(script_refs) == 0:
        raise AssertionError("manifest.json scriptReferences must be a non-empty list")

    assets = manifest.get("assets")
    if not isinstance(assets, list) or len(assets) != 17:
        raise AssertionError(f"Expected 17 assets in manifest.json, got {len(assets) if isinstance(assets, list) else type(assets)}")

    image_count = 0
    audio_count = 0
    for item in assets:
        local_path = item.get("localPath", "")
        if not local_path.startswith("./assets/"):
            raise AssertionError(f"Asset localPath must start with ./assets/: {local_path}")
        disk_path = (PROJECT_ROOT / local_path.removeprefix("./")).resolve()
        if not disk_path.is_file():
            raise AssertionError(f"Manifest asset missing on disk: {disk_path}")
        disk_size = disk_path.stat().st_size
        if disk_size <= 0:
            raise AssertionError(f"Manifest asset is empty (0 bytes): {disk_path}")
        if item.get("bytes") != disk_size:
            raise AssertionError(
                f"Manifest bytes mismatch for {local_path}: manifest={item.get('bytes')} vs disk={disk_size}"
            )
        if item.get("type") == "image":
            image_count += 1
        elif item.get("type") == "audio":
            audio_count += 1
        else:
            raise AssertionError(f"Unknown asset type in manifest: {item.get('type')}")

    if image_count != 10 or audio_count != 7:
        raise AssertionError(f"Expected 10 images + 7 audio assets, got {image_count} + {audio_count}")

    # Verify SOURCES.md covers script references & all 17 assets
    sources_text = (PROJECT_ROOT / "SOURCES.md").read_text(encoding="utf-8")
    for ref in script_refs:
        if ref.get("url") and ref["url"] not in sources_text:
            raise AssertionError(f"SOURCES.md missing script reference URL: {ref['url']}")
    for item in assets:
        for field in ("id", "localPath", "license", "attribution", "directUrl"):
            val = item.get(field)
            if val and val not in sources_text:
                raise AssertionError(f"SOURCES.md missing {field}={val} for asset {item.get('id')}")

    # Scan src/data/*.js for all ./assets/... references
    data_files = sorted((PROJECT_ROOT / "src" / "data").glob("*.js"))
    if len(data_files) < 4:
        raise AssertionError("Expected all 4 data modules under src/data/*.js")

    asset_ref_pattern = re.compile(r"['\"`]\./assets/[^'\"`\s]+['\"`]")
    found_refs: set[str] = set()
    for df in data_files:
        content = df.read_text(encoding="utf-8")
        for match in asset_ref_pattern.findall(content):
            rel = match[1:-1]
            found_refs.add(rel)
            fp = (PROJECT_ROOT / rel.removeprefix("./")).resolve()
            if not fp.is_file() or fp.stat().st_size <= 0:
                raise AssertionError(f"Broken asset reference {rel} in {df}")

        # Also validate sfx: 'name' references map to existing ./assets/audio/sfx_<name>.mp3
        for sfx_match in re.findall(r"sfx:\s*['\"]([a-zA-Z0-9_]+)['\"]", content):
            sfx_path = PROJECT_ROOT / "assets" / "audio" / f"sfx_{sfx_match}.mp3"
            if not sfx_path.is_file() or sfx_path.stat().st_size <= 0:
                raise AssertionError(f"Missing sfx audio file for sfx='{sfx_match}' in {df}: {sfx_path}")

    if not found_refs:
        raise AssertionError("Expected ./assets/... references in src/data/*.js, found none")

    # Offline independence: zero http:// or https:// URLs in index.html or src/
    runtime_files = [PROJECT_ROOT / "index.html", *(PROJECT_ROOT / "src").rglob("*.js"), *(PROJECT_ROOT / "src").rglob("*.css")]
    url_re = re.compile(r"https?://", re.IGNORECASE)
    for rf in runtime_files:
        text = rf.read_text(encoding="utf-8")
        if url_re.search(text):
            raise AssertionError(f"External http(s) URL found in runtime file {rf}")

    log_step(f"Static checks passed: 17 assets verified, {len(found_refs)} data asset refs valid, zero external URLs.")
    return manifest


def wait_for_server(base_url: str, proc: subprocess.Popen, timeout_s: float = 10.0) -> None:
    deadline = time.monotonic() + timeout_s
    while time.monotonic() < deadline:
        if proc.poll() is not None:
            out, err = proc.communicate(timeout=1)
            raise RuntimeError(f"server.mjs exited prematurely ({proc.returncode}): {out} {err}")
        try:
            with urllib.request.urlopen(f"{base_url}/", timeout=1.0) as resp:
                if resp.status == 200:
                    return
        except Exception:
            time.sleep(0.15)
    raise TimeoutError(f"Timed out waiting for server at {base_url}")


def verify_http_endpoints(base_url: str, manifest: dict) -> None:
    log_step("2/3 Verifying HTTP 200 on /, all 17 assets, Range 206 on audio, and path traversal guard...")

    with urllib.request.urlopen(f"{base_url}/", timeout=5.0) as resp:
        assert resp.status == 200, f"Expected 200 on /, got {resp.status}"
        body = resp.read().decode("utf-8")
        assert "雨夜回信" in body

    for item in manifest["assets"]:
        rel_url = item["localPath"].lstrip(".")
        url = f"{base_url}{rel_url}"
        req = urllib.request.Request(url, method="GET")
        with urllib.request.urlopen(req, timeout=10.0) as resp:
            assert resp.status == 200, f"Expected 200 for {url}, got {resp.status}"
            data = resp.read()
            assert len(data) == item["bytes"] and len(data) > 0, (
                f"HTTP body size mismatch for {url}: {len(data)} != {item['bytes']}"
            )
            assert resp.headers.get("Accept-Ranges") == "bytes", f"Missing Accept-Ranges: bytes on {url}"

        if item["type"] == "audio":
            range_req = urllib.request.Request(url, headers={"Range": "bytes=0-63"}, method="GET")
            with urllib.request.urlopen(range_req, timeout=10.0) as resp:
                assert resp.status == 206, f"Expected 206 Partial Content for {url}, got {resp.status}"
                chunk = resp.read()
                assert len(chunk) == 64, f"Expected 64 bytes for Range bytes=0-63 on {url}, got {len(chunk)}"
                content_range = resp.headers.get("Content-Range", "")
                assert content_range.startswith(f"bytes 0-63/{item['bytes']}"), (
                    f"Unexpected Content-Range on {url}: {content_range}"
                )

    # Path traversal check (use raw socket / non-normalizing urllib path)
    traversal_req = urllib.request.Request(f"{base_url}/%2e%2e/package.json", method="GET")
    try:
        with urllib.request.urlopen(traversal_req, timeout=5.0) as resp:
            raise AssertionError(f"Path traversal unexpectedly succeeded with status {resp.status}")
    except urllib.error.HTTPError as e:
        assert e.code in (400, 403, 404), f"Unexpected status on traversal check: {e.code}"

    log_step("HTTP endpoint & Range 206 checks passed.")


def resolve_browser_executable() -> Path:
    if CHROME_PATH.is_file():
        return CHROME_PATH
    if EDGE_PATH.is_file():
        return EDGE_PATH
    raise FileNotFoundError(f"Neither Chrome ({CHROME_PATH}) nor Edge ({EDGE_PATH}) was found.")


def assert_media_health(page: Page, context_label: str) -> None:
    page.wait_for_function(
        """() => {
          for (const img of document.querySelectorAll('img')) {
            const style = window.getComputedStyle(img);
            const isVisible = !img.closest('[hidden]') && style.display !== 'none' && style.visibility !== 'hidden';
            if (isVisible && img.getAttribute('src') && !img.complete) {
              return false;
            }
          }
          return true;
        }""",
        timeout=5000,
    )
    img_issues = page.evaluate(
        """() => {
          const issues = [];
          for (const img of document.querySelectorAll('img')) {
            const style = window.getComputedStyle(img);
            const isVisible = !img.closest('[hidden]') && style.display !== 'none' && style.visibility !== 'hidden';
            if (!isVisible) continue;
            if (!img.complete || img.naturalWidth <= 0) {
              issues.push({
                id: img.id || null,
                testid: img.dataset?.testid || null,
                src: img.getAttribute('src'),
                complete: img.complete,
                naturalWidth: img.naturalWidth
              });
            }
          }
          return issues;
        }"""
    )
    if img_issues:
        raise AssertionError(f"[{context_label}] Visible broken <img> elements: {img_issues}")

    audio_issues = page.evaluate(
        """() => {
          const issues = [];
          for (const audio of document.querySelectorAll('audio')) {
            const srcAttr = audio.getAttribute('src');
            if (srcAttr === '') {
              issues.push({ id: audio.id, reason: 'empty src attribute' });
            }
            if (audio.error !== null) {
              issues.push({ id: audio.id, reason: 'media error', code: audio.error.code });
            }
          }
          return issues;
        }"""
    )
    if audio_issues:
        raise AssertionError(f"[{context_label}] <audio> channel issues: {audio_issues}")


def assert_all_audio_muted(page: Page, expected_muted: bool, context_label: str) -> None:
    states = page.evaluate(
        """() => Array.from(document.querySelectorAll('audio')).map(a => ({
          id: a.id,
          muted: a.muted,
          paused: a.paused
        }))"""
    )
    for st in states:
        if st["muted"] != expected_muted:
            raise AssertionError(f"[{context_label}] Audio channel {st['id']} muted={st['muted']}, expected {expected_muted}")
        if expected_muted and not st["paused"]:
            raise AssertionError(f"[{context_label}] Audio channel {st['id']} should be paused when muted")


def reorder_timeline_to(page: Page, target_order: list[str]) -> None:
    time_labels = {
        "tl_1_clinic": "16:55",
        "tl_2_slip_out": "约 17:15",
        "tl_3_collapse": "约 17:30",
        "tl_4_stop_clock": "当夜回店后",
    }
    for target_idx, item_id in enumerate(target_order):
        while True:
            current_order = page.evaluate(
                """() => Array.from(document.querySelectorAll('[data-timeline-id]')).map(el => el.dataset.timelineId)"""
            )
            cur_idx = current_order.index(item_id)
            if cur_idx == target_idx:
                break
            label = time_labels[item_id]
            if cur_idx > target_idx:
                page.get_by_role("button", name=f"上移 {label}").click()
            else:
                page.get_by_role("button", name=f"下移 {label}").click()

    final_order = page.evaluate(
        """() => Array.from(document.querySelectorAll('[data-timeline-id]')).map(el => el.dataset.timelineId)"""
    )
    if final_order != target_order:
        raise AssertionError(f"Timeline reorder failed: got {final_order}, expected {target_order}")


def run_browser_e2e(base_url: str, manifest: dict) -> None:
    log_step("3/3 Running Playwright full E2E playthrough (Flow A + Flow B + fault tolerance + persistence)...")
    browser_exe = resolve_browser_executable()

    console_errors: list[str] = []
    page_errors: list[str] = []
    bad_responses: list[str] = []

    with sync_playwright() as p:
        browser = p.chromium.launch(executable_path=str(browser_exe), headless=True)
        context = browser.new_context(viewport={"width": 1366, "height": 900})
        page = context.new_page()

        page.on(
            "console",
            lambda msg: console_errors.append(msg.text) if msg.type == "error" else None,
        )
        page.on("pageerror", lambda exc: page_errors.append(str(exc)))
        page.on(
            "response",
            lambda res: bad_responses.append(f"{res.status} {res.url}") if res.status >= 400 else None,
        )

        page.goto(base_url, wait_until="networkidle")

        # --- Title Screen & Sources Modal ---
        title_screen = page.get_by_test_id("title-screen")
        assert title_screen.is_visible(), "Title screen should be visible"
        assert page.get_by_test_id("btn-continue").is_hidden(), "btn-continue should be hidden with fresh storage"
        assert_media_health(page, "title-screen")

        page.get_by_test_id("btn-sources-info").click()
        sources_modal = page.get_by_test_id("sources-modal")
        assert sources_modal.is_visible(), "sources-modal should open"
        sources_modal.get_by_text("17 项").wait_for(state="visible", timeout=5000)
        modal_text = sources_modal.inner_text()
        assert "17 项" in modal_text, "sources-modal should render all 17 manifest assets"
        for item in manifest["assets"]:
            assert item["id"] in modal_text, f"sources-modal missing asset {item['id']}"
        page.get_by_test_id("btn-close-sources").click()
        assert sources_modal.is_hidden(), "sources-modal should close"

        # --- Prologue ---
        page.get_by_test_id("btn-start").click()
        assert title_screen.is_hidden(), "title-screen should hide after starting"
        assert "序幕" in page.get_by_test_id("hud-act").inner_text()
        assert len(page.get_by_test_id("narrative-box").inner_text().strip()) > 20
        assert page.locator("#clue-count-badge").inner_text().strip() == "1"
        assert_media_health(page, "prologue")

        page.get_by_test_id("choice-choice_nostalgic").click()

        # --- Act 1: Hotspots gating + Clue Drawer & Flip ---
        assert "第一幕" in page.get_by_test_id("hud-act").inner_text()
        assert_media_health(page, "act1_study_desk")

        btn_next = page.get_by_test_id("btn-next")
        assert btn_next.is_disabled(), "btn-next must be disabled before inspecting hotspots"

        page.get_by_test_id("hotspot-hs_clock").click()
        reaction_el = page.locator("#hotspot-reaction")
        assert reaction_el.is_visible() and "17:40" in reaction_el.inner_text()
        assert btn_next.is_disabled(), "btn-next must remain disabled after inspecting only 1 of 2 hotspots"

        page.get_by_test_id("hotspot-hs_draft_letter").click()
        assert reaction_el.is_visible() and "千万别告诉小栀" in reaction_el.inner_text()
        assert "第一幕" in page.get_by_test_id("hud-act").inner_text(), "Must NOT auto-advance after last hotspot"
        assert btn_next.is_enabled(), "btn-next must unlock after all Act 1 hotspots are inspected"

        # Clue drawer & flip test
        page.get_by_test_id("btn-clue-drawer").click()
        clue_drawer = page.get_by_test_id("clue-drawer")
        assert clue_drawer.is_visible(), "clue-drawer should open"
        page.get_by_test_id("clue-card-c3_draft_letter").click()
        clue_detail = page.get_by_test_id("clue-detail")
        assert clue_detail.is_visible(), "clue-detail should open"
        assert_media_health(page, "clue-detail-c3")

        hidden_note = page.get_by_test_id("clue-hidden-note")
        assert hidden_note.is_hidden(), "clue-hidden-note should start hidden before flipping"
        page.get_by_test_id("btn-flip-clue").click()
        assert hidden_note.is_visible(), "clue-hidden-note should be visible after flipping"
        assert "医院" in hidden_note.inner_text(), "clue-hidden-note should show hidden clue text"

        page.locator("#btn-close-detail").click()
        assert clue_detail.is_hidden(), "clue-detail should close"
        page.get_by_test_id("btn-close-drawer").click()
        assert clue_drawer.is_hidden(), "clue-drawer should close"

        btn_next.click()

        # --- Act 2: 4 Hotspots & Timeline Puzzle ---
        assert "第二幕" in page.get_by_test_id("hud-act").inner_text()
        assert_media_health(page, "act2_bookshelf")

        for hs_id in ("hs_pressed_flower", "hs_clinic_receipt", "hs_train_ticket", "hs_remittance_slip"):
            page.get_by_test_id(f"hotspot-{hs_id}").click()
            assert reaction_el.is_visible() and len(reaction_el.inner_text().strip()) > 10

        assert page.locator("#clue-count-badge").inner_text().strip() == "7"
        timeline_puzzle = page.get_by_test_id("timeline-puzzle")
        assert timeline_puzzle.is_visible(), "timeline-puzzle should mount after all Act 2 hotspots are inspected"

        # Fault tolerance: submit initial wrong order
        page.get_by_test_id("btn-submit-timeline").click()
        feedback = page.get_by_test_id("puzzle-feedback")
        assert feedback.is_visible() and "16:55" in feedback.inner_text(), "Wrong timeline order should show gentle hint"

        # Reorder to correct chronological order
        reorder_timeline_to(
            page,
            ["tl_1_clinic", "tl_2_slip_out", "tl_3_collapse", "tl_4_stop_clock"],
        )
        page.get_by_test_id("btn-submit-timeline").click()
        assert feedback.is_visible() and "17:40" in feedback.inner_text()
        page.get_by_test_id("btn-next").click()

        # --- Act 3: Pairing Puzzle (Q1 -> Q2) & Passcode Lock ---
        assert "第三幕" in page.get_by_test_id("hud-act").inner_text()
        assert_media_health(page, "act3_woodbox")
        pairing_puzzle = page.get_by_test_id("pairing-puzzle")
        assert pairing_puzzle.is_visible()
        assert "第一问" in pairing_puzzle.inner_text()

        # Intentionally wrong pair on Q1
        page.get_by_test_id("pair-clue-c1_brass_key").click()
        page.get_by_test_id("pair-clue-c2_stopped_clock").click()
        page.get_by_test_id("btn-submit-pairing").click()
        assert page.get_by_test_id("puzzle-feedback").is_visible(), "Wrong pairing should show gentle hint"

        # Deselect wrong pair & select correct Q1 pair
        page.get_by_test_id("pair-clue-c1_brass_key").click()
        page.get_by_test_id("pair-clue-c2_stopped_clock").click()
        page.get_by_test_id("pair-clue-c5_clinic_receipt").click()
        page.get_by_test_id("pair-clue-c6_train_ticket").click()
        page.get_by_test_id("btn-submit-pairing").click()

        next_q_btn = page.get_by_test_id("btn-next-question")
        assert next_q_btn.is_visible(), "btn-next-question should appear after Q1 is solved"
        assert "17:40" in page.get_by_test_id("puzzle-feedback").inner_text()
        next_q_btn.click()

        # Q2
        assert "第二问" in pairing_puzzle.inner_text()
        page.get_by_test_id("pair-clue-c3_draft_letter").click()
        page.get_by_test_id("pair-clue-c7_remittance_slip").click()
        page.get_by_test_id("btn-submit-pairing").click()
        assert "¥18,600" in page.get_by_test_id("puzzle-feedback").inner_text()
        page.get_by_test_id("btn-next").click()

        # Passcode Lock
        passcode_puzzle = page.get_by_test_id("passcode-puzzle")
        assert passcode_puzzle.is_visible()
        assert_media_health(page, "act3_lock")

        page.get_by_test_id("input-passcode").fill("0000")
        page.get_by_test_id("btn-submit-passcode").click()
        assert page.get_by_test_id("puzzle-feedback").is_visible(), "Wrong passcode should show gentle hint"

        page.get_by_test_id("btn-passcode-hint").click()
        assert "五点四十分" in page.get_by_test_id("puzzle-feedback").inner_text()

        page.get_by_test_id("input-passcode").fill("1740")
        page.get_by_test_id("btn-submit-passcode").click()
        assert page.locator("#clue-count-badge").inner_text().strip() == "8", "Solving passcode must unlock c8_final_diary"
        page.get_by_test_id("btn-next").click()

        # --- Act 4: Reply Ritual & Ending A (Flow A) ---
        assert "第四幕" in page.get_by_test_id("hud-act").inner_text()
        assert_media_health(page, "act4_seventeenth_letter")
        reply_ritual = page.get_by_test_id("reply-ritual")
        assert reply_ritual.is_visible()

        # Empty reply validation
        page.get_by_test_id("btn-submit-reply").click()
        assert page.get_by_test_id("puzzle-feedback").is_visible(), "Empty reply must show gentle validation hint"

        # Select preset + custom XSS-safe note
        custom_note = "周叔，那场雨停了 <script>window.__xssTriggered=true</script> 我们去看花。"
        page.get_by_test_id("preset-preset_forgive").click()
        page.get_by_test_id("input-custom-reply").fill(custom_note)
        page.get_by_test_id("btn-submit-reply").click()

        # Final Choice -> Ending A
        assert_media_health(page, "act4_final_choice")
        page.get_by_test_id("choice-choice_ending_return").click()

        ending_screen = page.get_by_test_id("ending-screen")
        assert ending_screen.is_visible()
        assert "晴窗之约" in ending_screen.inner_text()
        keepsake = page.get_by_test_id("keepsake-card")
        assert keepsake.is_visible()
        keepsake_text = keepsake.inner_text()
        assert custom_note in keepsake_text, "Custom note should be rendered safely as literal text"
        assert "谢谢你替我撑了这么久的伞" in keepsake_text
        assert page.evaluate("() => window.__xssTriggered === true") is False, "XSS script must NOT execute"
        assert keepsake.locator("script").count() == 0, "No <script> element may be injected into keepsake-card"

        debrief = page.get_by_test_id("debrief-panel")
        assert debrief.is_visible()
        debrief_text = debrief.inner_text()
        for clue_title in (
            "旧黄铜钥匙",
            "停在 17:40 的老挂钟",
            "被揉皱涂改的草稿信",
            "百日草压花书签",
            "褪色眼科急诊门诊单",
            "17:40 短途送站退票底单",
            "匿名助学汇款单与藏书转让收据",
            "十六封未寄信与第十七封信",
        ):
            assert clue_title in debrief_text, f"Debrief panel missing clue {clue_title}"
        assert_media_health(page, "ending-A")

        # --- Flow B: Revisit Choice -> Ending B, Mute, Reload Persistence, Restart ---
        page.get_by_test_id("btn-revisit-choice").click()
        assert ending_screen.is_hidden(), "ending-screen should hide on revisit choice"
        assert page.get_by_test_id("choice-choice_ending_journey").is_visible()

        page.get_by_test_id("choice-choice_ending_journey").click()
        assert ending_screen.is_visible()
        ending_b_text = ending_screen.inner_text()
        assert "带着那束光远行" in ending_b_text
        assert "晴窗之约" not in ending_b_text
        assert "已解锁结局：2 / 2" in page.get_by_test_id("keepsake-card").inner_text()
        assert page.get_by_test_id("debrief-panel").is_visible()
        assert_media_health(page, "ending-B")

        # Mute toggle & verification
        audio_btn = page.get_by_test_id("btn-audio-toggle")
        assert audio_btn.get_attribute("aria-pressed") == "false"
        audio_btn.click()
        assert audio_btn.get_attribute("aria-pressed") == "true"
        assert_all_audio_muted(page, True, "after-mute-click")

        # Reload persistence
        page.reload(wait_until="networkidle")
        assert title_screen.is_visible(), "Reload should land on title screen"
        continue_btn = page.get_by_test_id("btn-continue")
        assert continue_btn.is_visible(), "btn-continue should appear after reload with saved state"
        continue_btn.click()

        assert title_screen.is_hidden()
        assert ending_screen.is_visible(), "Continue should restore Ending B"
        assert "带着那束光远行" in ending_screen.inner_text()
        assert custom_note in page.get_by_test_id("keepsake-card").inner_text()
        assert page.locator("#clue-count-badge").inner_text().strip() == "8"
        assert page.get_by_test_id("btn-audio-toggle").get_attribute("aria-pressed") == "true"
        assert_all_audio_muted(page, True, "after-reload-continue")
        assert_media_health(page, "after-reload-continue")

        # Restart flow
        page.get_by_test_id("btn-restart").click()
        restart_modal = page.get_by_test_id("restart-modal")
        assert restart_modal.is_visible()
        page.get_by_test_id("btn-confirm-restart").click()
        assert restart_modal.is_hidden()
        assert title_screen.is_visible()
        assert page.get_by_test_id("btn-continue").is_hidden(), "btn-continue should be hidden after confirmed restart"
        assert_media_health(page, "after-restart")

        browser.close()

    if console_errors or page_errors or bad_responses:
        details = []
        if console_errors:
            details.append(f"console.error ({len(console_errors)}): {console_errors}")
        if page_errors:
            details.append(f"pageerror ({len(page_errors)}): {page_errors}")
        if bad_responses:
            details.append(f"HTTP >= 400 ({len(bad_responses)}): {bad_responses}")
        raise AssertionError("Browser runtime errors detected:\n" + "\n".join(details))

    log_step("Playwright E2E passed with 0 console.error, 0 pageerror, 0 HTTP >= 400.")


def main() -> int:
    manifest = verify_static_and_assets()
    port = find_free_port(4179)
    base_url = f"http://127.0.0.1:{port}"
    env = os.environ.copy()
    env["PORT"] = str(port)

    log_step(f"Starting isolated server at {base_url}...")
    proc = subprocess.Popen(
        ["node", "server.mjs"],
        cwd=str(PROJECT_ROOT),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
        errors="replace",
    )

    try:
        wait_for_server(base_url, proc)
        verify_http_endpoints(base_url, manifest)
        run_browser_e2e(base_url, manifest)
    finally:
        if proc.poll() is None:
            proc.terminate()
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.wait(timeout=5)
        log_step("Isolated server stopped cleanly.")

    print("[verify] ALL CHECKS PASSED SUCCESSFULLY.", flush=True)
    return 0


if __name__ == "__main__":
    sys.exit(main())
