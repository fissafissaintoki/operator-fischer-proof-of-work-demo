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

    def test_cli_blind_round_trip(self):
        import hashlib
        import json
        import tempfile

        def digest(obj):
            return hashlib.sha256(json.dumps(obj, separators=(",", ":"), ensure_ascii=False).encode()).hexdigest()

        def run(*args, expected=0):
            p = subprocess.run(["node", str(ROOT / "tools" / "arc2_benchmark.cjs"), *map(str,args)],
                               cwd=ROOT, capture_output=True, text=True, timeout=30)
            self.assertEqual(p.returncode, expected, p.stderr)
            return p.stdout

        with tempfile.TemporaryDirectory() as d:
            folder = pathlib.Path(d)
            challenge, truth, pred = (folder / x for x in ("challenge.json", "truth.json", "pred.json"))
            payload = {"schema": "kyron.arc.challenge.v1", "tasks": {"aabbccdd": {
                "train": [{"input": [[1]], "output": [[1]]}],
                "test": [{"input": [[1,2]]}]}}}
            binding = digest(payload)
            challenge.write_text(json.dumps({**payload, "challenge_sha256": binding}))
            truth_payload = {"schema": "kyron.arc.truth.v1", "challenge_sha256": binding,
                             "answers": {"aabbccdd": [[[1,2]]]}}
            truth.write_text(json.dumps({**truth_payload, "truth_sha256": digest(truth_payload)}))
            run("predict", challenge, "baseline", pred)
            result = json.loads(run("compare", truth, pred))["results"][0]
            self.assertEqual(result["grid_pass_at_1"], 1)
            self.assertEqual(result["grid_pass_at_2"], 1)
            self.assertEqual(result["reported_metrics"]["api_cost_usd"], 0)
            run("predict", challenge, "baseline", pred, expected=1)
            payload["tasks"]["aabbccdd"]["test"][0]["output"] = [[1,2]]
            challenge.write_text(json.dumps({**payload, "challenge_sha256": digest(payload)}))
            run("predict", challenge, "composed", folder / "blocked.json", expected=1)
            truth_payload["answers"]["aabbccdd"] = [[[9]]]
            truth.write_text(json.dumps({**truth_payload, "truth_sha256": "0"*64}))
            run("compare", truth, pred, expected=1)
