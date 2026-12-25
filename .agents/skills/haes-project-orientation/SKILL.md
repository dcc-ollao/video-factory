---
name: haes-project-orientation
description: Orient HAES engineering work using this repository's existing instructions, documentation, source, and tests.
---

# Project orientation

Read applicable repository instructions and the existing knowledge index or equivalent. Verify relevant architecture, decisions, and invariants against source and tests. Keep unclear claims explicit. Use the repository's existing validation commands and conventions.

To validate the adopted map, run the installed `haes-repository.mjs doctor --root .` with Node.js. Resolve the script from the release registered in the effective Codex home's `haes-core/installation.json`. If Codex loads the local `haes_project_explorer` role, it can perform bounded read-only exploration.
