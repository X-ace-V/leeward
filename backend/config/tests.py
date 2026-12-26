import os
import runpy
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from django.conf import settings
from django.test import SimpleTestCase, override_settings


class BuiltPageTests(SimpleTestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        dist = Path(folder.name)
        (dist / "assets").mkdir()
        (dist / "index.html").write_text("the page")
        (dist / "assets" / "index-4qJlu2G3.js").write_text("the script" * 100)
        (dist / "assets" / "index-4qJlu2G3.js.gz").write_bytes(b"compressed")
        page_settings = override_settings(WHITENOISE_ROOT=dist)
        page_settings.enable()
        self.addCleanup(page_settings.disable)

    def test_page_is_always_checked_for_a_new_release(self):
        response = self.client.get("/")
        self.assertEqual(response.getvalue(), b"the page")
        self.assertEqual(response["Cache-Control"], "max-age=0, public")

    def test_assets_are_cached_for_good_and_compressed(self):
        response = self.client.get("/assets/index-4qJlu2G3.js", headers={"accept-encoding": "gzip"})
        self.assertEqual(response.getvalue(), b"compressed")
        self.assertEqual(response["Content-Encoding"], "gzip")
        self.assertIn("immutable", response["Cache-Control"])

    def test_other_paths_still_reach_django(self):
        self.assertEqual(self.client.get("/api/places").json(), {"places": []})
        self.assertEqual(self.client.get("/missing").status_code, 404)


class AllowedHostsTests(SimpleTestCase):
    def allowed_hosts(self, render_host):
        with patch.dict(os.environ, {"RENDER_EXTERNAL_HOSTNAME": render_host}):
            return runpy.run_path(str(settings.BASE_DIR / "config" / "settings.py"))["ALLOWED_HOSTS"]

    def test_only_the_render_address_is_allowed(self):
        self.assertEqual(self.allowed_hosts("leeward.onrender.com"), ["leeward.onrender.com"])
        self.assertEqual(self.allowed_hosts(""), [])
