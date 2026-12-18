export const fonts = {
  Inter: '"Inter Variable",Arial,sans-serif',
  Manrope: "Manrope,Arial,sans-serif",
  "Source Serif": '"Source Serif 4 Variable", Georgia,serif',
  Georgia: "Georgia,serif",
  Arial: "Arial,sans-serif",
  Verdana: "Verdana,sans-serif",
  "Times New Roman": '"Times New Roman",serif',
  "JetBrains Mono": '"JetBrains Mono",monospace',
} as const;

// Cover IDs are persisted. Append new entries without reordering existing ones.
export const covers = [
  { name: "Sunset valley", src: "/hills.svg" },
  { name: "Sage meadows", src: "/dunes.svg" },
  { name: "Alpine dusk", src: "/peaks.svg" },
  { name: "Quiet coast", src: "/coast.svg" },
] as const;
export const calloutTones = ["note", "tip", "warning"] as const;

export const config = {
  brand: "Folio",
  defaultTitle: "Untitled document",
  recentLimit: 12,
  titleLimit: 120,
  importBytes: 65536,
  documentBytes: 524288,
  documentLimit: 250,
  saveDelay: 550,
  users: [
    { id: "maya", name: "Maya Chen", color: "#ffd7bd" },
    { id: "leo", name: "Leo Park", color: "#c7e3d4" },
    { id: "nina", name: "Nina Patel", color: "#ded5fa" },
  ],
};
