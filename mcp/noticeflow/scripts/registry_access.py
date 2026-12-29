"""Verify the publisher can start a GHCR upload without committing any content."""
from base64 import b64encode
from http.client import HTTPSConnection
import json
import os
import re

UPLOAD = "/v2/vamdawn/noticeflow/blobs/uploads/"


def verify(actor, credential):
    # Use a fixed TLS origin and never follow redirects with either credential.
    client = HTTPSConnection("ghcr.io", timeout=20)

    def request(method, path, authorization, expected):
        client.request(method, path, headers={"Authorization": authorization})
        reply = client.getresponse()
        body = reply.read()
        if reply.status != expected:
            raise RuntimeError(f"GHCR {method} returned HTTP {reply.status}")
        return body, reply.getheader("Location")

    try:
        basic = b64encode(f"{actor}:{credential}".encode()).decode()
        body, _ = request("GET", "/token?service=ghcr.io&scope=repository:vamdawn/noticeflow:pull,push",
                          f"Basic {basic}", 200)
        bearer = "Bearer " + json.loads(body)["token"]
        _, location = request("POST", UPLOAD, bearer, 202)
        # Only cancel the upload just opened, never a blob or an image manifest.
        path = (location or "").removeprefix("https://ghcr.io")
        if not re.fullmatch(UPLOAD + r"[A-Za-z0-9_-]+(?:\?[^\s#]*)?", path):
            raise RuntimeError("Unexpected GHCR upload location")
        request("DELETE", path, bearer, 204)
    finally:
        client.close()


if __name__ == "__main__":
    verify(os.environ["GITHUB_ACTOR"], os.environ["GITHUB_TOKEN"])
    print("GHCR accepted and cancelled an empty Noticeflow upload. No image or tag was written.")
