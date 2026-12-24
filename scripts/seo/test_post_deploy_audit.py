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


class TestSitemapCanonicalLocations(unittest.TestCase):
    def test_image_location_does_not_enter_canonical_host_gate(self) -> None:
        xml = """<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
          xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
          <url><loc>https://www.avaliasolar.com.br/products/example</loc>
          <image:image><image:loc>https://api.avaliasolar.com.br/image.jpeg</image:loc></image:image></url>
          <url><loc>https://unexpected.example/product</loc></url>
        </urlset>"""
        self.assertEqual(post_deploy_audit.xml_locs(xml), [
            "https://www.avaliasolar.com.br/products/example",
            "https://unexpected.example/product",
        ])

    def test_sitemap_index_and_duplicate_locations_are_preserved(self) -> None:
        xml = """<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
          <sitemap><loc>https://www.avaliasolar.com.br/a.xml</loc></sitemap>
          <sitemap><loc>https://www.avaliasolar.com.br/a.xml</loc></sitemap>
        </sitemapindex>"""
        self.assertEqual(post_deploy_audit.xml_locs(xml), ["https://www.avaliasolar.com.br/a.xml"] * 2)


if __name__ == "__main__":
    unittest.main()


class TestProductsSitemapCheck(unittest.TestCase):
    URLS = ["https://www.avaliasolar.com.br/sitemaps/static/sitemap.xml"]

    def test_passes_when_products_section_is_listed(self) -> None:
        urls = self.URLS + ["https://www.avaliasolar.com.br/sitemaps/products/sitemap.xml"]
        self.assertEqual(post_deploy_audit.products_sitemap_check(urls, 12)["status"], "pass")

    def test_passes_when_api_confirms_no_public_products(self) -> None:
        result = post_deploy_audit.products_sitemap_check(self.URLS, 0)
        self.assertEqual(result["status"], "pass")
        self.assertEqual(result["public_product_count"], 0)

    def test_fails_when_public_products_exist_but_section_is_missing(self) -> None:
        self.assertEqual(post_deploy_audit.products_sitemap_check(self.URLS, 3)["status"], "fail")

    def test_fails_closed_when_count_is_unknown(self) -> None:
        self.assertEqual(post_deploy_audit.products_sitemap_check(self.URLS, None)["status"], "fail")

    def test_reads_public_count_from_sitemap_feed(self) -> None:
        with patch.object(post_deploy_audit, "request_with_retry", return_value={
            "status": 200, "body": json.dumps({"data": [], "meta": {"count": 0}})}) as fake:
            self.assertEqual(post_deploy_audit.public_product_count("https://www.avaliasolar.com.br"), 0)
        self.assertIn("/api/v1/sitemaps/products", fake.call_args[0][0])
        with patch.object(post_deploy_audit, "request_with_retry", return_value={"status": 503, "body": ""}):
            self.assertIsNone(post_deploy_audit.public_product_count("https://www.avaliasolar.com.br"))
