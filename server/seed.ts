import type { Database, Statement } from "./repository.ts";
import type { Draft, Grant } from "../types.ts";
const examples: (Draft & { owner: string; cover?: number; grant?: Grant })[] = [
  {
    owner: "maya",
    title: "Design principles",
    body: "<h2>Clarity first</h2><p>Keep the primary action obvious. Give people room to think.</p>",
  },
  {
    owner: "nina",
    title: "Research notes",
    body: "<h2>Interview highlights</h2><p>Teams want one place to find decisions after a meeting.</p>",
    grant: { person: "maya", role: "viewer" },
  },
  {
    owner: "maya",
    title: "Weekly team sync",
    body: "<h2>Agenda</h2><ul><li>Celebrate wins</li><li>Review open questions</li><li>Confirm next steps</li></ul>",
  },
  {
    owner: "maya",
    title: "Product launch brief",
    body: "<p>Our next release brings teams closer together with a simpler way to write, share, and organize ideas. This brief outlines the plan for launch day and beyond.</p><h2>Launch goals</h2><ul><li>Introduce the new workspace to our first <strong>500 teams</strong></li><li>Make onboarding feel effortless for first-time users</li><li>Collect feedback from early adopters in the first week</li></ul><h2>Target audience</h2><p>We’re starting with small product and design teams who work across time zones and need a shared home for their ideas.</p><h2>Next steps</h2><ol><li>Finalize the launch page copy</li><li>Schedule the customer preview</li><li>Publish release notes</li></ol>",
    cover: 1,
    grant: { person: "leo", role: "editor" },
  },
];
export async function initialize(db: Database) {
  if ((await db.query("SELECT 1 FROM documents LIMIT 1")).length) return;
  const statements: Statement[] = [];
  examples.forEach(({ owner, title, body, cover, grant }, i) => {
    const id = "example-" + i;
    statements.push({
      sql: "INSERT OR IGNORE INTO documents(id,owner,title,body,updated,cover) VALUES(?,?,?,?,?,?)",
      values: [id, owner, title, body, 1700000000000 + i, cover ?? 0],
    });
    if (grant)
      statements.push({
        sql: "INSERT OR IGNORE INTO grants(doc,person,role) VALUES(?,?,?)",
        values: [id, grant.person, grant.role],
      });
  });
  await db.batch(statements);
}
