import express from "express";
import type { ErrorRequestHandler } from "express";
import { failure, handleDocuments, requestLimit } from "./api.ts";
import { Documents } from "./repository.ts";
import { sqlite } from "./sqlite.ts";
import { initialize } from "./seed.ts";
export function createApp(file: string) {
  const app = express();
  const { database, close } = sqlite(file);
  const repo = new Documents(database);
  const ready = initialize(database);
  app.locals.close = close;
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    res.set(
      "Content-Security-Policy",
      "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; object-src 'none'",
    );
    next();
  });
  app.use(
    "/api/documents",
    express.json({ limit: requestLimit, inflate: false }),
    async (req, res) => {
      await ready;
      const { status, data } = await handleDocuments(repo, {
        method: req.method,
        path: req.baseUrl + req.path,
        actor: req.get("X-User"),
        body: req.body,
      });
      res.set("Cache-Control", "no-store").status(status).json(data);
    },
  );
  app.use(express.static("dist"));
  const errors: ErrorRequestHandler = (err, _req, res, _next) => {
    const { status, data } = failure(err);
    res.set("Cache-Control", "no-store").status(status).json(data);
  };
  app.use(errors);
  return app;
}
