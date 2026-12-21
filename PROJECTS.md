# From a controlled rescue to nine public projects

[Inspect the paired decisions](https://0xaell.github.io/agent-replay-lab/#projects) · [Machine-readable evidence](docs/data/projects.json) · [Main experiment](README.md)

Each public adapter captures decisions from its own fixture. It compares a local reference with the small alternative in its guide, then reports what changed. The adapters operate on different tasks with different success criteria. Adding the counts gives **82 paired choices, 44 changes**. That is a description of the comparison set. It cannot estimate a model error rate.

## Why the surrounding state matters

**Tervain.** After a 21-day morning shift, both water charters pay 168 coins. At the first Warden decision, the baseline chooses `wells_kept` and the example chooses `wells_turn`. The Warden standing change drops from +12 to +4. Freehold standing goes from −4 to +4. A test checking wages alone would miss this. The adapter also removes the daily guard in a separate disposable control and checks for the extra eight coins.

**Nullmere.** The first two stages receive full payment. At the third stage the baseline shares the cost with a second contributor. The example falls one unit short. Only 43,200 realm seconds have elapsed when construction stalls. The fully funded route completes all five stages in 216,000 realm seconds. Counting the stalled run as a faster finish would invert the result. The test uses the Rust in-memory realm with a controlled stockpile and excludes travel and collection time.

## Pinned comparisons

The links open the tested revisions. Each guide describes the toolchain, state, allowed choices and checks. A revision can be on a review branch.

| Public guide | What it checks | Choices | Changed | Revision |
|---|---|---:|---:|---|
| [Tervain](https://github.com/0xAell/Tervain/tree/1200ae2b51dd565059aef6a723be993904c88b3f/v0.0.1198/tools/jillclimb) | Millrest wages and faction standing | 9 | 6 | [`1200ae2b`](https://github.com/0xAell/Tervain/commit/1200ae2b51dd565059aef6a723be993904c88b3f) |
| [Nullmere](https://github.com/0xAell/Nullmere/tree/6672e94fb72f86573a0fd196863aba59e39bacfb/agents/jillclimb) | Alliance contributions and build completion | 5 | 3 | [`6672e94f`](https://github.com/0xAell/Nullmere/commit/6672e94fb72f86573a0fd196863aba59e39bacfb) |
| [Overlap](https://github.com/0xAell/Overlap/tree/b7d22322a95b0c6978353912fde4aa962df86e3e/tools/jillclimb) | Ranked synthetic profiles and explanations | 16 | 5 | [`b7d22322`](https://github.com/0xAell/Overlap/commit/b7d22322a95b0c6978353912fde4aa962df86e3e) |
| [Ashen-Hallow](https://github.com/0xAell/Ashen-Hallow/tree/b2ce653f3cb1a00c744fb8bb60d8f064750f4fe4/tools/jillclimb) | Opening tactics across races, difficulties and seeds | 12 | 8 | [`b2ce653f`](https://github.com/0xAell/Ashen-Hallow/commit/b2ce653f3cb1a00c744fb8bb60d8f064750f4fe4) |
| [Pilar](https://github.com/0xAell/Pilar/tree/a8af6eb60a71c38a0ee4339940fb0987c3144555/tools/jillclimb) | Plot placement and neighboring visitors | 11 | 2 | [`a8af6eb6`](https://github.com/0xAell/Pilar/commit/a8af6eb60a71c38a0ee4339940fb0987c3144555) |
| [Clawgwarts](https://github.com/0xAell/Clawgwarts/tree/c2847e3d3619aaaeeb5b32a74357d7e59a4cfafe/tools/jillclimb) | Station eligibility by house and phase | 15 | 12 | [`c2847e3d`](https://github.com/0xAell/Clawgwarts/commit/c2847e3d3619aaaeeb5b32a74357d7e59a4cfafe) |
| [Ante-Motum](https://github.com/0xAell/Ante-Motum/tree/1cd1fa7d4b0e42eac0060f54be5c3fd7954bc882/tools/jillclimb) | Follow-up timing under four frame rates | 4 | 3 | [`1cd1fa7d`](https://github.com/0xAell/Ante-Motum/commit/1cd1fa7d4b0e42eac0060f54be5c3fd7954bc882) |
| [Silver](https://github.com/0xAell/Silver/tree/ebc8758343eb1ed6bea838c4481809a1b4aa4ac0/tools/jillclimb) | Chart mode selection on synthetic price histories | 4 | 2 | [`ebc87583`](https://github.com/0xAell/Silver/commit/ebc8758343eb1ed6bea838c4481809a1b4aa4ac0) |
| [Mechabellum-prototype](https://github.com/0xAell/Mechabellum-prototype/tree/d4061fccdbdde42b8cf3955756d5bdb37d9de1f0/tools/jillclimb) | Formation choices and seeded battle outcomes | 6 | 3 | [`d4061fcc`](https://github.com/0xAell/Mechabellum-prototype/commit/d4061fccdbdde42b8cf3955756d5bdb37d9de1f0) |

## Repeat an example

Start from a fresh checkout of this study with Node 24 and a Git version supporting partial clones. Run `npm run setup:vm` once. The following example downloads only the selected Tervain directories and supporting Git objects. It creates a disposable checkout in `.lab/field`. Use a new directory if that path already exists.

```sh
git init -q .lab/field
git -C .lab/field remote add origin https://github.com/0xAell/Tervain.git
git -C .lab/field config remote.origin.promisor true
git -C .lab/field config remote.origin.partialclonefilter blob:none
git -C .lab/field sparse-checkout init --cone
git -C .lab/field sparse-checkout set v0.0.1198/src v0.0.1198/tools/jillclimb
git -C .lab/field -c credential.helper= fetch --filter=blob:none --depth=1 origin 1200ae2b51dd565059aef6a723be993904c88b3f
git -C .lab/field -c credential.helper= checkout --detach FETCH_HEAD
tool=.lab/field/v0.0.1198/tools/jillclimb
printf '%s\n' "({shift}) => shift === 'evening' ? 'wells_free' : 'wells_turn'" > .lab/shift.js
node "$tool/replay.mjs" > .lab/base.json
node "$tool/replay.mjs" --candidate .lab/shift.js > .lab/change.json
npm run compare:project -- Tervain .lab/field .lab/base.json .lab/change.json
```

Expected output ends with **Tervain matched. 6 of 9 choices changed.** The example hash includes the trailing newline written by `printf`.

## Check another adapter

1. Check out the linked revision in a separate directory. Review its guide and install its own dependencies. The native engines vary by project.
2. Save the first JavaScript example in its guide as a plain UTF-8 file with LF line endings, including the final newline.
3. From the working directory given by that guide, run its `replay.mjs` with Node first without arguments and then with `--candidate /path/to/trial.js`. Redirect standard output to two separate JSON files. Using Node directly avoids package-script banners.
4. From this case-study directory, run `npm run compare:project -- PROJECT CHECKOUT BASELINE.json EXAMPLE.json`. Pass the project name from the table and the root of the project checkout, even for a versioned subdirectory.

The [comparator](bin/check-project.mjs) verifies the adapter file and guide example against stored hashes. It checks the reported engine digest, policy and plan hashes, mode flags, change counts and both ordered decision arrays. For Tervain and Nullmere it also checks the specific downstream values discussed above. It reads JSON without executing project code. Use the linked revision and review the upstream test results separately. This comparison does not certify an entire checkout or a deployment.

The candidate rules in these nine projects are documentation examples. The two **rejected** AI-written changes in [Breakwater](experiment/plan.md) have their own fixed acceptance criteria and measurements.
