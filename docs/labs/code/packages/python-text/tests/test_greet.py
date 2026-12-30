import unittest

from contoso_text import greet


class GreetTest(unittest.TestCase):
    def test_removes_extra_spaces(self):
        self.assertEqual(greet("  Ada   Lovelace "), "Hello, Ada Lovelace!")


if __name__ == "__main__":
    unittest.main()
