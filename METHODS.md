# How to reproduce the experiment

[Interactive study](https://0xaell.github.io/agent-replay-lab/) · [Evaluation plan](experiment/plan.md) · [Commands](README.md#reproduce-it) · [Field examples](PROJECTS.md)

## What is fixed

The [first revision](https://github.com/0xAell/agent-replay-lab/tree/d66b045a5a8f2ae67cd82f3dc305f761a2532aa8) records the question, three proposed changes, the reference and the gate before measurement. Codex generated these proposals specifically for this study. They are small, reviewable JavaScript expressions. The study reproduces the behavior of the saved code. A new model prompt could yield different proposals.

The task has no clock, random seed, network request or external state. A trace is the six-bit binary representation of an integer from 0 through 63, most significant bit first. A zero means clear air and a one means fog. For example, 28 is `011100`. A policy receives the current weather cost, tide number, fuel, charge and people waiting. Only the feasibility search and the human player can see the remaining forecast.

### From a rule to a counterexample

1. [Enumerate the input domain](src/reference.mjs). For every state and action, obtain a row from four local programs and a separate interpreter run. Stop on the first mismatch.
2. [Evaluate each fixed rule](src/dispatch.mjs) once per observed weather prefix. Across six tides, there are 2 + 4 + 8 + 16 + 32 + 64 = 126 such prefixes. The host restores a clean initialized policy for every call. A shared prefix therefore yields the same decision in every descendant. An illegal move ends that route.
3. [Enumerate legal continuations](docs/engine.mjs) from each state. Memoize suffix counts within a trace using the tide, fuel, charge, number waiting and whether any blackout has occurred. Count a failed but legal route in the denominator. A separate [test](tests/model.test.mjs) tries all 729 six-move strings for each forecast, including the ones later discarded as illegal.
4. [Compare whole traces](src/record.mjs). The gate separately records lost wins, gains, newly dark traces, unfinished rescues and denied actions. Any lost win, newly dark trace or denial is a rejection. The first lost forecast by ascending ID supplies the witness. With no lost win the detector checks new blackouts and then denials. Gains cannot compensate for regressions.
5. [Replay the fork](src/worker.mjs). After the shared moves, save a second, stateful guest containing a closure over the boat, accumulated blackouts, tide and weather schedule. Restore it once per suffix. Compare every returned state against the table. These suffixes are recorded instructions, so this guest has no policy to which it could reveal future weather.

The browser reads the [verified transition table](docs/data/experiment.json). It can recompute new routes, locate losses and compare a bounded family of rules with no remote execution. The [editor](docs/trial.mjs) exports an expression from integer choices. It never evaluates user-entered JavaScript. The [sweep test](tests/sweep.integration.mjs) executes those exports in Jillclimb and checks the full action lists and acceptance decisions for all 15 settings. These settings are exploratory and include equivalents of the original four policies. They are not additional independent proposals.

## Transition contract

Each implementation reads one row per line, with no header. The host generates valid tuples in ascending, nested order. Outer to inner dimensions are fuel (0–8), charge (0–6), people waiting (0, 3, 6, 9), light cost (1, 2) and action (0, 1, 2). This covers 9 × 7 × 4 × 2 × 3 = 1,512 rows, including unreachable states and denied moves.

| Field | Meaning |
|---|---|
| Input | `fuel,charge,waiting,burn,action` |
| Actions | 0 rescues three for two fuel. 1 spends one fuel to add four light, capped at six. 2 adds five fuel, capped at eight. |
| Output | `newFuel,newCharge,newWaiting,blackout,denial` |
| Denials | 0 means accepted. 1 means insufficient fuel. 2 means nobody is waiting for a rescue and takes precedence. Denial leaves the state untouched. |
| Light | Apply the action first. If charge is less than burn, flag this tide and clamp charge to zero. Exact payment leaves the beacon lit for this tide. |

The TypeScript reference is the same [function](src/kernel.ts) used by the [Node port](ports/transition.mts). [Rust](ports/transition.rs), [Swift](ports/transition.swift) and [Python](ports/transition.py) implement it separately. The guest runs the type-erased reference in a different interpreter. It tests parity between runtimes for a shared algorithm. The four native programs exchange rows via standard I/O. The guest returns the same integers in 63 batches of 24. The host compares values and then serializes each output with commas and a final LF.

- Canonical input SHA-256 is `c7942c65ccceaab5bb6934eef2b13597308641b9a5a253a7451c0cbb97ff8c27`.
- Canonical output SHA-256 is `fba93c6ade15a6298551a9b46ddf426abeece48cef94e2716de35eefc82aefb7`.
- The [negative control](src/record.mjs) clamps the reported fuel column to seven. At zero-based index 506, input `3,0,0,1,2` should yield `8,0,0,1,0`. The changed output is `7,0,0,1,0`. This deliberately injected error tests the row comparator. It is separate from the policy rejections.

Agreement checks behavior over this finite domain. All implementations could share an incorrect assumption. The [independent invariants](tests/model.test.mjs) and written contract make disagreements with the specification easier to identify.

## Three different signals

| Trace | First changed choice | No winning continuation | Observable failure |
|---|---:|---:|---|
| [28 · Last drop](https://0xaell.github.io/agent-replay-lab/?trace=28&path=01&rule=last-drop#experiment) | 3 | 3 | The light fails on tide 4. All nine still reach home. |
| [15 · Early light](https://0xaell.github.io/agent-replay-lab/?trace=15&path=01210&rule=early-light#experiment) | 2 | 6 | At the end, three people are still waiting. |

**Last drop** lowers the refuel threshold from three units to two. The rescue looks better at tide three because six people are home instead of three. The boat can now only collect fuel. The beacon has one charge and the next fog needs two. From that prefix there are zero winning continuations. Before the rescue, both Light and Supply left one winning continuation each.

**Early light** changes `charge < burn` to `charge <= burn`. Its second move differs from Reserve, yet the two routes reconverge after tide five with four fuel, two charge, three people waiting and zero blackouts. The last fog consumes exactly two charge. The proposed rule spends the final action charging the beacon instead of rescuing the last three.

**Full tank** changes the fuel threshold to `fuel <= 3`. It changes 16 of the 64 routes while winning exactly the same traces. The gate finds no added benefit and keeps Reserve.

The upper bound is 57 wins. Three rescues need six fuel, so at least one of the six actions must collect fuel. That leaves at most two beacon trips, providing at most ten light including the initial two. Five foggy tides and one clear tide require eleven. Six foggy tides require twelve. The six arrangements with five foggy tides and the one all-fog trace are impossible. The reference wins all remaining forecasts without a blackout.

## Timings and resources

The [benchmark](src/measure.mjs) records every measured sample for the [initial run](docs/data/timing.json) and a [repeat from a clean checkout](docs/data/timing-repeat.json). The tables in this section report the first run unless labeled otherwise. The recorded machine was an Apple M5, macOS arm64, Node 24.24.0, rustc 1.100.1, Apple Swift 6.4.4 and Python 3.9.6. This is one local machine. There is no CPU pinning, power control, random sampling of machines or confidence interval.

### Same work in V8 and in the Jillclimb guest

For input `i` from 0 through 59, take domain row `(41 + 137 × i) mod 1512`. These 60 distinct rows include successful and denied actions. Rotate mode order on each pass. Discard two warm-up passes per mode. Record 11 elapsed wall-time samples per mode using `performance.now()`. Report the sixth sorted sample as the median. The chart uses a logarithmic axis, with the observed minimum and maximum as endpoints.

| Path | Iterations per sample | Guest restores per iteration | Incremental guest fuel per 60 | Median per 60 |
|---|---:|---:|---:|---:|
| Direct V8 | 1,000 | 0 | — | 0.616 µs |
| V8 with two JSON round trips | 200 | 0 | — | 8.51 µs |
| Guest, batches of 60 | 1 | 1 | 101,667 | 30.3 ms |
| Guest, batches of 10 | 1 | 6 | 90,392 | 164 ms |
| Guest, batches of 1 | 1 | 60 | 108,490 | 1.59 s |

The V8 loops divide total elapsed time by iterations to reduce timer noise. Every iteration consumes a returned value. The harness compares the final full result of every sample after stopping the timer. Direct V8 maps over existing arrays. The JSON path serializes and parses inputs and outputs. The guest path includes input preparation, restore, expression parsing and interpretation, result conversion and session disposal. The compiled Wasm module and base checkpoint are reused.

The ratio 1,588.24 / 30.29 ≈ 52.43 compares two guest batching strategies. That ratio includes overhead outside the guest fuel counter. The timing experiment does not isolate a single instruction cost, measure a native Rust build of Jillclimb or predict the cost of a larger application. Batching stateful decisions would allow one decision to affect another.

### Repeating from GitHub

We cloned [the published revision](https://github.com/0xAell/agent-replay-lab/commit/b8c218b338c8547ff9656e12e8f42aa070e77fe8) anonymously, downloaded the two pinned artifacts to a fresh directory and reran the experiment. The full experiment digest, transition inputs and outputs, guest checkpoint size, restore count and fuel values matched. The example exports also agreed with all 960 browser cases. The verification and ordinary browser checks ran on the same machine. Background activity was uncontrolled.

The three guest medians were 34.34, 189.51 and 1,923.56 milliseconds on repetition. Restoring for every input took 56.01 times as long as using one batch. The repeated worker reached 265.75 MiB peak RSS. Absolute timings vary even on one host. Both samples remain available through the [interactive chart](https://0xaell.github.io/agent-replay-lab/#performance). The two runs are reported separately and provide no estimate of performance on other machines.

### Fresh native process runs

These separate measurements include launching the program, sending **1,512** CSV inputs, computing outputs and collecting stdout. Compilation and parent-side result validation are excluded. Each uses the same rotating schedule, warm-ups and sample count.

| Entry point | Median | Observed range |
|---|---:|---:|
| TypeScript via Node | 50.65 ms | 50.32–51.28 ms |
| Rust with `rustc -O` | 1.93 ms | 1.58–1.96 ms |
| Python in isolated mode | 25.80 ms | 25.52–26.95 ms |
| Swift with `swiftc -O` | 2.65 ms | 2.39–2.88 ms |

The workload includes different launch and text-processing paths. These numbers do not rank language speed or share the denominator of the 60-transition chart.

### What the limits cover

| Measurement or limit | Scope |
|---|---|
| 20.76 ms to load and verify the VM, 123.57 ms to prepare the checkpoint | Single startup observations outside timed iterations. Worker process startup is separate. |
| 4,341,171 bytes | Serialized transition checkpoint. Policy and story checkpoints differ. |
| 3,962,319 bytes | Largest guest memory reading sampled after evaluation. A transient peak between observations can be higher. |
| 279,888 KiB, or 273.33 MiB | Whole measurement worker high-water RSS from `process.resourceUsage()`. Includes the runtime, native allocations, host and guest. |
| 2,048 Wasm pages and 128 MiB V8 old space | Separate settings. The worker has no combined RSS ceiling. |
| 10 million cumulative guest fuel per branch and 80 million per job | Checked after a guest call returns. A branch includes setup fuel. Job totals count setup once and add deltas. Fuel is an interpreter unit, separate from the boat’s fuel. |
| 60 s per simulation worker and 240 s per benchmark worker | Parent wall-clock timeouts. A stalled guest must be terminated at the process boundary. |
| 16 KiB source and guest output, 16 MiB checkpoint, 256 KiB input plan and 1 MiB worker reply | Host checks around the interpreter. Output and checkpoint checks happen after materialization. |

## Reproduction and trust boundaries

1. [Follow the quick start](README.md#reproduce-it). `npm run verify` checks the [raw data checksums](experiment/SHA256SUMS), hashes of the measured sources, transition values, acceptance decisions and timing summaries. It does not run the native compilers or VM. The repository records results, not a signed third-party attestation.
2. `npm run native` compiles the Rust and Swift ports under `.lab/` and checks all four native programs. The default paths and commands target a Unix-like host. Only macOS arm64 was measured.
3. `npm run setup:vm` fetches [engine.js](https://jillclimb.openai.chatgpt.site/engine.js) and [engine_bg.wasm](https://jillclimb.openai.chatgpt.site/engine_bg.wasm). Both length and SHA-256 are pinned in [runtime.mjs](src/runtime.mjs). Cache location defaults to `~/.cache/jillclimb/<Wasm digest>`. Set `JILLCLIMB_DIR` to an existing trusted directory with the matching pair for an offline run. A changed or unavailable upstream build can prevent a fresh install. The pins identify bytes. No source-to-binary attestation was available.
4. `npm run reproduce` writes `.lab/reproduction.json` and fails on a behavior change. A difference in machine accounting is reported separately. The recorded experiment digest over compact `JSON.stringify` output with no trailing LF is `f51f59d98509751575d9eaca587c028553ef052f758ccc0c45cd8be627b094fe`. The file checksum includes its final LF. `npm run benchmark` writes fresh samples to `.lab/benchmark.json` and leaves the published record untouched.
5. To inspect the site locally, run `npm run serve` and open [localhost](http://127.0.0.1:8040/). The optional `npm run test:browser -- chromium` and `npm run test:browser -- webkit` require Playwright with matching installed browsers in a separate test environment. The tested version was 1.66.0. If installed outside this project, point `NODE_PATH` at that environment’s `node_modules`. Supply a second argument to test a deployed URL. The core tests have no Playwright dependency.

The parent reads the candidate as bounded UTF-8 text. The [child process](src/runtime.mjs) starts with an empty environment and a scoped Node read list. The [guest interface](src/realm.mjs) has no application callbacks. Only recognized actions are accepted. A malformed guest result stops the job. Use reviewed inputs in an isolated local environment without credentials. This is an experimental research harness, unsuitable as a public service for arbitrary code.

The upstream [Jillclimb project](https://github.com/openai/jillclimb/tree/0ebfe1cd020ea3e119eb54b6032e7ad606cece77) describes its experimental status and host-controlled execution. See its [security notes](https://github.com/openai/jillclimb/blob/0ebfe1cd020ea3e119eb54b6032e7ad606cece77/SECURITY.md), [Apache 2.0 license](https://github.com/openai/jillclimb/blob/0ebfe1cd020ea3e119eb54b6032e7ad606cece77/LICENSE) and [third-party notices](https://github.com/openai/jillclimb/blob/0ebfe1cd020ea3e119eb54b6032e7ad606cece77/NOTICE). The VM files are downloaded separately. This independent case study does not imply upstream endorsement.
