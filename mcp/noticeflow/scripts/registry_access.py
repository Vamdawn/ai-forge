"""Verify the publisher can start a GHCR upload without committing any content."""
from base64 import b64encode
from http.client import HTTPSConnection
import json
import os
import re

BLOBS = "/v2/vamdawn/noticeflow/blobs/"


def verify(actor, credential):
    # Use a fixed TLS origin and never follow redirects with either credential.
    client = HTTPSConnection("ghcr.io", timeout=20)

    def request(method, path, authorization, expected):
        headers = {"Authorization": authorization}
        if method != "GET":
            headers["Content-Length"] = "0"
        client.request(method, path, headers=headers)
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
        _, location = request("POST", BLOBS + "uploads/", bearer, 202)
        # GHCR can return a singular /upload/ session for the plural /uploads/ endpoint.
        # Use that exact path for cancellation, never a blob or an image manifest.
        path = (location or "").removeprefix("https://ghcr.io")
        if not re.fullmatch(BLOBS + r"uploads?/[A-Za-z0-9_-]+(?:\?[^\s#]*)?", path):
            raise RuntimeError("Unexpected GHCR upload location")
        request("DELETE", path, bearer, 204)
    finally:
        client.close()


if __name__ == "__main__":
    verify(os.environ["GITHUB_ACTOR"], os.environ["GITHUB_TOKEN"])
    print("GHCR accepted and cancelled an empty Noticeflow upload. No image or tag was written.")
