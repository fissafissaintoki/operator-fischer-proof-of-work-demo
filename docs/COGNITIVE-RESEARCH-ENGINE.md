# Cognitive Research Engine v0.1

Refs #9, #11. Base: 9e64608a28cbc1c268613cd8d217aee16fc9e7bf. Public-safe local candidate; no production activation.

## Audit
PR #11 merged routing/documentation/test only. Issue #9 is marked closed although the historical backlog is not satisfied. Existing lab accepted arbitrary grid cells via HTML interpolation, treated empty training as a fit, and selected a first matching primitive as RELEASE. This candidate replaces that state with validated input, bounded ranked hypotheses and TRAIN_FIT_NOT_VERIFIED or ABSTAIN. No API, server, payments, rate limit or security-header changes.

## Local research workflow
Browser: open pages/arc2-cognitive-lab.html or start the existing server and open http://localhost:8787/arc2-cognitive-lab. Local JSON file or keyed bundle, max 2 MiB, task selector, two distinct candidate programs, Markdown export. No data uploads. Test answers are stripped before solving. Browser training fit is not test verification.

CLI: Node 18+ and Git, no npm dependencies. Clone official datasets OUTSIDE this repository; keep their LICENSE and notices. No data grids are redistributed in this candidate. Official upstream pins:
- ARC-AGI-1: https://github.com/fchollet/ARC-AGI/tree/399030444e0ab0cc8b4e199870fb20b863846f34 (Apache-2.0, Copyright 2019 Francois Chollet)
- ARC-AGI-2: https://github.com/arcprize/ARC-AGI-2/tree/f3283f727488ad98fe575ea6a5ac981e4a188e49 (Apache-2.0, Copyright 2019 ARC Prize Foundation)
- Method: https://arcprize.org/guide/1 and https://arcprize.org/competitions/2026/arc-agi-2.

Example (macOS, Bash):
```bash
WORK="$(mktemp -d)"
git clone https://github.com/arcprize/ARC-AGI-2.git "$WORK/arc2"
git -C "$WORK/arc2" checkout --detach f3283f727488ad98fe575ea6a5ac981e4a188e49
node tools/arc2_benchmark.cjs prepare arc2 "$WORK/arc2" training 8 "$WORK/challenge.json" "$WORK/truth.json"
node tools/arc2_benchmark.cjs predict "$WORK/challenge.json" baseline "$WORK/baseline.json"
node tools/arc2_benchmark.cjs predict "$WORK/challenge.json" composed "$WORK/composed.json"
node tools/arc2_benchmark.cjs compare "$WORK/truth.json" "$WORK/baseline.json" "$WORK/composed.json"
python3 -m unittest discover -s tests -p 'test_*.py' -v
```
ARC1 uses arc1, its pinned clone and 400/400 split. ARC2 has 1000/120. The prepare step reads tracked data at the pinned commit (not mutable worktree files). The challenge has no test labels, is SHA-256 bound to the truth, and can be passed independently to prediction processes. The evaluator is a separate implementation and checks exact shape/colors, complete task coverage, at most 2 predictions per input, abstentions, per-grid pass@1/pass@2 and all-test-grids-correct task rate. The public evaluation split is for a frozen method only, never repeated tuning; this is not the private competition or leaderboard. Explicitly select evaluation only after freezing a candidate and protocol. A hash binds artifacts but does not itself prove a model was blind or its metrics authentic. Keep the truth file and digest in the independently controlled verification process.

## Model comparison and costs
External models can be compared OFFLINE by producing a JSON artifact with challenge_sha256, model_id, model_version, predictions (task ID -> list per test input -> list of zero to two output grids), metrics (elapsed_ms, input_tokens, output_tokens, api_cost_usd, null when unknown), metrics_provenance. Supply only challenge.json, not truth.json, to a separately approved model process. No live model adapter or credentials, no provider calls, no private task upload. External cost/time values are reported, not independently verified. Local symbolic API cost is zero, CPU/electricity cost unmeasured. Use same challenge hash, run conditions and frozen protocol when comparing. Model IDs must describe the actual producer. No third-party model has been run.

## KYRON boundary
The public candidate deliberately defines file-based challenge/prediction/comparison contracts rather than importing private components. A private orchestrator can map GitBrain to version/digest-pinned run receipts; LEGION to independent blind prediction or review with the truth held by a separate verifier; OMEGA to repeat-run resource, quality and cost measurements. Actual adapter registration, private runtime integration and target Mac acceptance remain NOT_RUN; no private paths, source, or internal docs are published. No automatic downstream work or deployment.

## Known limitations
A bounded symbolic enumerator is not AGI: same-color four-neighbor components, unique largest object, border-majority background heuristic, two geometric operators and a final learned palette map, no relational DSL or program synthesis beyond these. A train-fit can fail on unseen tasks. The six-primitive baseline is approximated by six operations with deterministic ranking and one attempt; it is not a replay of PR #11 UI. Composed mode gets up to two attempts; report that difference. No real-browser or target-machine benchmark has been performed in the tool environment. Independent scorer code is not independent human review. Keep owner merge/production gate closed until CI and browser checks complete.

## Evidence
See evidence/arc2_research/development_smoke.json: actual 19 direct JavaScript regression assertions and official training-prefix smoke results, no evaluation tasks, no third-party models, no manufactured measurements. Both methods abstained on all 12 dataset entries (the ARC1 and ARC2 prefixes overlap); no accuracy improvement demonstrated. The 3 DOM-mock checks passed (demo sweep, invalid state clears, reset), not a real browser E2E test. Re-run on Mac via CLI; timing varies. Ring 7 CI discovers the Python wrapper for Node regression tests. No automatic merge.

Next hypothesis: generic scale/repetition, object relation, topology and relational color operators; evaluate on a broader frozen training-development slice and compare matched pass@1/pass@2 budgets before any public evaluation.
