#!/usr/bin/env python3
"""
Local Neural Thai Voice Server (edge-tts) for เตี๋ยวเรือโกบอยด์ · สาขา 13 สันทราย.

Binds strictly to 127.0.0.1 (port 5050 by default, override with VOICE_SERVER_PORT).
Endpoints:
  GET  /health  -> Server health & supported neural voices
  POST /tts     -> Synthesize MP3 audio via Microsoft Edge Neural TTS
"""

import asyncio
from collections import OrderedDict
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
import re
import sys
import threading
from urllib.parse import urlparse

import edge_tts

# Ensure UTF-8 stdout/stderr on Windows so Thai logs never raise encoding errors.
for stream_name in ("stdout", "stderr"):
    stream = getattr(sys, stream_name, None)
    if stream is not None and hasattr(stream, "reconfigure"):
        try:
            stream.reconfigure(encoding="utf-8", errors="replace")
        except Exception:
            pass

HOST = "127.0.0.1"
PORT = int(os.environ.get("VOICE_SERVER_PORT", "5050"))
DEFAULT_VOICE = "th-TH-PremwadeeNeural"
SUPPORTED_VOICES = [
    "th-TH-PremwadeeNeural",
    "th-TH-NiwatNeural",
    "en-US-AvaNeural",
    "zh-CN-XiaoxiaoNeural",
]
VOICE_NAME_RE = re.compile(r"^[a-z]{2}-[A-Z]{2}-[A-Za-z0-9]+Neural$")
MAX_TEXT_LENGTH = 1500
MAX_CACHE_ITEMS = 50
MAX_BODY_BYTES = 64 * 1024

_cache: OrderedDict[tuple[str, str, str, str], bytes] = OrderedDict()
_cache_lock = threading.Lock()


def clamp_float(value, fallback: float, min_val: float, max_val: float) -> float:
    if value is None or isinstance(value, bool):
        return fallback
    try:
        num = float(value)
    except (TypeError, ValueError):
        return fallback
    if num != num:  # NaN check
        return fallback
    return max(min_val, min(max_val, num))


def format_rate_percent(rate: float) -> str:
    return f"{round((rate - 1.0) * 100):+d}%"


def format_pitch_hz(pitch: float) -> str:
    return f"{round((pitch - 1.0) * 50):+d}Hz"


def cache_get(key: tuple[str, str, str, str]) -> bytes | None:
    with _cache_lock:
        if key not in _cache:
            return None
        _cache.move_to_end(key)
        return _cache[key]


def cache_put(key: tuple[str, str, str, str], audio: bytes) -> None:
    with _cache_lock:
        if key in _cache:
            _cache.move_to_end(key)
        _cache[key] = audio
        while len(_cache) > MAX_CACHE_ITEMS:
            _cache.popitem(last=False)


async def _synthesize_once(text: str, voice: str, rate_str: str, pitch_str: str) -> bytes:
    communicate = edge_tts.Communicate(text, voice, rate=rate_str, pitch=pitch_str)
    chunks: list[bytes] = []
    async for message in communicate.stream():
        if message.get("type") == "audio":
            data = message.get("data")
            if data:
                chunks.append(data)
    audio = b"".join(chunks)
    if not audio:
        raise RuntimeError("No audio data returned by edge-tts")
    return audio


async def _synthesize_async(text: str, voice: str, rate_str: str, pitch_str: str) -> bytes:
    last_err: Exception | None = None
    for attempt in range(2):
        try:
            return await _synthesize_once(text, voice, rate_str, pitch_str)
        except Exception as err:
            last_err = err
            if attempt == 0:
                await asyncio.sleep(0.35)
    assert last_err is not None
    raise last_err


def synthesize_mp3(text: str, voice: str, rate: float, pitch: float) -> bytes:
    rate_str = format_rate_percent(rate)
    pitch_str = format_pitch_hz(pitch)
    key = (voice, rate_str, pitch_str, text)
    cached = cache_get(key)
    if cached is not None:
        return cached
    audio = asyncio.run(_synthesize_async(text, voice, rate_str, pitch_str))
    cache_put(key, audio)
    return audio


class VoiceServerHandler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, format_str: str, *args) -> None:
        sys.stdout.write(f"[voice-server] {self.address_string()} - {format_str % args}\n")
        sys.stdout.flush()

    def _send_cors_headers(self) -> None:
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Allow-Private-Network", "true")

    def _send_json(self, status: int, payload: dict) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self._send_cors_headers()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self._send_cors_headers()
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_GET(self) -> None:
        path = urlparse(self.path).path.rstrip("/") or "/"
        if path == "/health":
            self._send_json(
                200,
                {
                    "ok": True,
                    "engine": "edge-neural-tts",
                    "defaultVoice": DEFAULT_VOICE,
                    "voices": SUPPORTED_VOICES,
                },
            )
            return
        self._send_json(404, {"ok": False, "error": "Not found"})

    def do_POST(self) -> None:
        path = urlparse(self.path).path.rstrip("/") or "/"
        if path != "/tts":
            self._send_json(404, {"ok": False, "error": "Not found"})
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            self._send_json(400, {"ok": False, "error": "Invalid Content-Length"})
            return

        if length <= 0 or length > MAX_BODY_BYTES:
            self._send_json(400, {"ok": False, "error": "Invalid request body size"})
            return

        try:
            raw_body = self.rfile.read(length)
            payload = json.loads(raw_body.decode("utf-8"))
        except Exception:
            self._send_json(400, {"ok": False, "error": "Invalid JSON body"})
            return

        if not isinstance(payload, dict):
            self._send_json(400, {"ok": False, "error": "JSON body must be an object"})
            return

        raw_text = payload.get("text")
        if not isinstance(raw_text, str):
            self._send_json(400, {"ok": False, "error": "text must be a non-empty string"})
            return

        text = raw_text.strip()
        if not text:
            self._send_json(400, {"ok": False, "error": "text must not be empty"})
            return
        if len(text) > MAX_TEXT_LENGTH:
            self._send_json(400, {"ok": False, "error": f"text exceeds {MAX_TEXT_LENGTH} characters"})
            return

        raw_voice = str(payload.get("voice") or "").strip()
        voice = raw_voice if VOICE_NAME_RE.match(raw_voice) else DEFAULT_VOICE
        rate = clamp_float(payload.get("rate"), 0.95, 0.7, 1.4)
        pitch = clamp_float(payload.get("pitch"), 1.0, 0.8, 1.2)

        try:
            audio = synthesize_mp3(text, voice, rate, pitch)
        except Exception as err:
            self._send_json(500, {"ok": False, "error": str(err)})
            return

        self.send_response(200)
        self._send_cors_headers()
        self.send_header("Content-Type", "audio/mpeg")
        self.send_header("Content-Length", str(len(audio)))
        self.send_header("Cache-Control", "private, max-age=300")
        self.end_headers()
        self.wfile.write(audio)


def main() -> None:
    server = ThreadingHTTPServer((HOST, PORT), VoiceServerHandler)
    print(f"เซิร์ฟเวอร์เสียง Neural พร้อมใช้งานที่ http://{HOST}:{PORT}", flush=True)
    print(f"Default voice: {DEFAULT_VOICE} (Ctrl+C เพื่อหยุด)", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nกำลังปิดเซิร์ฟเวอร์เสียง Neural...", flush=True)
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
