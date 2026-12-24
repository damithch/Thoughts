import { Platform } from "react-native";

// Garden theme (matches the web dashboard): warm oat page, white cards, deep forest actions,
// coral for speaking and alerts, sun yellow for progress.
export const colors = {
  page: "#F6F3EA",
  card: "#FFFFFF",
  cardSoft: "#FBF9F3",
  field: "#F1EEE4",
  border: "rgba(30, 42, 34, 0.10)",
  ink: "#1D2A22",
  inkSoft: "#55625A",
  inkFaint: "#9AA39C",
  label: "#2F6B45",
  action: "#1F3A2A",
  actionText: "#F2FBF4",
  accent: "#2F7A4A",
  danger: "#B42318",
  dangerSoft: "#FDE3DF",
  high: { bg: "#FDE3DF", fg: "#8A2E24" },
  medium: { bg: "#FDF0CF", fg: "#6E4B07" },
  low: { bg: "#EFEBE0", fg: "#3F4C44" },
  // Garden scene
  coral: "#F2786B",
  sun: "#F7C548",
  sky: "#DCEBF3",
  soil: "#7A5236",
  soilDeep: "#5E3F2B",
  leaf: "#3E9B5F",
  sprout: "#57B374",
  seed: "#8FBF7A",
  bareSoil: "#E7DED3",
  grownSoil: "#E4EFE5",
};

// Rounded sans in place of the old serif. Uses the phone's own font, so nothing downloads.
export const fonts = {
  display: Platform.select({ android: "sans-serif-medium", ios: "System", default: "system-ui" }) as string,
};

export const radius = {
  card: 22,
  field: 14,
  pill: 999,
};
