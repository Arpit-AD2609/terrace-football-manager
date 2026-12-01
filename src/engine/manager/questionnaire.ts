import type { ManagerAttr } from "../model/constants.ts";
import type { StyleId } from "../tactics/styles.ts";

export type Branch = "tactician" | "motivator" | "developer" | "dealmaker" | "conditioner";

export interface QuestionOption {
  id: string;
  label: string;
  hint: string;
  attrs: Partial<Record<ManagerAttr, number>>;
  reputation?: number;
  cheaperBranch?: Branch;
  style?: StyleId;
}

export interface Question {
  id: "playing" | "education" | "philosophy" | "dressingRoom" | "obsession" | "money" | "pressure";
  prompt: string;
  options: QuestionOption[];
}

export const QUESTIONS: Question[] = [
  {
    id: "playing",
    prompt: "How would you describe your playing days?",
    options: [
      {
        id: "topFlight",
        label: "Professional, top flight.",
        hint: "Players respect you; analysts don't.",
        attrs: { manManagement: 3, motivation: 2, tacticalKnowledge: -1 },
        reputation: 12,
        cheaperBranch: "motivator",
      },
      {
        id: "lowerLeagues",
        label: "Professional, lower leagues.",
        hint: "You know a dressing room.",
        attrs: { manManagement: 2, fitnessCoaching: 1, motivation: 1 },
        reputation: 6,
      },
      {
        id: "sunday",
        label: "Sunday league.",
        hint: "Everything to prove.",
        attrs: { adaptability: 2, motivation: 1, tacticalKnowledge: 1 },
        reputation: 0,
      },
      {
        id: "never",
        label: "Never played, always watched.",
        hint: "You see what others miss.",
        attrs: { tacticalKnowledge: 3, setPieces: 1, manManagement: -2 },
        reputation: -2,
        cheaperBranch: "tactician",
      },
    ],
  },
  {
    id: "education",
    prompt: "Where did you learn to coach?",
    options: [
      {
        id: "proLicence",
        label: "The full coaching licence pathway.",
        hint: "Thorough, by the book.",
        attrs: { tacticalKnowledge: 2, defensiveCoaching: 1, attackingCoaching: 1 },
        reputation: 4,
      },
      {
        id: "academy",
        label: "Years in a youth academy.",
        hint: "Young players trust you.",
        attrs: { youthDevelopment: 3, manManagement: 1 },
        cheaperBranch: "developer",
      },
      {
        id: "analyst",
        label: "As a performance analyst.",
        hint: "Numbers first.",
        attrs: { tacticalKnowledge: 2, setPieces: 2, fitnessCoaching: 1, manManagement: -1 },
      },
      {
        id: "selfTaught",
        label: "Self-taught, on the job.",
        hint: "Unorthodox and quick to adapt.",
        attrs: { adaptability: 3, motivation: 1 },
      },
    ],
  },
  {
    id: "philosophy",
    prompt: "What does your ideal team look like?",
    options: [
      {
        id: "possession",
        label: "We keep the ball.",
        hint: "Patience, passing, control.",
        attrs: { attackingCoaching: 2, tacticalKnowledge: 1 },
        style: "possession",
      },
      {
        id: "press",
        label: "We hunt the ball.",
        hint: "Energy and aggression.",
        attrs: { fitnessCoaching: 2, motivation: 1 },
        style: "highPress",
      },
      {
        id: "counter",
        label: "We strike on the break.",
        hint: "Compact, then fast.",
        attrs: { defensiveCoaching: 2, tacticalKnowledge: 1 },
        style: "counter",
      },
      {
        id: "pragmatic",
        label: "Whatever wins on Saturday.",
        hint: "No dogma.",
        attrs: { adaptability: 2, setPieces: 1 },
        style: "direct",
      },
    ],
  },
  {
    id: "dressingRoom",
    prompt: "A senior player sulks after being dropped. You…",
    options: [
      {
        id: "arm",
        label: "Put an arm round him.",
        hint: "Warm, patient.",
        attrs: { manManagement: 2, motivation: 1 },
      },
      {
        id: "demand",
        label: "Tell him to earn it back.",
        hint: "Demanding, firm.",
        attrs: { motivation: 2, manManagement: -1, defensiveCoaching: 1 },
      },
      {
        id: "data",
        label: "Show him the data.",
        hint: "Calm and factual.",
        attrs: { tacticalKnowledge: 1, manManagement: 1 },
      },
      {
        id: "group",
        label: "Let the squad leaders handle it.",
        hint: "Democratic.",
        attrs: { manManagement: 1, adaptability: 1 },
      },
    ],
  },
  {
    id: "obsession",
    prompt: "What do you obsess over at 2 a.m.?",
    options: [
      {
        id: "setPieces",
        label: "Set-piece routines.",
        hint: "Every corner is a chance.",
        attrs: { setPieces: 4 },
        cheaperBranch: "tactician",
      },
      {
        id: "fitness",
        label: "GPS and recovery data.",
        hint: "Fresh legs win games.",
        attrs: { fitnessCoaching: 4 },
        cheaperBranch: "conditioner",
      },
      {
        id: "youth",
        label: "The under-18s' results.",
        hint: "The future matters.",
        attrs: { youthDevelopment: 3, attackingCoaching: 1 },
        cheaperBranch: "developer",
      },
      {
        id: "opposition",
        label: "Next week's opponent.",
        hint: "Know their weaknesses.",
        attrs: { tacticalKnowledge: 2, defensiveCoaching: 2 },
      },
    ],
  },
  {
    id: "money",
    prompt: "The chairman asks how you'd use a modest budget.",
    options: [
      {
        id: "bargains",
        label: "Bargains nobody else has spotted.",
        hint: "Frugal and shrewd.",
        attrs: { negotiation: 3 },
        cheaperBranch: "dealmaker",
      },
      {
        id: "oneStar",
        label: "One proven star.",
        hint: "Ambitious.",
        attrs: { negotiation: 1, manManagement: 1 },
        reputation: 2,
      },
      {
        id: "academy",
        label: "Invest in the academy.",
        hint: "Long-term thinking.",
        attrs: { youthDevelopment: 2, negotiation: 1 },
      },
      {
        id: "loyal",
        label: "Back the players we have.",
        hint: "Loyal.",
        attrs: { manManagement: 2, motivation: 1 },
      },
    ],
  },
  {
    id: "pressure",
    prompt: "Three defeats in a row. How do you react?",
    options: [
      {
        id: "thrive",
        label: "I come alive under pressure.",
        hint: "Defiant.",
        attrs: { motivation: 3 },
      },
      {
        id: "calm",
        label: "Stay calm and trust the process.",
        hint: "Steady.",
        attrs: { tacticalKnowledge: 1, manManagement: 1, adaptability: 1 },
      },
      {
        id: "rethink",
        label: "Rip it up and change the system.",
        hint: "Flexible.",
        attrs: { adaptability: 3 },
      },
      {
        id: "work",
        label: "Double training sessions.",
        hint: "Graft.",
        attrs: { fitnessCoaching: 2, motivation: 1 },
      },
    ],
  },
];

export type Answers = Partial<Record<Question["id"], string>>;

export function answeredOption(answers: Answers, id: Question["id"]): QuestionOption | undefined {
  const q = QUESTIONS.find((x) => x.id === id);
  return q?.options.find((o) => o.id === answers[id]);
}

/** True when every question has a valid answer. */
export function answersComplete(answers: Answers): boolean {
  return QUESTIONS.every((q) => q.options.some((o) => o.id === answers[q.id]));
}
