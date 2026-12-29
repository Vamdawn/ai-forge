import sys
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "scripts"))
import registry_access

UPLOAD = "/v2/vamdawn/noticeflow/blobs/uploads/"


def response(status, location=None):
    result = Mock(status=status)
    result.read.return_value = b'{"token":"registry-token"}'
    result.getheader.return_value = location
    return result


class RegistryAccessTests(unittest.TestCase):
    def check(self, *responses):
        with patch.object(registry_access, "HTTPSConnection") as connect:
            self.client = connect.return_value
            self.client.getresponse.side_effect = responses
            registry_access.verify("actor", "workflow-token")
            connect.assert_called_once_with("ghcr.io", timeout=20)

    def test_open_and_cancel_only_the_new_empty_upload(self):
        for path in (UPLOAD + "abc-123?state=example",
                     "/v2/vamdawn/noticeflow/blobs/upload/abc-123"):
            self.check(response(200), response(202, path), response(204))
            calls = self.client.request.call_args_list
            self.assertEqual([call.args[0] for call in calls], ["GET", "POST", "DELETE"])
            self.assertIn("scope=repository:vamdawn/noticeflow:pull,push", calls[0].args[1])
            self.assertTrue(calls[0].kwargs["headers"]["Authorization"].startswith("Basic "))
            self.assertEqual([call.args[1] for call in calls[1:]], [UPLOAD, path])
            for call in calls[1:]:
                self.assertEqual(call.kwargs["headers"]["Authorization"], "Bearer registry-token")
                self.assertEqual(call.kwargs["headers"]["Content-Length"], "0")
                self.assertIsNone(call.kwargs.get("body"))
                self.assertEqual(len(call.args), 2)

    def test_absolute_ghcr_session_is_cancelled_on_the_same_host(self):
        path = "/v2/vamdawn/noticeflow/blobs/upload/abc-123?state=example"
        self.check(response(200), response(202, "https://ghcr.io" + path), response(204))
        self.assertEqual(self.client.request.call_args.args, ("DELETE", path))

    def test_denial_never_attempts_cleanup_or_publication(self):
        for responses in ([response(403)], [response(200), response(403)]):
            with self.assertRaisesRegex(RuntimeError, "403"):
                self.check(*responses)
            self.assertEqual(self.client.request.call_count, len(responses))

    def test_refuse_redirects_or_non_upload_targets(self):
        for location in (None, "https://other.example" + UPLOAD + "abc",
                         "//other.example" + UPLOAD + "abc", UPLOAD + "../foo",
                         "/v2/vamdawn/other/blobs/upload/abc-123",
                         "/v2/vamdawn/noticeflow/blobs/upload/../manifests/0.1.0",
                         "/v2/vamdawn/noticeflow/manifests/0.1.0", UPLOAD):
            with self.assertRaisesRegex(RuntimeError, "location"):
                self.check(response(200), response(202, location))
            self.assertEqual(self.client.request.call_count, 2)

    def test_cancellation_failure_is_visible(self):
        with self.assertRaisesRegex(RuntimeError, "500"):
            self.check(response(200), response(202, UPLOAD + "abc"), response(500))
