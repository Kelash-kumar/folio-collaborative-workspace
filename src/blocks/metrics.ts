import type { Editor } from "@tiptap/react";

export function documentMetrics(editor: Editor) {
  let words = 0,
    tasks = 0,
    completed = 0;
  editor.state.doc.descendants((node) => {
    if (node.type.name === "taskItem") {
      tasks++;
      if (node.attrs.checked) completed++;
    }
    if (!node.isTextblock) return true;
    words += node.textBetween(0, node.content.size, "", " ").match(/\S+/g)?.length ?? 0;
    return false;
  });
  return { words, tasks, completed };
}

export type Metrics = ReturnType<typeof documentMetrics>;

export function plainText(editor: Editor) {
  return editor.getText({
    textSerializers: {
      taskList: ({ node }) => {
        const rows: string[] = [];
        node.forEach((item) =>
          rows.push(
            (item.attrs.checked ? "[x] " : "[ ] ") +
              item.textBetween(0, item.content.size, "\n", "\n"),
          ),
        );
        return rows.join("\n");
      },
    },
  });
}
