import importlib.util
import json
import os
import unittest
from pathlib import Path
from unittest.mock import patch

MODULE_PATH = Path(__file__).with_name("post-deploy-audit.py")
SPEC = importlib.util.spec_from_file_location("post_deploy_audit", MODULE_PATH)
assert SPEC and SPEC.loader
post_deploy_audit = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(post_deploy_audit)


class TestPostDeployAuditGsc(unittest.TestCase):
    def test_returns_not_collected_when_credentials_absent(self) -> None:
        with patch.dict(os.environ, {}, clear=True):
            result = post_deploy_audit.collect_gsc_metrics()
        self.assertEqual(result["status"], "not_collected")
        self.assertEqual(result["site_url"], "sc-domain:avaliasolar.com.br")
        self.assertTrue(any("sc-domain:avaliasolar.com.br" in item for item in result["required_access"]))

    def test_returns_error_when_json_invalid(self) -> None:
        with patch.dict(os.environ, {"GSC_SERVICE_ACCOUNT_JSON": "{invalid"}, clear=True):
            result = post_deploy_audit.collect_gsc_metrics()
        self.assertEqual(result["status"], "error")

    def test_collects_sitemaps_and_analytics_when_credentials_present(self) -> None:
        fake_creds = json.dumps({"client_email": "seo@example.iam.gserviceaccount.com", "private_key": "FAKE"})

        def fake_api(url: str, token: str, payload=None, timeout: int = 20):
            self.assertEqual(token, "fake-token")
            if url.endswith("/sitemaps"):
                return {
                    "sitemap": [
                        {
                            "path": "https://www.avaliasolar.com.br/sitemap-index.xml",
                            "errors": "0",
                            "warnings": "1",
                            "lastSubmitted": "2026-12-05T00:00:00Z",
                            "contents": [{"type": "web", "submitted": "120", "indexed": "115"}],
                        }
                    ]
                }
            if "searchAnalytics/query" in url:
                return {"rows": [{"keys": ["avalia solar"], "clicks": 42, "impressions": 400}]}
            raise AssertionError(f"Unexpected URL: {url}")

        with patch.dict(os.environ, {"GSC_SERVICE_ACCOUNT_JSON": fake_creds}, clear=True):
            with patch.object(post_deploy_audit, "mint_gsc_access_token", return_value="fake-token"):
                with patch.object(post_deploy_audit, "gsc_api_request", side_effect=fake_api):
                    result = post_deploy_audit.collect_gsc_metrics()

        self.assertEqual(result["status"], "collected")
        self.assertEqual(len(result["sitemaps"]), 1)
        self.assertEqual(result["sitemaps"][0]["errors"], 0)
        self.assertEqual(result["sitemaps"][0]["warnings"], 1)
        self.assertEqual(result["search_analytics_7d"]["rows"][0]["clicks"], 42)
        self.assertEqual(result["search_analytics_28d"]["rows"][0]["impressions"], 400)


if __name__ == "__main__":
    unittest.main()
