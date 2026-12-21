# Breakwater · Evaluation plan

## The question

Can a proposed dispatch rule change the number of successful evacuations without breaking a safety constraint? This plan and the four rules were written before running the matrix. The three alternatives are AI-generated proposals from OpenAI Codex for this experiment. They have no production history. The separate error-injection test is a deliberate control.

## Six tides

One boat has six departures to bring nine stranded people home. It starts with five units of fuel and two units of beacon charge. Each tide the weather consumes one charge in clear air or two in fog. Observe the current weather, choose an action, then pay that tide's light cost.

| Action | Fuel | Effect before the light cost |
|---|---:|---|
| Rescue | −2 | Bring three people home |
| Light | −1 | Add four charge, capped at six |
| Supply | +5 | Fill the boat up to eight fuel |

An attempted rescue with no one waiting or a departure without enough fuel is illegal. Record denial and stop the policy. A denied move changes no state and consumes no time. An accepted move with insufficient charge records a blackout and leaves zero charge. Spending the exact available charge keeps the beacon lit for that tide.

A route succeeds only if all nine people are home with no blackout and no illegal action after six tides. The state variables are integers. No inventory carries between experiments.

## Evidence plan

1. Independently implement every transition in TypeScript, Python, Rust and Swift. Test all combinations of fuel 0–8, charge 0–6, people remaining 0/3/6/9, weather cost 1/2 and the three actions. Require exact agreement on 1,512 rows. The TypeScript function must also agree when interpreted as JavaScript by Jillclimb.
2. Encode each six-tide weather trace as an integer 0–63. The high bit comes first. A set bit means fog. Enumerate every legal branch to determine feasibility. The feasibility check can see future weather. A candidate sees only the current tide, fuel, charge, people waiting and current light cost. It cannot read the scenario ID, upcoming weather, alternative branches or previous invocations.
3. Evaluate all four rules on all 64 traces. Compare against the reference rule under the same visibility limits. A policy fails the acceptance gate if it issues an illegal instruction, introduces a blackout on a previously safe trace or loses any success of the reference. Report improvements and losses separately. Report a tie only if the sets of successful traces agree and no new safety violation occurs.
4. Record the first lost trace by ascending weather ID. Within it, identify the earliest changed decision, the first state with no winning continuation and the later visible symptom. Save exact rule source, input and outcome hashes. Repeat from scratch.
5. Time the same transition function on the same 60 input tuples in native Node and in the published Jillclimb browser build under Node. Measure batching and checkpoint costs separately. Include all timed samples, execution counts and observable resource use. Compiler startup is outside the transition benchmark.

An exhaustive check of a small world cannot estimate general model quality. Subsequent rules can learn the test cases. No model API is needed to replay the submissions.

## Proposals

- **Reserve** is the reference. Keep one unit of fuel after a rescue so the boat can reach the beacon next tide.
- **Last drop** permits a rescue with exactly two fuel. The hypothesis is that allowing an earlier crossing avoids unnecessary supply trips.
- **Early light** recharges when the beacon would just reach zero. The hypothesis is that preserving a safety buffer prevents blackouts.
- **Full tank** restocks sooner, at three units remaining. The hypothesis is that it uses all five available units of fuel without overflowing the tank.

These are fixed function expressions. Rule changes after the initial run must be recorded as new proposals. No passing proposal is automatically adopted.
