// The bindings a function needs to reach DB_GLOBAL: logic and routes name this type, never D1Database,
// so a change of engine touches the repos and this folder only (ADR-0053, ADR-0077). Its name is
// neutral on purpose: logic may import it, and a name with `d1-` is what dependency-cruiser keeps out.
export type GlobalDbEnv = { DB_GLOBAL: D1Database }
