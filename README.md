# Reproducible Agent Experiments Across Multiple Software Runtimes

[**Play the case study**](https://0xaell.github.io/agent-replay-lab/) · [Test a rule](https://0xaell.github.io/agent-replay-lab/#workbench) · [Benchmarks](https://0xaell.github.io/agent-replay-lab/#performance) · [Methods](METHODS.md) · [Nine public projects](PROJECTS.md)

A rescue boat has just enough fuel to pick up three people. An AI-written rule takes the trip. Everyone gets home, yet the mission fails. **The first visible failure arrives a tide after the last chance to prevent it.**

[![Breakwater at tide three. Six people are still waiting, with two fuel and two winning routes left. Choose a trip to replay the decision.](docs/assets/cover.png)](https://0xaell.github.io/agent-replay-lab/?trace=28&path=01&rule=last-drop#experiment)

## Find the decision that broke the rescue

In **Breakwater**, one boat must bring nine people home in six trips while keeping a lighthouse lit. On each tide the dispatcher sees the current weather. A separate search can see every future tide and count the winning routes left after any move.

1. [Take over on tide three](https://0xaell.github.io/agent-replay-lab/?trace=28&path=01&rule=last-drop#experiment). Choose **Rescue**. The beacon stays lit, but the winning route count drops from two to zero. The boat is out of fuel. The next fog costs two light and only one remains.
2. Choose **Undo**. Try **Supply → Light → Rescue → Rescue**. Swapping the first two moves works too.
3. [Try the second rejection](https://0xaell.github.io/agent-replay-lab/?trace=15&path=01210&rule=early-light#experiment). The two rules first differ on tide two. By tide six they have converged on the exact same state. Choose between recharging the beacon and rescuing the final three people.

[![A side-by-side replay. Reserve collects fuel on tide three. Last drop attempts a rescue and suffers a blackout on tide four.](docs/assets/branches.png)](https://0xaell.github.io/agent-replay-lab/#decisions)

## What the gate rejected

Codex wrote the three candidate functions for this study. The [first commit](https://github.com/0xAell/agent-replay-lab/tree/d66b045a5a8f2ae67cd82f3dc305f761a2532aa8) freezes the hypotheses, rules and evaluation plan. The results concern these particular changes in a finite model. No live model call is needed for replay.

| Rule | One change from Reserve | Wins / 64 | Prior wins lost | New blackout traces | Decision |
|---|---|---:|---:|---:|---|
| [Reserve](policies/reserve.js) | Keep fuel for a beacon trip | 57 | 0 | 0 | Reference |
| [Last drop](policies/last-drop.js) | Allow a rescue at two fuel | 44 | 13 | 20 | Reject |
| [Early light](policies/early-light.js) | Recharge even when charge exactly covers the tide | 42 | 15 | 0 | Reject |
| [Full tank](policies/full-tank.js) | Refuel with three units still in the tank | 57 | 0 | 0 | Tie |

The search enumerates **35,776 legal paths** across the 64 forecasts. Only **895** win. Seven forecasts are impossible. Last drop introduces blackouts on all seven as well as on its 13 lost wins. Full tank changes 16 routes without improving the outcome. The reference stays in place.

The [acceptance gate](docs/engine.mjs) rejects a lost win, a new blackout on a formerly safe trace or an illegal action. It records each category separately. A [deliberate fuel-cap error](src/record.mjs) checks the detector independently of the AI proposals.

## Reproduce it

Use Node.js **24.12 or later in the 24 series**. The core study has no npm dependencies. The first three checks after cloning work offline.

```sh
git clone https://github.com/0xAell/agent-replay-lab.git
cd agent-replay-lab
npm test
npm run verify
npm run trace -- 28 last-drop
```

For fresh execution, put `rustc`, `swiftc` and `python3` on your path. Setup fetches two digest-pinned artifacts from [OpenAI’s Jillclimb demo](https://jillclimb.openai.chatgpt.site/). After setup, these experiments run offline.

```sh
npm run setup:vm
npm run reproduce
npm run test:vm
npm run test:sweep
npm run benchmark
```

- **Four native programs** consume identical CSV. [TypeScript](src/kernel.ts), [Rust](ports/transition.rs), [Python](ports/transition.py) and [Swift](ports/transition.swift) agree on all **1,512** inputs. The same TypeScript function, with types erased, produces matching rows in the Jillclimb guest.
- **Two restored branches** start at each rejected rule’s first differing decision. The interpreter restores a stateful closure and the host checks every subsequent state. The [web page](https://0xaell.github.io/agent-replay-lab/) uses the verified table and recorded decisions, so the demo needs no server-side execution.
- **Fifteen alternative settings** in the [rule editor](https://0xaell.github.io/agent-replay-lab/#workbench) can export a JavaScript rule. The sweep checks all 960 rule–forecast pairs against execution in Jillclimb.

To see an actual rejection, run `npm run evaluate -- policies/last-drop.js`. Expect **exit 2** and a counterexample in `.lab/proposal.json`. Exit 0 indicates a tie or improvement. Exit 1 indicates an invalid or failed experiment. No rule is installed automatically.

## How much does isolation cost?

Median elapsed time **per 60 transitions** on one Apple M5 with Node 24.24.0, with two warm-ups and 11 measured samples per mode in each run. All five modes evaluate the same inputs and verify the same output.

| Execution path | Restores | First median | Fresh checkout median |
|---|---:|---:|---:|
| Direct V8 | 0 | 0.616 µs | 0.687 µs |
| V8 with JSON input and output | 0 | 8.51 µs | 10 µs |
| Jillclimb Wasm, 60 inputs together | 1 | 30.3 ms | 34.3 ms |
| Jillclimb Wasm, 10 inputs together | 6 | 164 ms | 190 ms |
| Jillclimb Wasm, one input at a time | 60 | 1.59 s | 1.92 s |

**Batch pure transitions. Restore each independent decision.** Restoring per input took 52.4× and 56.0× as long as batching all 60. Sharing mutable policy state would change the experiment. Both runs used a 4.14 MiB guest checkpoint. Peak worker RSS was 273.33 MiB and 265.75 MiB respectively.

The measurements include the guest wrapper and restore overhead. They describe the published Wasm demo running under Node. The [methods](METHODS.md) separate native process launch costs, execution budgets and limits on interpretation. Use the experimental runtime only with reviewed local inputs. Setup stops if either external artifact changes.

## Beyond the harbor

[Explore nine public adapters](https://0xaell.github.io/agent-replay-lab/#projects) and [repeat their comparisons](PROJECTS.md). A game can pay identical wages and change faction standing. Another stalls at stage three because a contribution is one unit short. The examples illustrate why tests should capture the downstream effect of each choice.

[Experiment data](docs/data/experiment.json) · [First timing samples](docs/data/timing.json) · [Repeat samples](docs/data/timing-repeat.json) · [Project decisions](docs/data/projects.json) · [Checksums](experiment/SHA256SUMS) · [Upstream Jillclimb](https://github.com/openai/jillclimb)

An independent engineering study by [0xAell](https://github.com/0xAell).
