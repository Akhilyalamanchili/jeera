export type WorkspaceColor = {
  accent: string;
  ink: string;
  soft: string;
};

const palette: WorkspaceColor[] = [
  { accent: "#3574F0", ink: "#1F5BD8", soft: "#E8F0FE" },
  { accent: "#2E9B57", ink: "#1E7A42", soft: "#E6F4EB" },
  { accent: "#D17A00", ink: "#A55F00", soft: "#FBF0DC" },
  { accent: "#8C5CF5", ink: "#6B3FD4", soft: "#EFE9FD" },
  { accent: "#0F8A80", ink: "#0A6B63", soft: "#E2F3F1" },
  { accent: "#D0534E", ink: "#A83C38", soft: "#FBEAE9" },
  { accent: "#B84CA6", ink: "#8E3580", soft: "#F7E9F4" },
  { accent: "#C99A0A", ink: "#967300", soft: "#FAF2D9" },
  { accent: "#3F7C8F", ink: "#2C5F6F", soft: "#E7F2F5" },
  { accent: "#6E8B3D", ink: "#506828", soft: "#EEF4E4" },
];

export function workspaceColorFor(value: string): WorkspaceColor {
  let hash = 0;
  for (const character of value)
    hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  return palette[hash % palette.length];
}
