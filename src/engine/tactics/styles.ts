import type { AttrKey } from "../model/constants.ts";

/** Each instruction is a 1–5 scale; 3 is neutral. */
export interface Instructions {
  mentality: number; // 1 very defensive … 5 very attacking
  pressing: number; // 1 stand off … 5 press everything
  tempo: number; // 1 patient … 5 fast
  width: number; // 1 narrow … 5 wide
  directness: number; // 1 short … 5 long balls
  line: number; // 1 very deep … 5 very high
}

export const INSTRUCTION_KEYS = [
  "mentality",
  "pressing",
  "tempo",
  "width",
  "directness",
  "line",
] as const satisfies readonly (keyof Instructions)[];

export const INSTRUCTION_LABELS: Record<keyof Instructions, { name: string; scale: string[] }> = {
  mentality: {
    name: "Mentality",
    scale: ["Very defensive", "Cautious", "Balanced", "Positive", "Very attacking"],
  },
  pressing: { name: "Pressing", scale: ["Stand off", "Low", "Medium", "High", "Relentless"] },
  tempo: { name: "Tempo", scale: ["Very patient", "Patient", "Normal", "Quick", "Very fast"] },
  width: { name: "Width", scale: ["Very narrow", "Narrow", "Normal", "Wide", "Very wide"] },
  directness: {
    name: "Passing",
    scale: ["Very short", "Short", "Mixed", "Direct", "Long ball"],
  },
  line: { name: "Defensive line", scale: ["Very deep", "Deep", "Normal", "High", "Very high"] },
};

export const STYLE_IDS = ["possession", "counter", "highPress", "direct", "lowBlock"] as const;
export type StyleId = (typeof STYLE_IDS)[number];

export interface StyleDef {
  id: StyleId;
  name: string;
  instructions: Instructions;
  /** Attributes the style relies on, used for the squad's style suitability. */
  relies: Partial<Record<AttrKey, number>>;
  description: string;
}

export const STYLES: Record<StyleId, StyleDef> = {
  possession: {
    id: "possession",
    name: "Possession",
    instructions: { mentality: 3, pressing: 3, tempo: 2, width: 4, directness: 2, line: 4 },
    relies: { passing: 3, firstTouch: 2, composure: 2, vision: 2, decisions: 1 },
    description: "Keep the ball, move it patiently and wear opponents down.",
  },
  counter: {
    id: "counter",
    name: "Counter-attack",
    instructions: { mentality: 2, pressing: 2, tempo: 5, width: 2, directness: 4, line: 2 },
    relies: { pace: 3, positioning: 2, offTheBall: 2, finishing: 1, marking: 1 },
    description: "Sit compact, win it back and break quickly into space.",
  },
  highPress: {
    id: "highPress",
    name: "High press",
    instructions: { mentality: 4, pressing: 5, tempo: 4, width: 3, directness: 3, line: 5 },
    relies: { workRate: 3, stamina: 3, pace: 2, aggression: 1, decisions: 1 },
    description: "Hunt the ball high up the pitch. Exhausting, but suffocating.",
  },
  direct: {
    id: "direct",
    name: "Direct",
    instructions: { mentality: 4, pressing: 3, tempo: 4, width: 4, directness: 5, line: 3 },
    relies: { heading: 2, strength: 2, crossing: 2, jumping: 2, workRate: 1 },
    description: "Get it forward early: crosses, knock-downs and second balls.",
  },
  lowBlock: {
    id: "lowBlock",
    name: "Low block",
    instructions: { mentality: 1, pressing: 2, tempo: 2, width: 2, directness: 3, line: 1 },
    relies: { positioning: 3, marking: 3, tackling: 2, heading: 1, workRate: 1 },
    description: "Defend deep and narrow, frustrate, and pinch something on the break.",
  },
};
