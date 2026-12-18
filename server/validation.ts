import type { Draft } from "../types.ts";
import sanitize from "sanitize-html";
import { calloutTones, config, covers, fonts } from "../config.ts";
export const validUser = (id: unknown): id is string => config.users.some((user) => user.id === id);
export function check(condition: unknown, status: number, message: string): asserts condition {
  if (!condition) throw Object.assign(new Error(message), { status });
}
export function content(data: Partial<Draft>) {
  const { title, body, cover } = data || {};
  check(
    cover === undefined ||
      (typeof cover === "number" &&
        Number.isInteger(cover) &&
        cover >= 0 &&
        cover <= covers.length),
    400,
    "Select an available cover.",
  );
  check(
    typeof title === "string" && title.trim() && title.length <= config.titleLimit,
    400,
    `Enter a title of 1–${config.titleLimit} characters.`,
  );
  check(
    typeof body === "string" && new TextEncoder().encode(body).length <= config.documentBytes,
    400,
    `Document limit is ${config.documentBytes / 1024} KiB.`,
  );
  return {
    title: title.trim(),
    cover,
    body: sanitize(body, {
      allowedTags: [
        "p",
        "span",
        "strong",
        "em",
        "s",
        "u",
        "h1",
        "h2",
        "h3",
        "li",
        "ol",
        "ul",
        "br",
        "blockquote",
        "hr",
        "pre",
        "code",
        "mark",
      ],
      transformTags: {
        p(tagName, attribs) {
          if (!calloutTones.some((tone) => tone === attribs["data-callout"]))
            delete attribs["data-callout"];
          return { tagName, attribs };
        },
        ul(tagName, attribs) {
          if (attribs["data-type"] !== "taskList") delete attribs["data-type"];
          return { tagName, attribs };
        },
        li(tagName, attribs) {
          if (attribs["data-type"] !== "taskItem") {
            delete attribs["data-type"];
            delete attribs["data-checked"];
          } else {
            attribs["data-checked"] = String(attribs["data-checked"] === "true");
          }
          return { tagName, attribs };
        },
        span(tagName, attribs) {
          if (!Object.hasOwn(fonts, attribs["data-font"])) delete attribs["data-font"];
          return { tagName, attribs };
        },
      },
      allowedAttributes: {
        ol: ["start"],
        p: ["data-callout"],
        ul: ["data-type"],
        li: ["data-type", "data-checked"],
        span: ["data-font"],
      },
    }),
  };
}
