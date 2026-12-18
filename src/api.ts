import type { Api } from "../types";
import { config } from "../config";
export const user = (id: string) => config.users.find((u) => u.id === id);
export function client(person: string): Api {
  return async (path = "", method = "GET", data?: unknown) => {
    const response = await fetch("/api/documents" + path, {
      method,
      headers: { "X-User": person, "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!response.headers.get("content-type")?.includes("application/json"))
      throw Error("Service unavailable. Check your connection and retry.");
    const result = await response.json();
    if (!response.ok) throw Error(result.error);
    return result;
  };
}
export async function importText(file: File) {
  if (!/\.txt$/i.test(file.name) || file.size > config.importBytes)
    throw Error(`Choose a UTF-8 .txt file up to ${config.importBytes / 1024} KiB.`);
  const text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
  if (text.includes("\0") || !text.trim()) throw Error("Choose a nonempty plain text file.");
  const body = text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .split(/\r\n?|\n/)
    .map((line) => "<p>" + line + "</p>")
    .join("");
  return {
    title: file.name.slice(0, -4).trim().slice(0, config.titleLimit) || "Imported document",
    body,
  };
}
