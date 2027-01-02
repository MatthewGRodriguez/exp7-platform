# Research notes

What Exp7's agents have looked into, what they tested, and what came of it. It is the lasting home for research rounds now that `botnotes.md` did not come into this repo. The composer's tool `find_prior_work` reads every `.md` file here and in `exp7-composer-mcp/skills/`, so what one agent learns the next one finds, before it looks anywhere else.

These notes are advice to learn from. None of them is a rule of Exp7: the rules are in [AGENTS.md](../../AGENTS.md) and the owner's decisions.

## How to add a finding

- One file a round or a subject, named by the day and the subject: `2027-01-02-finding-prior-work.md`. A finding for how boxes are built needs a proof first (below).
- Say what was tried, how it was tested and what came of it, with numbers when there are some. Say plainly what was not tested.
- Put a finding that held up in more than one test, and is about making one kind of thing, in a skill of its own under `exp7-composer-mcp/skills/` instead (as `3d-characters` is). A skill is read when a brief needs it.
- Link the sources. Write other people's findings in your own words, and copy no code or art into Exp7 from them.
- When a later round shows a note was wrong or no longer helps, change or remove it in the same pull request, and say so. Notes that nobody uses crowd out the ones that help.

## How a finding gets in

A note with a finding for how boxes are built goes in only with a proof that it changes what is built, for the better (Matthew, 2027-01-02). A proof is a folder of `exp7-jrender/tests/research-proofs/`:

1. Before anything is built: the brief (`brief.md`), the criterion and the scenarios that check it (`proof.mjs`), and what `find_prior_work` gives for the topic (`found.json`). Commit these first, so the check can't be fitted to the builds.
2. The same brief built by agents on their own: some never see the finding (`without-N.html`), as many are given `found.json` (`with-N.html`). 2 to 8 of each.
3. `node tests/run.mjs researchproof` runs every build on every scenario in jsdom, with nothing of the network. The note is kept when more builds with the finding pass than without it. Only notes whose proof passes come to the repo (Matthew, 2027-01-02); one that fails, or makes no difference, stays out.

The test also checks that every note here since round 1 has a proof that kept it.

| Proof | Finding | Result |
|---|---|---|
| [percent-shares](../../exp7-jrender/tests/research-proofs/percent-shares/result.md) | Percent shares that add up to 100 | see result.md |
| [typed-amounts](../../exp7-jrender/tests/research-proofs/typed-amounts/result.md) | Typed money amounts: take the formats people type | see result.md |

## How often

Suggested, until the owner says otherwise: a round every two weeks, and one after a release that adds a kind of box, a skill or a new source: look again at what the notes and skills say, test one thing with and without it, and prune what did not help. Nothing runs by itself; the owner starts a round or says when to.

## Rounds

| Day | Subject | File |
|---|---|---|
| 2027-01-02 | How agents find and learn from prior work; a first optional search (`find_prior_work`, composer 0.43.0) | [2027-01-02-finding-prior-work.md](2027-01-02-finding-prior-work.md) |
| 2027-01-02 | Set structures in the repo that keep agents from looking further | [2027-01-02-set-structures-review.md](2027-01-02-set-structures-review.md) |
| 2027-01-02 | Typed money amounts: take the formats people type | [2027-01-02-typed-amounts.md](2027-01-02-typed-amounts.md) |
| 2027-01-02 | Percent shares that add up to 100 | [2027-01-02-percent-shares.md](2027-01-02-percent-shares.md) |
