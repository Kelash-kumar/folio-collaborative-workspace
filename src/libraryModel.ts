import type { Summary } from "../types.ts";

export const collections = {
  all: "All documents",
  mine: "Owned by me",
  shared: "Shared with me",
  starred: "Starred",
} as const;
export type Collection = keyof typeof collections;
export type Destination = { collection: Collection } | { id: string };
export function route(hash: string): Destination {
  const slug = hash.replace(/^#\//, "");
  if (Object.hasOwn(collections, slug)) return { collection: slug as Collection };
  const match = /^doc\/([a-z0-9-]+)$/.exec(slug);
  return match ? { id: match[1] } : { collection: "all" };
}
export function address(target: Destination) {
  return "#/" + ("collection" in target ? target.collection : "doc/" + target.id);
}
export const sorts = {
  recent: "Last edited",
  oldest: "Oldest first",
  az: "Title A–Z",
  za: "Title Z–A",
} as const;
export type Sort = keyof typeof sorts;
const collator = new Intl.Collator("en", {
  numeric: true,
  sensitivity: "base",
});
export function selectDocuments(
  documents: Summary[],
  collection: Collection,
  stars: ReadonlySet<string>,
  query: string,
  sort: Sort,
) {
  const term = query.trim().toLowerCase();
  return documents
    .filter((doc) => {
      if (collection === "shared" && doc.role === "owner") return false;
      if (collection === "mine" && doc.role !== "owner") return false;
      if (collection === "starred" && !stars.has(doc.id)) return false;
      return doc.title.toLowerCase().includes(term);
    })
    .sort((a, b) => {
      if (sort === "recent") return b.updated - a.updated;
      if (sort === "oldest") return a.updated - b.updated;
      return collator.compare(a.title, b.title) * (sort === "az" ? 1 : -1);
    });
}
