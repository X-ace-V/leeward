import runpy
from pathlib import Path
from tempfile import TemporaryDirectory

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
    def test_answers_only_on_vercel_and_this_computer(self):
        hosts = {"leeward.vercel.app": 200, "localhost:8010": 200, "127.0.0.1": 200, "vercel.app.evil.com": 400}
        with override_settings(ALLOWED_HOSTS=self.real_hosts()):
            for host, status in hosts.items():
                with self.subTest(host=host):
                    self.assertEqual(self.client.get("/api/places", headers={"host": host}).status_code, status)

    def real_hosts(self):
        """The hosts in the settings file, as the test runner adds its own to the loaded ones."""
        return runpy.run_path(str(settings.BASE_DIR / "config" / "settings.py"))["ALLOWED_HOSTS"]
