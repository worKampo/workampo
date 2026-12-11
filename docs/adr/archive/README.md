# Archive of superseded ADRs

The ADRs that a newer one replaces as a whole (`status: superseded by ADR-NNNN`), moved out of the [index](../README.md) so that reading a topic does not mean going through what no longer rules. Nothing is deleted: the number, the file name and the text stay, and the replacing ADR links back to them.

- **When an ADR comes here**: a consolidation (see "Consolidating" in the [index](../README.md)) marks the earlier ADRs `superseded by ADR-NNNN`, moves each file to this folder (`git mv`, so its history stays) and adds its row below; the links to it from the rest of the repo are updated to the new path, and so are the relative links inside the moved file: its links to the ADRs and docs that stay put gain a `../` (`(0030-test-designer.md)` becomes `(../0030-test-designer.md)`, `(../product/vision.md)` becomes `(../../product/vision.md)`). Changing a path in a link keeps the historical text as it was.
- **Header**: the same as in the index: frontmatter `status` (here always `superseded by ADR-NNNN`) and `date`, and the Status column of its row below starts with that status. `pnpm check` fails when an ADR here is not superseded, when a superseded ADR is outside this folder, or when the row is missing or disagrees (`scripts/docs/adr-header.mjs`).
- **Do not read these to decide anything**: the ADR named in the Status column holds what still rules.

| ADR | Title | Status |
|---|---|---|
