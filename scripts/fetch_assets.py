#!/usr/bin/env python3
"""Fetch, optimize (via ffmpeg), and manifest-verify all media assets for
《雨夜回信：旧书店的第十七封信》 (Rain and Letters Mystery).

Usage:
    python scripts/fetch_assets.py
"""

from __future__ import annotations

import datetime
import email.utils
import json
import os
import re
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

USER_AGENT = (
    "RainAndLettersMystery/1.0 "
    "(https://github.com/local/rain-and-letters-mystery; offline-solo-story-builder)"
)
MIN_REQUEST_INTERVAL_SEC = 2.0
MAX_RETRIES = 6
MAX_IMAGE_WIDTH = 1600
FALLBACK_FFMPEG = Path(r"D:\AI-Video-Studio\tools\ffmpeg\ffmpeg.exe")

PROJECT_ROOT = Path(__file__).resolve().parent.parent
ASSETS_DIR = PROJECT_ROOT / "assets"
IMAGES_DIR = ASSETS_DIR / "images"
AUDIO_DIR = ASSETS_DIR / "audio"
MANIFEST_PATH = ASSETS_DIR / "manifest.json"

SCRIPT_REFERENCES: list[dict[str, str]] = [
    {
        "title": "《日日是好日》剧本杀无剧透测评与温情治愈叙事参考",
        "url": "https://www.gamersky.com/handbook/202206/1494897.shtml",
        "purpose": "借鉴日常微空间、细碎伏笔与“笑中带泪、非硬煽情”的温情治愈节奏",
    },
    {
        "title": "《告别诗》剧本杀测评与时间线错位情感复盘参考",
        "url": "https://www.gamersky.com/handbook/202208/1510526.shtml",
        "purpose": "借鉴“时间线错位 + 记忆盲区 + 实物信物串联”的迟到和解与复盘结构",
    },
    {
        "title": "《就像风一样》温情亲情向剧本杀实测与情感闭环参考",
        "url": "https://www.sina.cn/news/article/comos_nizputw1635575.html",
        "purpose": "借鉴轻量推理配合高浓度亲情陪伴、释放遗憾的治愈情感落点",
    },
    {
        "title": "Story-to-game (JSON 驱动分支互动叙事结构参考)",
        "url": "https://github.com/Shanyin-ai/Story-to-game",
        "purpose": "参考节点化 JSON/JS 剧情状态流转与分支选项建模",
    },
    {
        "title": "WebGAL (开源网页视觉小说与声画状态切换参考)",
        "url": "https://github.com/OpenWebGAL/WebGAL",
        "purpose": "参考纯前端场景图切换、BGM/音效双通道与逐段文本呈现体验",
    },
    {
        "title": "ai-murder-mystery (开源剧本杀证物线索与阶段推进参考)",
        "url": "https://github.com/ScottishFold007/ai-murder-mystery",
        "purpose": "参考线索收集、阶段推理关卡与全视角复盘的数据抽象",
    },
    {
        "title": "easy-langent (剧本杀背景、人物与线索分层建模参考)",
        "url": "https://github.com/datawhalechina/easy-langent",
        "purpose": "参考人物动机、线索归属与隐藏真相的分层结构设计",
    },
]

ASSET_SPECS: list[dict[str, Any]] = [
    # --- Audio (7 items) ---
    {
        "id": "bgm_gymnopedie",
        "filename": "bgm_gymnopedie.mp3",
        "type": "audio",
        "role": "第1-3幕主钢琴 BGM",
        "sourcePageUrl": "https://commons.wikimedia.org/wiki/File:Gymnopedie_No._1..ogg",
        "directUrl": "https://upload.wikimedia.org/wikipedia/commons/b/b7/Gymnopedie_No._1..ogg",
        "license": "CC0",
        "attribution": "Erik Satie (perf. Teknopazzo)",
        "sourceFormat": "OGG",
    },
    {
        "id": "bgm_chopin_nocturne",
        "filename": "bgm_chopin_nocturne.mp3",
        "type": "audio",
        "role": "第4幕揭秘与结局 BGM",
        "sourcePageUrl": "https://commons.wikimedia.org/wiki/File:Chopin_Nocturne_No._2_in_E_Flat_Major,_Op._9.ogg",
        "directUrl": "https://upload.wikimedia.org/wikipedia/commons/0/04/Chopin_Nocturne_No._2_in_E_Flat_Major%2C_Op._9.ogg",
        "license": "CC0",
        "attribution": "Frédéric Chopin (perf. Peter Johnston)",
        "sourceFormat": "OGG",
    },
    {
        "id": "amb_rain",
        "filename": "amb_rain.mp3",
        "type": "audio",
        "role": "贯穿雨夜的细雨环境底噪",
        "sourcePageUrl": "https://commons.wikimedia.org/wiki/File:Sound_of_rain.ogg",
        "directUrl": "https://upload.wikimedia.org/wikipedia/commons/8/8a/Sound_of_rain.ogg",
        "license": "CC BY-SA 3.0",
        "attribution": "Effib",
        "sourceFormat": "OGG",
    },
    {
        "id": "sfx_clock",
        "filename": "sfx_clock.mp3",
        "type": "audio",
        "role": "检视挂钟/解谜时刻滴答声",
        "sourcePageUrl": "https://commons.wikimedia.org/wiki/File:Clock_ticking.ogg",
        "directUrl": "https://upload.wikimedia.org/wikipedia/commons/5/56/Clock_ticking.ogg",
        "license": "Public Domain",
        "attribution": "natalie",
        "sourceFormat": "OGG",
    },
    {
        "id": "sfx_page_turn",
        "filename": "sfx_page_turn.mp3",
        "type": "audio",
        "role": "翻阅信件/书页/日记声",
        "sourcePageUrl": "https://commons.wikimedia.org/wiki/File:Turning_a_page.ogg",
        "directUrl": "https://upload.wikimedia.org/wikipedia/commons/6/6b/Turning_a_page.ogg",
        "license": "Public Domain",
        "attribution": "planish",
        "sourceFormat": "OGG",
    },
    {
        "id": "sfx_doorbell",
        "filename": "sfx_doorbell.mp3",
        "type": "audio",
        "role": "序幕推开旧书店风铃门声",
        "sourcePageUrl": "https://commons.wikimedia.org/wiki/File:Doorbell-old-tring.ogg",
        "directUrl": "https://upload.wikimedia.org/wikipedia/commons/b/b9/Doorbell-old-tring.ogg",
        "license": "Public Domain",
        "attribution": "Wikimedia Commons contributor",
        "sourceFormat": "OGG",
    },
    {
        "id": "sfx_chime",
        "filename": "sfx_chime.mp3",
        "type": "audio",
        "role": "解开密码锁/真相共振清音（由原 WAV 转码）",
        "sourcePageUrl": "https://commons.wikimedia.org/wiki/File:415061_gsb1039_clock-chime-tubebells-handbells-vibes.wav",
        "directUrl": "https://upload.wikimedia.org/wikipedia/commons/0/01/415061_gsb1039_clock-chime-tubebells-handbells-vibes.wav",
        "license": "CC0",
        "attribution": "gsb1039",
        "sourceFormat": "WAV",
    },
    # --- Images (10 items) ---
    {
        "id": "scene_rain_window",
        "filename": "scene_rain_window.jpg",
        "type": "image",
        "role": "序幕：雨夜窗景",
        "sourcePageUrl": "https://commons.wikimedia.org/wiki/File:Rain_drops_on_a_glass.jpg",
        "directUrl": "https://upload.wikimedia.org/wikipedia/commons/0/04/Rain_drops_on_a_glass.jpg",
        "license": "CC BY-SA 4.0",
        "attribution": "Chinmayee Mishra",
    },
    {
        "id": "scene_cozy_coffee",
        "filename": "scene_cozy_coffee.jpg",
        "type": "image",
        "role": "第一幕：暖光茶桌与台灯",
        "sourcePageUrl": "https://commons.wikimedia.org/wiki/File:Hot_Coffee_on_a_rainy_day_-_Flickr_-_DeaPeaJay.jpg",
        "directUrl": "https://upload.wikimedia.org/wikipedia/commons/8/8d/Hot_Coffee_on_a_rainy_day_-_Flickr_-_DeaPeaJay.jpg",
        "license": "CC BY-SA 2.0",
        "attribution": "DeaPeaJay",
    },
    {
        "id": "scene_bookshop",
        "filename": "scene_bookshop.jpg",
        "type": "image",
        "role": "第二幕：旧书店书架角落",
        "sourcePageUrl": "https://commons.wikimedia.org/wiki/File:Buchladen.jpg",
        "directUrl": "https://upload.wikimedia.org/wikipedia/commons/8/8e/Buchladen.jpg",
        "license": "Public Domain",
        "attribution": "Wikimedia Commons",
    },
    {
        "id": "scene_cosy_night",
        "filename": "scene_cosy_night.jpg",
        "type": "image",
        "role": "第三幕：深夜案头与音乐角",
        "sourcePageUrl": "https://commons.wikimedia.org/wiki/File:Rainy_cosy_night_with_coffee_and_acoustics.jpg",
        "directUrl": "https://upload.wikimedia.org/wikipedia/commons/f/f5/Rainy_cosy_night_with_coffee_and_acoustics.jpg",
        "license": "CC BY-SA 4.0",
        "attribution": "HolyCrocsEmperor",
    },
    {
        "id": "scene_dawn_cleared",
        "filename": "scene_dawn_cleared.jpg",
        "type": "image",
        "role": "第四幕/尾声：雨停后的清晨天光",
        "sourcePageUrl": "https://commons.wikimedia.org/wiki/File:Rain_is_gone_-_Flickr_-_shioshvili.jpg",
        "directUrl": "https://upload.wikimedia.org/wikipedia/commons/b/ba/Rain_is_gone_-_Flickr_-_shioshvili.jpg",
        "license": "CC BY-SA 2.0",
        "attribution": "shioshvili",
    },
    {
        "id": "prop_old_letter",
        "filename": "prop_old_letter.jpg",
        "type": "image",
        "role": "线索：泛黄信封与旧信",
        "sourcePageUrl": "https://commons.wikimedia.org/wiki/File:Old_letter_-_Agadir_1988.jpg",
        "directUrl": "https://upload.wikimedia.org/wikipedia/commons/b/b5/Old_letter_-_Agadir_1988.jpg",
        "license": "Public Domain",
        "attribution": "Unknown author",
    },
    {
        "id": "prop_handwritten_note",
        "filename": "prop_handwritten_note.jpg",
        "type": "image",
        "role": "线索：被揉皱涂改的手写信稿",
        "sourcePageUrl": "https://commons.wikimedia.org/wiki/File:Frances_(Appleton)_Longfellow_to_Emmeline_(Austin)_Wadsworth,_7_July_1839_(c81b1e4a-7b57-40fc-8f34-e467680f28f2).jpg",
        "directUrl": "https://upload.wikimedia.org/wikipedia/commons/7/71/Frances_%28Appleton%29_Longfellow_to_Emmeline_%28Austin%29_Wadsworth%2C_7_July_1839_%28c81b1e4a-7b57-40fc-8f34-e467680f28f2%29.jpg",
        "license": "Public Domain",
        "attribution": "Fanny Longfellow",
    },
    {
        "id": "prop_old_clock",
        "filename": "prop_old_clock.jpg",
        "type": "image",
        "role": "线索：停在 17:40 的老挂钟",
        "sourcePageUrl": "https://commons.wikimedia.org/wiki/File:Old_Clock_Close_Up.jpg",
        "directUrl": "https://upload.wikimedia.org/wikipedia/commons/c/ce/Old_Clock_Close_Up.jpg",
        "license": "CC BY-SA 4.0",
        "attribution": "Illymarry",
    },
    {
        "id": "prop_pressed_flower",
        "filename": "prop_pressed_flower.jpg",
        "type": "image",
        "role": "线索：夹在画册里的压花书签",
        "sourcePageUrl": "https://commons.wikimedia.org/wiki/File:Pressed_flower.jpg",
        "directUrl": "https://upload.wikimedia.org/wikipedia/commons/0/0a/Pressed_flower.jpg",
        "license": "CC BY-SA 4.0",
        "attribution": "Geo_Lightspeed7",
    },
    {
        "id": "prop_antique_key",
        "filename": "prop_antique_key.jpg",
        "type": "image",
        "role": "线索：留给你的黄铜旧钥匙",
        "sourcePageUrl": "https://commons.wikimedia.org/wiki/File:Modern_key_(FindID_777015).jpg",
        "directUrl": "https://upload.wikimedia.org/wikipedia/commons/0/0a/Modern_key_%28FindID_777015%29.jpg",
        "license": "CC BY 2.0",
        "attribution": "West Yorkshire Archaeology Advisory Service",
    },
]


_last_request_monotonic: float | None = None


def configure_utf8_stdio() -> None:
    for stream in (sys.stdout, sys.stderr):
        reconfigure = getattr(stream, "reconfigure", None)
        if callable(reconfigure):
            try:
                reconfigure(encoding="utf-8", errors="replace")
            except Exception:
                pass


def find_ffmpeg() -> Path | None:
    which_ffmpeg = shutil.which("ffmpeg")
    if which_ffmpeg:
        return Path(which_ffmpeg)
    if FALLBACK_FFMPEG.is_file():
        return FALLBACK_FFMPEG
    return None


def find_ffprobe(ffmpeg_path: Path | None) -> Path | None:
    which_probe = shutil.which("ffprobe")
    if which_probe:
        return Path(which_probe)
    if ffmpeg_path is not None:
        candidate = ffmpeg_path.parent / (
            "ffprobe.exe" if os.name == "nt" else "ffprobe"
        )
        if candidate.is_file():
            return candidate
    return None


def parse_retry_after(value: str | None) -> float | None:
    if not value:
        return None
    raw = value.strip()
    if not raw:
        return None
    try:
        seconds = float(raw)
        return max(0.0, seconds)
    except ValueError:
        pass
    try:
        dt = email.utils.parsedate_to_datetime(raw)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=datetime.timezone.utc)
        now = datetime.datetime.now(datetime.timezone.utc)
        return max(0.0, (dt - now).total_seconds())
    except Exception:
        return None


def throttle_wikimedia_request() -> None:
    global _last_request_monotonic
    now = time.monotonic()
    if _last_request_monotonic is not None:
        elapsed = now - _last_request_monotonic
        remaining = MIN_REQUEST_INTERVAL_SEC - elapsed
        if remaining > 0:
            time.sleep(remaining)
    _last_request_monotonic = time.monotonic()


def download_file_with_retry(url: str, dest_tmp: Path) -> int:
    dest_tmp.parent.mkdir(parents=True, exist_ok=True)

    for attempt in range(MAX_RETRIES + 1):
        throttle_wikimedia_request()
        req = urllib.request.Request(
            url,
            headers={"User-Agent": USER_AGENT},
            method="GET",
        )
        try:
            with urllib.request.urlopen(req, timeout=60) as resp:
                if resp.status >= 400:
                    raise urllib.error.HTTPError(
                        url, resp.status, resp.reason, resp.headers, None
                    )
                with open(dest_tmp, "wb") as out_f:
                    shutil.copyfileobj(resp, out_f, length=65536)
            size = dest_tmp.stat().st_size
            if size <= 0:
                raise IOError(f"Downloaded zero bytes from {url}")
            return size
        except urllib.error.HTTPError as exc:
            status = exc.code
            retry_after_header = exc.headers.get("Retry-After") if exc.headers else None
            if status in (429, 500, 502, 503, 504) and attempt < MAX_RETRIES:
                backoff = min(60.0, MIN_REQUEST_INTERVAL_SEC * (2**attempt))
                retry_after = (
                    parse_retry_after(retry_after_header)
                    if status in (429, 503)
                    else None
                )
                wait_sec = max(backoff, retry_after if retry_after is not None else 0.0)
                print(
                    f"[RETRY {attempt + 1}/{MAX_RETRIES}] HTTP {status} for {url}; "
                    f"sleeping {wait_sec:.1f}s (Retry-After={retry_after_header!r})"
                )
                time.sleep(wait_sec)
                continue
            raise
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            if attempt < MAX_RETRIES:
                wait_sec = min(60.0, MIN_REQUEST_INTERVAL_SEC * (2**attempt))
                print(
                    f"[RETRY {attempt + 1}/{MAX_RETRIES}] Network error for {url}: {exc}; "
                    f"sleeping {wait_sec:.1f}s"
                )
                time.sleep(wait_sec)
                continue
            raise

    raise RuntimeError(f"Exhausted retries downloading {url}")


def probe_image_width(
    img_path: Path, ffmpeg_path: Path | None, ffprobe_path: Path | None
) -> int | None:
    if ffprobe_path is not None:
        try:
            proc = subprocess.run(
                [
                    str(ffprobe_path),
                    "-v",
                    "error",
                    "-select_streams",
                    "v:0",
                    "-show_entries",
                    "stream=width",
                    "-of",
                    "csv=p=0",
                    str(img_path),
                ],
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                timeout=30,
            )
            if proc.returncode == 0:
                val = proc.stdout.strip().splitlines()[0].strip()
                if val.isdigit():
                    return int(val)
        except Exception:
            pass

    if ffmpeg_path is not None:
        try:
            proc = subprocess.run(
                [str(ffmpeg_path), "-hide_banner", "-i", str(img_path)],
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
                timeout=30,
            )
            for line in proc.stderr.splitlines():
                if "Video:" in line:
                    m = re.search(r"\b(\d{2,5})x(\d{2,5})\b", line)
                    if m:
                        return int(m.group(1))
        except Exception:
            pass

    return None


def transcode_audio_to_mp3(
    src_path: Path, mp3_path: Path, ffmpeg_path: Path, source_format: str = "OGG"
) -> tuple[bool, str | None]:
    tmp_mp3 = mp3_path.with_name(f"._tmp_{mp3_path.name}")
    if tmp_mp3.exists():
        tmp_mp3.unlink()
    cmd = [
        str(ffmpeg_path),
        "-y",
        "-loglevel",
        "error",
        "-i",
        str(src_path),
        "-vn",
        "-c:a",
        "libmp3lame",
        "-q:a",
        "2",
        str(tmp_mp3),
    ]
    proc = subprocess.run(
        cmd,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=120,
    )
    if proc.returncode != 0 or not tmp_mp3.is_file() or tmp_mp3.stat().st_size <= 0:
        if tmp_mp3.exists():
            tmp_mp3.unlink()
        raise RuntimeError(
            f"ffmpeg {source_format}->MP3 transcode failed (code={proc.returncode}): {proc.stderr.strip()}"
        )
    os.replace(tmp_mp3, mp3_path)
    if src_path.exists():
        src_path.unlink()
    return (
        True,
        f"Transcoded from source {source_format} to MP3 (libmp3lame -q:a 2) via ffmpeg for cross-browser / Safari / iOS compatibility",
    )


def maybe_resize_image(
    img_path: Path, ffmpeg_path: Path | None, ffprobe_path: Path | None
) -> tuple[bool, str | None]:
    if ffmpeg_path is None:
        return False, None

    width = probe_image_width(img_path, ffmpeg_path, ffprobe_path)
    if width is None:
        print(f"[WARN] Could not determine width of {img_path.name}; keeping original.")
        return False, None

    if width <= MAX_IMAGE_WIDTH:
        return False, None

    tmp_resized = img_path.with_suffix(".resized.tmp.jpg")
    if tmp_resized.exists():
        tmp_resized.unlink()

    cmd = [
        str(ffmpeg_path),
        "-y",
        "-loglevel",
        "error",
        "-i",
        str(img_path),
        "-vf",
        f"scale='min({MAX_IMAGE_WIDTH},iw)':-1",
        "-q:v",
        "3",
        str(tmp_resized),
    ]
    proc = subprocess.run(
        cmd,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=120,
    )
    if proc.returncode != 0 or not tmp_resized.is_file() or tmp_resized.stat().st_size <= 0:
        if tmp_resized.exists():
            tmp_resized.unlink()
        print(
            f"[WARN] ffmpeg resize failed for {img_path.name} ({proc.stderr.strip()}); keeping original."
        )
        return False, None

    new_width = probe_image_width(tmp_resized, ffmpeg_path, ffprobe_path)
    os.replace(tmp_resized, img_path)
    return (
        True,
        f"Resized proportionally from {width}px to {new_width or '<=1600'}px wide JPEG (-q:v 3) via ffmpeg",
    )


def load_existing_manifest() -> dict[str, dict[str, Any]]:
    if not MANIFEST_PATH.is_file():
        return {}
    try:
        data = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
        items = data.get("assets", [])
        return {
            item["id"]: item
            for item in items
            if isinstance(item, dict) and isinstance(item.get("id"), str)
        }
    except Exception:
        return {}


def main() -> int:
    configure_utf8_stdio()
    IMAGES_DIR.mkdir(parents=True, exist_ok=True)
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)

    ffmpeg_path = find_ffmpeg()
    ffprobe_path = find_ffprobe(ffmpeg_path)
    if ffmpeg_path is None:
        print(
            "[WARN] ffmpeg not found in PATH or at "
            f"{FALLBACK_FFMPEG}. Transcoding/resizing will be skipped."
        )
    else:
        print(f"[INFO] Using ffmpeg: {ffmpeg_path}")

    existing_manifest = load_existing_manifest()
    manifest_assets: list[dict[str, Any]] = []

    for spec in ASSET_SPECS:
        asset_id: str = spec["id"]
        asset_type: str = spec["type"]
        filename: str = spec["filename"]
        target_dir = AUDIO_DIR if asset_type == "audio" else IMAGES_DIR
        target_path = target_dir / filename
        rel_local_path = f"./assets/{'audio' if asset_type == 'audio' else 'images'}/{filename}"

        modified = False
        modification_note: str | None = None

        if target_path.is_file() and target_path.stat().st_size > 0:
            size_bytes = target_path.stat().st_size
            prev = existing_manifest.get(asset_id)
            if prev and prev.get("bytes") == size_bytes:
                modified = bool(prev.get("modified", False))
                modification_note = prev.get("modificationNote")
            elif asset_type == "audio":
                src_fmt = spec.get("sourceFormat", "OGG")
                modified = True
                modification_note = (
                    f"Transcoded from source {src_fmt} to MP3 (libmp3lame -q:a 2) via ffmpeg for cross-browser / Safari / iOS compatibility"
                )
            print(f"[SKIP] {rel_local_path} already exists ({size_bytes} bytes)")
        else:
            if asset_type == "audio":
                if ffmpeg_path is None:
                    print(
                        f"[WARN] Skipping audio->MP3 transcode for {filename} because ffmpeg is missing."
                    )
                    raise RuntimeError(
                        f"Cannot produce {filename} without ffmpeg."
                    )
                src_fmt = spec.get("sourceFormat", "OGG")
                tmp_src = target_dir / f"_tmp_{asset_id}.{src_fmt.lower()}"
                print(f"[GET ] {spec['directUrl']} -> temp {src_fmt} for {rel_local_path}")
                download_file_with_retry(spec["directUrl"], tmp_src)
                modified, modification_note = transcode_audio_to_mp3(
                    tmp_src, target_path, ffmpeg_path, src_fmt
                )
                size_bytes = target_path.stat().st_size
                print(f"[DONE] Transcoded {rel_local_path} ({size_bytes} bytes)")
            else:
                tmp_part = target_path.with_name(f"._tmp_{filename}")
                print(f"[GET ] {spec['directUrl']} -> {rel_local_path}")
                download_file_with_retry(spec["directUrl"], tmp_part)
                os.replace(tmp_part, target_path)
                if asset_type == "image":
                    modified, modification_note = maybe_resize_image(
                        target_path, ffmpeg_path, ffprobe_path
                    )
                size_bytes = target_path.stat().st_size
                print(
                    f"[DONE] Saved {rel_local_path} ({size_bytes} bytes, modified={modified})"
                )

        if not target_path.is_file() or target_path.stat().st_size <= 0:
            raise RuntimeError(f"Asset verification failed for {target_path}")

        manifest_assets.append(
            {
                "id": asset_id,
                "localPath": rel_local_path,
                "type": asset_type,
                "bytes": target_path.stat().st_size,
                "sourcePageUrl": spec["sourcePageUrl"],
                "directUrl": spec["directUrl"],
                "license": spec["license"],
                "attribution": spec["attribution"],
                "modified": modified,
                "modificationNote": modification_note,
            }
        )

    manifest_payload = {
        "schemaVersion": 1,
        "scriptReferences": SCRIPT_REFERENCES,
        "assets": manifest_assets,
    }
    MANIFEST_PATH.write_text(
        json.dumps(manifest_payload, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    img_count = sum(1 for a in manifest_assets if a["type"] == "image")
    aud_count = sum(1 for a in manifest_assets if a["type"] == "audio")
    total_bytes = sum(a["bytes"] for a in manifest_assets)
    print(
        f"\n[OK] Verified {img_count} images + {aud_count} audio files "
        f"({total_bytes:,} bytes total). Manifest written to {MANIFEST_PATH}"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
