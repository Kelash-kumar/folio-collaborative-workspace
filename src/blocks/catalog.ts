import type { Editor, JSONContent } from "@tiptap/react";
import { closeHistory } from "@tiptap/pm/history";
import { TextSelection } from "@tiptap/pm/state";
import {
  CalendarDays,
  ClipboardList,
  CodeXml,
  Flag,
  Mail,
  Heading1,
  Heading2,
  Heading3,
  Info,
  Lightbulb,
  List,
  ListOrdered,
  ListTodo,
  Minus,
  Quote,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import type { calloutTones } from "../../config";

export type Block = {
  label: string;
  detail: string;
  icon: LucideIcon;
  nodes: JSONContent[];
  aliases?: string;
};
const text = (value: string) => ({ type: "text", text: value });
const paragraph = (value = "") => ({
  type: "paragraph",
  content: value ? [text(value)] : [],
});
const heading = (label = "", level = 2) => ({
  type: "heading",
  attrs: { level },
  content: label ? [text(label)] : [],
});
const taskList = (...labels: string[]) => ({
  type: "taskList",
  content: labels.map((label) => ({
    type: "taskItem",
    content: [paragraph(label)],
  })),
});
const callout = (tone: (typeof calloutTones)[number], value = "") => ({
  type: "callout",
  attrs: { tone },
  content: value ? [text(value)] : [],
});
const list = (type: "bulletList" | "orderedList") => ({
  type,
  content: [{ type: "listItem", content: [paragraph()] }],
});

export const templates: Block[] = [
  {
    label: "Email draft",
    detail: "Subject, message and sign-off",
    icon: Mail,
    nodes: [
      callout("note", "To: add recipient · Subject: add subject"),
      paragraph("Hi everyone,"),
      paragraph(),
      paragraph("Best,"),
      paragraph(),
    ],
  },
  {
    label: "Meeting notes",
    detail: "Agenda, decisions and follow-up",
    icon: ClipboardList,
    nodes: [
      callout("note", "Date: add date · Meeting: add event name · Attendees: add names"),
      heading("Agenda"),
      list("bulletList"),
      heading("Decisions"),
      paragraph(),
      heading("Action items"),
      taskList("Share notes with the team"),
    ],
  },
  {
    label: "Project brief",
    detail: "Goals, scope and milestones",
    icon: Flag,
    nodes: [
      callout("tip", "What problem are we solving, and for whom?"),
      heading("Objective"),
      paragraph(),
      heading("Scope"),
      list("bulletList"),
      heading("Milestones"),
      taskList("Agree on a first milestone", "Schedule a review"),
      heading("How we’ll measure success"),
      paragraph(),
    ],
  },
  {
    label: "Weekly plan",
    detail: "Priorities, tasks and reflection",
    icon: CalendarDays,
    nodes: [
      heading("Focus for the week"),
      paragraph(),
      heading("Top priorities"),
      taskList("Set a goal for the week", "Review open tasks", "Schedule focus time"),
      heading("Notes"),
      paragraph(),
      heading("Friday reflection"),
      callout("note", "What worked well? What would you change next week?"),
      paragraph(),
    ],
  },
];
const blocks: Block[] = [
  {
    label: "To-do list",
    detail: "Check off tasks as you go",
    icon: ListTodo,
    aliases: "todo checklist checkbox",
    nodes: [taskList("")],
  },
  {
    label: "Callout",
    detail: "Draw attention to a note",
    icon: Info,
    nodes: [callout("note")],
  },
  {
    label: "Tip",
    detail: "A helpful suggestion",
    icon: Lightbulb,
    aliases: "callout idea",
    nodes: [callout("tip")],
  },
  {
    label: "Warning",
    detail: "Flag an important risk",
    icon: TriangleAlert,
    aliases: "callout alert",
    nodes: [callout("warning")],
  },
  {
    label: "Heading 1",
    detail: "Large heading",
    icon: Heading1,
    aliases: "h1",
    nodes: [heading("", 1)],
  },
  {
    label: "Heading 2",
    detail: "Section heading",
    icon: Heading2,
    aliases: "h2",
    nodes: [heading()],
  },
  {
    label: "Heading 3",
    detail: "Small heading",
    icon: Heading3,
    aliases: "h3",
    nodes: [heading("", 3)],
  },
  {
    label: "Bullet list",
    detail: "Unordered points",
    icon: List,
    nodes: [list("bulletList")],
  },
  {
    label: "Numbered list",
    detail: "Ordered steps",
    icon: ListOrdered,
    nodes: [list("orderedList")],
  },
  {
    label: "Quote",
    detail: "A passage set apart",
    icon: Quote,
    nodes: [{ type: "blockquote", content: [paragraph()] }],
  },
  {
    label: "Code block",
    detail: "Keep spacing and line breaks",
    icon: CodeXml,
    nodes: [{ type: "codeBlock" }],
  },
  {
    label: "Divider",
    detail: "Separate two sections",
    icon: Minus,
    aliases: "line hr",
    nodes: [{ type: "horizontalRule" }, paragraph()],
  },
];
export const catalog = [...blocks, ...templates];

export function slashQuery(editor: Editor) {
  const { empty, $from } = editor.state.selection;
  if (
    !empty ||
    $from.depth !== 1 ||
    $from.parent.type.name !== "paragraph" ||
    $from.parentOffset !== $from.parent.content.size ||
    $from.parentOffset > 40
  )
    return null;
  const value = $from.parent.textContent;
  return /^\/[\w -]*$/.test(value) && value.length === $from.parentOffset ? value.slice(1) : null;
}

export function insertBlock(editor: Editor, block: Block, slash = false) {
  if (!editor.isEditable || (slash && slashQuery(editor) === null)) return;
  const { $from, $to, empty } = editor.state.selection;
  // Replace only a command or an empty line. Keep existing text and selections intact.
  const replace =
    slash ||
    (empty &&
      $from.depth === 1 &&
      $from.parent.type.name === "paragraph" &&
      !$from.parent.content.size);
  const end = $to.depth ? $to.after(1) : $to.pos;
  const start = replace ? $from.before(1) : end;
  const nodes = block.nodes.map((node) => editor.schema.nodeFromJSON(node));
  const tr = editor.state.tr.replaceWith(start, end, nodes);
  if (!slash) closeHistory(tr);
  // Place the caret in the first empty writing area, including inside lists.
  let cursor: number | undefined;
  tr.doc.nodesBetween(
    start,
    start + nodes.reduce((sum, node) => sum + node.nodeSize, 0),
    (node, pos) => {
      if (cursor === undefined && node.isTextblock && node.content.size === 0) cursor = pos + 1;
    },
  );
  if (cursor !== undefined) tr.setSelection(TextSelection.create(tr.doc, cursor));
  editor.view.dispatch(tr.scrollIntoView());
  editor.view.focus();
}
