# Finding prior work: how agents learn from what was already done

Round 1, 2027-01-02. Matthew asked for continuous research that improves Exp7 or what is made with it, by giving the composer's skills and MCP tools a better optional search, so that an agent at work finds the research already done in a field and learns from it, without having to use any one tool. He also asked for a review of the repo for set structures that go against this.

## What the research says

Each line is the source's finding in my words. Links are at the end.

- **Keep what worked, as short reusable notes, and load them only when needed.** A 2026 survey of agent adaptation (Jiang et al.) calls skills "reusable units of procedural knowledge" kept in a library that agents find, use and refine across sessions. The composer's `skills/` folder is already this; `3d-characters` is a skill compiled from Exp7's own blind picks.
- **Notes made from verified results help most, and only as far as the results went.** Zep's "Learning by Doing" (2026) turned verified task attempts into skills for cheaper models: +4.5 to +18.8 points on AppWorld, +5.2 to +15.5 on banking tasks. Tasks the teacher always solved gained about 17 points; tasks it never solved gained almost nothing. So a finding is worth keeping when an Exp7 test backs it, and says which test.
- **Prune and rewrite notes, or they crowd each other out.** SkillBrew (2026): a skill bank that only ever added skills reached 47.0% on ALFWorld; one that also rewrote and removed them reached 59.0%. Notes nobody uses take retrieval slots from ones that help.
- **Retrieval helps most when the source is good and the amount is small.** CodeRAG-Bench (Wang et al., 2024/2025): the right documents raised GPT-4o by 27.4% on SWE-Bench, and docs helped most for uncommon libraries, but distracting documents made models copy the wrong code or overcomplicate it. About five documents of 200 to 800 tokens worked best; more added noise.
- **More retrieved text is not better.** Zhao et al. (2024): answers that were right without retrieval were lost at about 1% for every five extra documents on code tasks, and distracting documents did the most harm. So the search gives 5 results a place at most, in short snippets, and the agent calls it only when a brief is in a field others have worked in.
- **Examples help people explore, but can narrow the look.** UI Remix (IUI 2026): 24 people rated example retrieval much better for exploring alternatives (6.58 against 4.17 of 7), but experts found no difference in the final designs' quality, and the authors warn of sameness and over-reliance. So the tool says to learn from what it finds and to copy no code or art.

## What was tried: find_prior_work (composer 0.43.0)

An optional tool for the agent alone. It looks in three places side by side, each on its own:

- **exp7**: this repo's own findings, on this computer: every `.md` in `exp7-composer-mcp/skills/` and in this folder. A paragraph or one item of a list is one finding, with the heading over it, scored by the topic's words weighted by how rare each is. What Exp7's own tests showed comes first.
- **openalex**: papers from OpenAlex, with no key (about 0.10 US dollars of its budget a day, which is many searches; a free key gives ten times that).
- **github**: open projects from GitHub's repository search, through the `gh` the composer already has.

A place that fails says why and the others still answer; none stands in for another. Only the topic leaves the computer. 5 results a place at most, 600 characters each, 10 seconds and 2 MB an answer.

arXiv was left out: OpenAlex already lists arXiv's papers, and arXiv's API asks for one request every 3 seconds, one connection at a time. Semantic Scholar was left out for now: without a key all its users share one pool, which is often busy.

## How it did

- **Exp7's own notes** (tested offline, `node tests/run.mjs research`): asked about a 3D person's idle, the first result is the skill's item 6 on it; asked about eyes and lids, the paragraph on faces. A topic with no matching word gives none, and that is not a failure.
- **OpenAlex, live**, the same address the tool sends, fetched 2027-01-02 for five briefs Exp7 has had, 5 papers each. I counted a paper useful when its title says it would change how the box is built:
  - game feel, juice, feedback: 4 of 5 (Designing Game Feel: A Survey, 2021, cited 74; Good Game Feel, 2018, cited 41)
  - daily schedule, calendar interface: 3 of 5 (DateLens, 2004, cited 224)
  - stylized 3D character idle breathing: 2 of 5 (idle animations and a character's believability, 2015)
  - personal budget visualization, mobile: 2 of 5 (Personal Visualization and Personal Visual Analytics, 2014, cited 308)
  - habit tracker, streak: 1 of 5 (mostly student app reports)
  - In all, 12 of 25. Fields with a research tradition (games, calendars, visualization) answer well; everyday app topics bring back thin reports. Asking only for papers cited 10 times or more lifted the habit topic to 2 or 3 of 5 but brought in off-topic papers, and left the budget topic at 2 of 5, so it is not in the tool.
- **GitHub and OpenAlex through the tool itself** were tested with stand-ins only: this cloud machine can't reach either. Still to check on the Mac: one real call of each.
- **Not tested**: whether a box built after a look is better than one built without. That needs a blind pick like the 3d-characters ones.

## Next round

1. A blind pick on the Mac: the same brief built twice, with and without a look, for a game box and a chart box.
2. If everyday topics stay thin, look at sources for interface patterns and design writing, not only papers.
3. Prune: drop or rewrite any note here or any skill that a round shows nobody used or that misled.

## Sources

- Jiang et al., Adaptation of Agentic AI: A Survey of Post-Training, Memory, and Skills: https://arxiv.org/pdf/2512.16301
- Chalef et al. (Zep), Learning by Doing: Autonomously Compiling and Curating Agent Skills from Verified Traces: https://arxiv.org/pdf/2611.01386
- Hu et al., SkillBrew: Multi-Objective Curation of Skill Banks for LLM Agents: https://arxiv.org/pdf/2605.29440
- Wang et al., CodeRAG-Bench: Can Retrieval Augment Code Generation?: https://arxiv.org/pdf/2406.14497
- Zhao et al., Towards Understanding Retrieval Accuracy and Prompt Quality in RAG Systems: https://arxiv.org/html/2411.19463v1
- Wang et al., UI Remix: Supporting UI Design Through Interactive Example Retrieval and Remixing: https://arxiv.org/pdf/2601.18759
- OpenAlex, authentication and limits: https://help.openalex.org/api/authentication/
- arXiv API terms of use: https://info.arxiv.org/help/api/tou.html
- Semantic Scholar API: https://semanticscholar.org/product/api
