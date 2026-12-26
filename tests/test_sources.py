"""Offline checks for the public source inventory and failure policy."""
from pathlib import Path
import sys
import unittest
from unittest.mock import patch
from urllib.parse import urlsplit

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'scripts'))
import check_sources


class SourceTests(unittest.TestCase):
    def test_catalogue(self):
        urls = check_sources.inventory()
        self.assertEqual(len(urls), len(set(urls)))
        self.assertTrue(all(urlsplit(url).scheme == 'https' for url in urls))
        self.assertFalse(any('bbox=' in url or '#map=' in url for url in urls))
        for part, minimum in [('/medialink/ufo/', 100), ('dvidshub.net/video/', 28),
                              ('drstevengreer.com/document/', 5), ('youtube.com/watch?v=', 4)]:
            self.assertGreaterEqual(sum(part in url for url in urls), minimum, part)

    def test_verification(self):
        for responses, expected in [([200], 'reachable'), ([403], 'review'), ([429], 'review'),
                                    ([0], 'review'), ([503], 'review'), ([405, 206], 'reachable'),
                                    ([404, 200], 'reachable'), ([404, 403], 'review'),
                                    ([404, 404], 'missing'), ([410, 410], 'missing')]:
            with self.subTest(responses=responses), patch.object(check_sources, 'status', side_effect=responses):
                self.assertEqual(check_sources.check('https://example.org/')[0], expected)


if __name__ == '__main__':
    unittest.main()
