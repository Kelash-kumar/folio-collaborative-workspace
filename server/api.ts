import { Documents } from "./repository.ts";
import { check, content, validUser } from "./validation.ts";
import type { Grant } from "../types.ts";
import { config } from "../config.ts";
type Input = { method: string; path: string; actor: unknown; body: unknown };
const unavailable = "Document unavailable. Check your access.";
function validRole(role: unknown): role is Grant["role"] | "remove" {
  return role === "viewer" || role === "editor" || role === "remove";
}
export async function handleDocuments(repo: Documents, { method, path, actor, body }: Input) {
  check(validUser(actor), 401, "Select a demo account.");
  const route = path.match(/^\/api\/documents(?:\/([a-z0-9-]+)(\/access)?)?\/?$/);
  check(route, 404, "Not found.");
  const [, id, access] = route;
  if (method === "GET" && !access) {
    if (!id) return { status: 200, data: await repo.list(actor) };
    const doc = await repo.get(id, actor);
    check(doc, 404, unavailable);
    return { status: 200, data: doc };
  }
  check(id ? method === "PUT" : method === "POST", 405, "Method unavailable.");
  check(body && typeof body === "object" && !Array.isArray(body), 400, "Invalid request.");
  const input = body as Record<string, unknown>;
  if (!id) {
    const created = await repo.create(actor, content(input));
    check(created, 409, "Demo workspace is full.");
    return { status: 201, data: created };
  }
  if (access) {
    const permission = await repo.role(id, actor);
    check(permission, 404, unavailable);
    check(permission === "owner", 403, "Only owners can share.");
    const { person, role } = input;
    check(
      validUser(person) && person !== actor && validRole(role),
      400,
      "Invalid recipient or role.",
    );
    return { status: 200, data: await repo.share(id, person, role) };
  }
  const { version } = input;
  check(
    typeof version === "number" && Number.isSafeInteger(version) && version > 0,
    400,
    "Missing revision.",
  );
  const saved = await repo.save(id, actor, version, content(input));
  if (!saved) {
    const role = await repo.role(id, actor);
    check(role, 404, unavailable);
    check(role !== "viewer", 403, "You only have viewing access.");
    check(false, 409, "Another edit was saved. Copy your changes before reloading.");
  }
  return { status: 200, data: { version: version + 1 } };
}
export function failure(error: unknown) {
  const err = error as { status?: number; message?: string; type?: string };
  if (err.status && err.status >= 400 && err.status < 500)
    return {
      status: err.status,
      data: { error: err.type ? "Invalid or oversized request." : err.message },
    };
  console.error(error);
  return { status: 500, data: { error: "Storage error. Try again." } };
}
export const requestLimit = config.documentBytes * 2;
