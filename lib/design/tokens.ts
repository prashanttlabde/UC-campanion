/** Single source for design tokens. Mirrored in app/globals.css (@theme). */
export const tokens = {
  color: {
    ink: "#14213D",
    body: "#3B4558",
    muted: "#6B7380",
    border: "#E3E6EB",
    page: "#FFFFFF",
    surface: "#F6F7F9",
    card: "#FFFFFF",
    primary: "#1F5FAE",
    primarySoft: "#E8F0FA",
    attention: "#A9461A",
    attentionSoft: "#FBEFE8",
    hostFrom: "#22324F",
    hostTo: "#2E4A73",
  },
  radius: { card: 16, tile: 14, pill: 999, tabBar: 24 },
} as const;
