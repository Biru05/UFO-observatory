"""Offline checks for the public source inventory and failure policy."""
from pathlib import Path
import sys
import unittest
from unittest.mock import patch
from urllib.parse import urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import check_sources
import credits


class SourceTests(unittest.TestCase):
    def test_catalogue(self):
        urls = check_sources.inventory()
        self.assertEqual(len(urls), len(set(urls)))
        self.assertTrue(all(urlsplit(url).scheme == 'https' for url in urls))
        self.assertFalse(any('bbox=' in url or '#map=' in url for url in urls))
        for part, minimum in [('/medialink/ufo/', 100), ('dvidshub.net/video/', 28),
                              ('drstevengreer.com/document/', 5), ('youtube.com/watch?v=', 4)]:
            self.assertGreaterEqual(sum(part in url for url in urls), minimum, part)

    def test_attribution(self):
        root = check_sources.ROOT
        html = (root/'credits.html').read_text()
        self.assertEqual(html, credits.render(html), 'Run python scripts/credits.py')
        self.assertEqual(html.count('<li><a href='), len(check_sources.inventory()))
        self.assertFalse(any(urlsplit(u).path.lower().endswith('.csv') for u in check_sources.inventory()))
        self.assertIn('https://www.kaggle.com/datasets', check_sources.inventory())
        self.assertNotIn('blob/main/scrubbed.csv', html)
        for path in ('src/vendor/NOTICE.txt', 'src/vendor/SOFTWARE.txt'):
            self.assertIn(path, html)
            self.assertTrue((root/path).is_file())
        notices = (root/'src/vendor/SOFTWARE.txt').read_text()
        for term in ('Copyright 2010-2023 Mike Bostock', 'Copyright 2012-2019 Michael Bostock',
                     'Robert Penner', 'Charles Karney', 'Cynthia Brewer', 'Mapbox',
                     'TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION'):
            self.assertIn(term, notices)
        for asset in (root/'assets').rglob('*'):
            if asset.is_file():
                self.assertIn(asset.name if not asset.stem.isdigit() else 'Eight local WebP maps', html)

    def test_verification(self):
        for responses, expected in [([200], 'reachable'), ([403], 'review'), ([429], 'review'),
                                    ([0], 'review'), ([503], 'review'), ([405, 206], 'reachable'),
                                    ([404, 200], 'reachable'), ([404, 403], 'review'),
                                    ([404, 404], 'missing'), ([410, 410], 'missing')]:
            with self.subTest(responses=responses), patch.object(check_sources, 'status', side_effect=responses):
                self.assertEqual(check_sources.check('https://example.org/')[0], expected)


if __name__ == '__main__':
    unittest.main()
