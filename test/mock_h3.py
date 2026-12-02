#!/usr/bin/env python3
"""A strict stand-in for SGLang's MiniMax-H3 /v1/videos contract.

Used by the plugin tests to enforce the same rules as the real server
(source: minimax_h3/video_adapter.py, request_validation.py):

  * task is required and must be t2va / fl2va / ref2va
  * target {short_edge, aspect_ratio, duration_seconds} is required
  * fps / num_frames / negative_prompt are rejected
  * t2va takes no conditions; fl2va needs an image keyframe
"""

from __future__ import annotations

import base64
import json
import os
import threading
import time
import uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

JOBS = {}
PROGRESS = os.environ.get("H3_MOCK_PROGRESS", "40")
START_AFTER = float(os.environ.get("H3_MOCK_START_AFTER", "0.8"))
FINISH_AFTER = float(os.environ.get("H3_MOCK_FINISH_AFTER", "2.5"))
LOCK = threading.Lock()
FAKE_MP4 = b"\x00\x00\x00\x18ftypmp42" + b"\x00" * 200
ASPECTS = {"21:9", "16:9", "4:3", "1:1", "3:4", "9:16"}
REJECTED = {"fps", "num_frames", "negative_prompt", "guidance_scale", "true_cfg_scale"}


def validate(body):
    if not str(body.get("prompt") or "").strip():
        raise ValueError("prompt is required")
    task = body.get("task")
    if task not in ("t2va", "fl2va", "ref2va"):
        raise ValueError("task is required for MiniMax H3; supported tasks: fl2va, ref2va, t2va")
    for field in REJECTED:
        if body.get(field) is not None:
            raise ValueError("%s is not supported for MiniMax H3" % field)
    target = body.get("target")
    if not isinstance(target, dict):
        raise ValueError("target is required and must be an object")
    short_edge = target.get("short_edge")
    if not isinstance(short_edge, int) or short_edge <= 0:
        raise ValueError("target.short_edge must be positive")
    ratio = target.get("aspect_ratio")
    duration = target.get("duration_seconds")
    if not isinstance(duration, (int, float)) or not 4 <= duration <= 15:
        raise ValueError("target.duration_seconds must be in [4, 15]")
    conditions = body.get("conditions") or []
    if task == "fl2va":
        if ratio != "auto":
            raise ValueError('target.aspect_ratio must be "auto" for task fl2va')
        images = [c for c in conditions if c.get("type") == "image" and c.get("role") == "keyframe"]
        if not images or images[0].get("frame_index") not in (0, -1):
            raise ValueError("fl2va needs an image keyframe condition")
        uri = images[0].get("uri", "")
        if uri.startswith("data:"):
            base64.b64decode(uri.split(",", 1)[1])
        elif not uri:
            raise ValueError("condition uri is empty")
    else:
        if conditions:
            raise ValueError("task %s takes no conditions" % task)
        if ratio != "auto" and ratio not in ASPECTS:
            raise ValueError("target.aspect_ratio for t2va must be auto or one of %s" % list(ASPECTS))


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *args):
        pass

    def _json(self, status, payload):
        body = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/v1/models":
            return self._json(200, {"object": "list", "data": [
                {"id": "MiniMaxAI/MiniMax-H3", "object": "model", "task_type": "t2va",
                 "supported_task_types": ["t2va", "fl2va"]}]})
        if path.startswith("/v1/videos/") and path.endswith("/content"):
            video_id = path.split("/")[3]
            with LOCK:
                job = JOBS.get(video_id)
            if not job or job["status"] != "completed":
                return self._json(404, {"error": {"message": "not ready"}})
            self.send_response(200)
            self.send_header("Content-Type", "video/mp4")
            self.send_header("Content-Length", str(len(FAKE_MP4)))
            self.end_headers()
            self.wfile.write(FAKE_MP4)
            return
        if path.startswith("/v1/videos/"):
            video_id = path.split("/")[3]
            with LOCK:
                job = JOBS.get(video_id)
                if not job:
                    return self._json(404, {"error": {"message": "no such job"}})
                elapsed = time.time() - job["created"]
                if job["status"] not in {"completed", "cancelled", "failed"}:
                    if elapsed > FINISH_AFTER:
                        job["status"] = "completed"
                        job["progress"] = 100
                        job["completed_at"] = time.time()
                        job["inference_time_s"] = FINISH_AFTER - START_AFTER
                    elif elapsed > START_AFTER:
                        job["status"] = "in_progress"
                        job["progress"] = int(PROGRESS)
                        job["started_at"] = job["created"] + START_AFTER
                snapshot = dict(job)
            return self._json(200, snapshot)
        return self._json(404, {"error": {"message": "not found"}})

    def do_POST(self):
        if urlparse(self.path).path != "/v1/videos":
            return self._json(404, {"error": {"message": "not found"}})
        length = int(self.headers.get("Content-Length") or 0)
        raw = self.rfile.read(length)
        if "multipart/form-data" in (self.headers.get("Content-Type") or "").lower():
            return self._json(415, {"error": {"message": "H3 path expects JSON after the bridge"}})
        try:
            body = json.loads(raw or b"{}")
            validate(body)
        except Exception as exc:
            return self._json(400, {"error": {"message": str(exc)}})
        video_id = "vid_" + uuid.uuid4().hex[:12]
        job = {
            "id": video_id, "object": "video", "model": body.get("model") or "MiniMaxAI/MiniMax-H3",
            "status": "queued", "progress": 0, "created": time.time(),
            "seconds": str(body["target"]["duration_seconds"]),
            "size": "1366x768", "task": body["task"],
            "request": body,
        }
        with LOCK:
            JOBS[video_id] = job
        snapshot = {k: v for k, v in job.items() if k != "request"}
        return self._json(200, snapshot)

    def do_DELETE(self):
        video_id = urlparse(self.path).path.split("/")[3]
        with LOCK:
            job = JOBS.get(video_id)
            if job:
                job["status"] = "cancelled"
        return self._json(200, {"id": video_id, "deleted": True})


if __name__ == "__main__":
    port = int(os.environ.get("PORT", "39010"))
    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    server.daemon_threads = True
    print("mock H3 on %d" % port, flush=True)
    server.serve_forever()
