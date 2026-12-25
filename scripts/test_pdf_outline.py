import unittest

from pdf_outline import render


class Page:
    def __init__(self, value):
        self.value = value

    def get_text(self, mode):
        return self.value


class Document(list):
    def get_toc(self):
        return [[1, "Cover", 1], [1, "问题\n定义", 2], [2, "ignored", 2], [1, "实验", 3]]


class OutlineTest(unittest.TestCase):
    def setUp(self):
        self.doc = Document(map(Page, ["skip", "  # 训练集\n<!-- ir:promise x -->", "```\n# 2"]))

    def test_selected_bookmarks_only(self):
        text = render(self.doc, 2, 3)
        self.assertEqual([s for s in text.splitlines() if s.startswith("#")],
                         ["# PDF outline", "## 问题 定义", "## 实验"])
        for forbidden in ["<!--", "```", "skip", "ignored"]:
            self.assertNotIn(forbidden, text)
        self.assertIn("训练集", text)

    def test_invalid_or_ambiguous_ranges(self):
        for args in [(0, 3), (3, 2), (1, 4), (1, 3, 2), (1, 3, 4)]:
            with self.assertRaises(ValueError):
                render(self.doc, *args)
        self.doc.get_toc = lambda: [[1, "A", 2], [1, "B", 2]]
        with self.assertRaises(ValueError):
            render(self.doc, 2, 3)

    def test_image_only(self):
        with self.assertRaises(ValueError):
            render(Document([Page("")]), 1, 1)


if __name__ == "__main__":
    unittest.main()
