# Progress

Ticket #295 archivos-cortos-tambien-en-scripts-200 · Branch: feature/295-archivos-cortos-tambien-en-scripts-200
Step: Define › Discover (stopped)
Done in this step: refinement reviewed against master fc25b60 (same eleven files, scripts/checks with 17 code files, i#291 and i#294 closed); found that splitting scripts/deploy/deploy.mjs touches a critical path (scripts/deploy/**), so the Size check needs size:L
In progress: —
Next: with the person's answer on the size, either raise to size:L (plan.md, Security section, security pass) or move deploy.mjs to its own L ticket; then Tasks. Plan sketch: keep each entry path (workflows call deploy.mjs and observation-check.mjs; package.json calls checks/quiet-check, knip, pr), parts in a folder beside it; scripts/work already has 8 code files, so no new file at its root; rule extension and removal of TOO_BIG_UNTIL_LATER last
Waiting for human: size decision (refinement says to stop if the plan exceeds M)
Open questions: L for the whole ticket, or deploy.mjs split in a separate L ticket
Updated: 2026-12-08 21:40
