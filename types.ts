export type Role = "viewer" | "editor" | "owner";
export type Grant = { person: string; role: Exclude<Role, "owner"> };
export type Draft = { title: string; body: string; cover?: number };
export type Summary = {
  id: string;
  title: string;
  owner: string;
  updated: number;
  preview?: string;
  cover: number;
  role: Role;
};
export type DocumentRecord = Summary & Draft & { version: number; grants: Grant[] };
export type SaveHandler = (id: string, title: string, cover: number) => void;
export type Api = <T>(path?: string, method?: string, data?: unknown) => Promise<T>;
