import runpy

from django.conf import settings
from django.test import SimpleTestCase, override_settings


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
