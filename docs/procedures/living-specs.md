# Procedure: living specs

Each domain has one file, or a folder with one per topic, that says how it behaves today. Its format: [modules/_core/docs](../../modules/_core/docs/README.md).

- A ticket that changes behaviour changes its spec in the same branch: the rule, with one or two examples. No other mark of the ticket is needed.
- A business rule or a permission has a test. Citing the example's `@id` in the test's title helps to find it and is optional: nothing checks it.
- `pnpm check:repo` checks the links of the specs and that none is over 500 lines.
