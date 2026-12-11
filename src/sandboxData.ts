export type SandboxMaterial = {
  id: string;
  label: string;
  mass: number;
  bounce: number;
  drag: number;
  health: number;
  color: number;
  accent: number;
  shape: "box" | "circle" | "panel" | "barrel" | "ramp" | "machine" | "spring";
};

export const sandboxMaterials: SandboxMaterial[] = [
  { id: "wood", label: "Wood", mass: 2, bounce: 0.12, drag: 90, health: 65, color: 0x9b6946, accent: 0xe7bd7d, shape: "box" },
  { id: "metal", label: "Metal", mass: 6, bounce: 0.08, drag: 45, health: 180, color: 0x7d91a8, accent: 0xd1e4f2, shape: "box" },
  { id: "glass", label: "Glass", mass: 1.5, bounce: 0.04, drag: 70, health: 28, color: 0x76c7db, accent: 0xd8fbff, shape: "panel" },
  { id: "rubber", label: "Rubber", mass: 1, bounce: 0.82, drag: 30, health: 55, color: 0xd777b8, accent: 0xffc7ea, shape: "circle" },
  { id: "barrel", label: "Barrel", mass: 3, bounce: 0.22, drag: 55, health: 95, color: 0x547b62, accent: 0xb9db88, shape: "barrel" },
  { id: "ramp", label: "Ramp", mass: 7, bounce: 0.06, drag: 110, health: 160, color: 0x8c7661, accent: 0xe0c28f, shape: "ramp" },
  { id: "battery", label: "Battery", mass: 2, bounce: 0.08, drag: 70, health: 75, color: 0xe2b849, accent: 0xffef9c, shape: "machine" },
  { id: "fan", label: "Fan", mass: 3, bounce: 0.1, drag: 65, health: 85, color: 0x4988a9, accent: 0x93e2e8, shape: "machine" },
  { id: "wheel", label: "Wheel", mass: 2.5, bounce: 0.48, drag: 40, health: 100, color: 0x3c465d, accent: 0xb3c2d8, shape: "circle" },
  { id: "spring", label: "Spring", mass: 1.2, bounce: 1.05, drag: 20, health: 45, color: 0x6c64c7, accent: 0xc3baff, shape: "spring" },
];

export const sandboxTools = [
  { id: "grab", label: "Grab & move", icon: "↔", hint: "Click and drag anything" },
  { id: "freeze", label: "Freeze", icon: "❄", hint: "Click an object to lock/unlock it" },
  { id: "eraser", label: "Eraser", icon: "⌫", hint: "Click an object to remove it" },
  { id: "blast", label: "Pulse", icon: "✦", hint: "Click to push nearby objects away" },
  { id: "repair", label: "Repair", icon: "+", hint: "Click an object or bot to heal it" },
] as const;

export type SandboxToolId = (typeof sandboxTools)[number]["id"];

export type SandboxSavedEntity = {
  kind: string;
  x: number;
  y: number;
  angle: number;
  scaleX: number;
  scaleY: number;
  frozen: boolean;
  health: number;
};
