import { config } from "dotenv";
import { readFileSync } from "node:fs";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { sql } from "drizzle-orm";
import { checklists, policyFacts } from "../../lib/db/schema";

config({ path: ".env.local" });

type Fact = { key: string; fact: string; appliesTo: string[]; sourceUrl: string };

const CHECKED_ON = "2026-12-12";
const CAVEAT = "Varies by service and city. Check what your booking shows.";

async function main() {
  const url = process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL_UNPOOLED or DATABASE_URL is not set");
  const db = drizzle(neon(url));

  const facts = JSON.parse(readFileSync("db/seed/policy_facts.json", "utf8")) as Fact[];
  for (const f of facts) {
    await db
      .insert(policyFacts)
      .values({ ...f, checkedOn: CHECKED_ON, caveat: CAVEAT, active: true })
      .onConflictDoUpdate({
        target: policyFacts.key,
        set: {
          fact: f.fact,
          appliesTo: f.appliesTo,
          sourceUrl: f.sourceUrl,
          checkedOn: CHECKED_ON,
          caveat: CAVEAT,
          active: true,
        },
      });
  }

  const lists = JSON.parse(readFileSync("db/seed/checklists.json", "utf8")) as Record<
    string,
    string[]
  >;
  for (const [category, items] of Object.entries(lists)) {
    // `reviewed` is deliberately left at false on insert; the author flips it before launch.
    await db
      .insert(checklists)
      .values({ category, items, reviewed: false })
      .onConflictDoUpdate({ target: checklists.category, set: { items: sql`excluded.items` } });
  }
  console.log(`Seeded ${facts.length} policy facts and ${Object.keys(lists).length} checklists.`);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
