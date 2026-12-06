"""Run dependency-free Node regression suite inside existing Ring 7 CI."""
import pathlib
import subprocess
import unittest

ROOT = pathlib.Path(__file__).resolve().parents[1]


class ArcResearchTests(unittest.TestCase):
    def test_engine_and_verifier(self):
        subprocess.run(["node", str(ROOT / "tests" / "arc2_engine.test.cjs")],
                       cwd=ROOT, check=True, timeout=30)

    def test_browser_engine_parity(self):
        engine = (ROOT / "tools" / "arc2_engine.cjs").read_text()
        engine = engine.removeprefix('"use strict";\n').removesuffix("\nmodule.exports=engine();\n")
        page = (ROOT / "pages" / "arc2-cognitive-lab.html").read_text()
        self.assertIn(engine, page)
        script = page.split("<script>", 1)[1].split("</script>", 1)[0]
        subprocess.run(["node", "--check"], input=script, text=True,
                       cwd=ROOT, check=True, timeout=10)
