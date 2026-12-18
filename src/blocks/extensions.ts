import { Mark, Node } from "@tiptap/react";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { calloutTones } from "../../config";

// Save only the task state. Tiptap builds the interactive checkbox on render.
const Task = TaskItem.extend({
  renderHTML({ HTMLAttributes }) {
    return ["li", { ...HTMLAttributes, "data-type": this.name }, 0];
  },
});

const Callout = Node.create({
  name: "callout",
  group: "block",
  content: "inline*",
  defining: true,
  addAttributes() {
    return { tone: { default: "note", rendered: false } };
  },
  parseHTML() {
    return calloutTones.map((tone) => ({
      tag: 'p[data-callout="' + tone + '"]',
      priority: 60,
      attrs: { tone },
    }));
  },
  renderHTML({ node }) {
    return ["p", { "data-callout": node.attrs.tone }, 0];
  },
  addKeyboardShortcuts() {
    return {
      Backspace: () => {
        const { empty, $from } = this.editor.state.selection;
        return (
          empty &&
          $from.parent.type.name === this.name &&
          $from.parentOffset === 0 &&
          this.editor.commands.setParagraph()
        );
      },
    };
  },
});

const Highlight = Mark.create({
  name: "highlight",
  parseHTML: () => [{ tag: "mark" }],
  renderHTML: () => ["mark", 0],
  addKeyboardShortcuts() {
    return { "Mod-Shift-h": () => this.editor.commands.toggleMark(this.name) };
  },
});

export const writingExtensions = [TaskList, Task, Callout, Highlight];
