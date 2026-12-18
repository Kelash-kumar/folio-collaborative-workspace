import { Mark } from "@tiptap/react";
import { fonts } from "../config";

// Store a known font name rather than arbitrary inline styles.
export const FontMark = Mark.create({
  name: "fontFamily",
  addAttributes() {
    return { family: { default: null, rendered: false } };
  },
  parseHTML() {
    return [
      {
        tag: "span[data-font]",
        getAttrs: (element) => {
          const family = element.getAttribute("data-font");
          return family && Object.hasOwn(fonts, family) ? { family } : false;
        },
      },
    ];
  },
  renderHTML({ mark }) {
    const family = mark.attrs.family as keyof typeof fonts;
    return ["span", { "data-font": family, style: "font-family: " + fonts[family] }, 0];
  },
});
