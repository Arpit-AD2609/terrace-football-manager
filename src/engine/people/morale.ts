import { clamp, mean } from "../core/math.ts";
import type { SquadStatus } from "../model/constants.ts";
import type { Player } from "../model/types.ts";
import { overall } from "../ratings/roleRating.ts";

export const MORALE_BANDS = ["Abysmal", "Low", "Okay", "Good", "Superb"] as const;
export type MoraleBand = (typeof MORALE_BANDS)[number];

export function moraleBand(morale: number): MoraleBand {
  if (morale < 20) return "Abysmal";
  if (morale < 40) return "Low";
  if (morale < 60) return "Okay";
  if (morale < 80) return "Good";
  return "Superb";
}

/** Changes morale with a visible reason (US4: every change is explained). */
export function addMorale(p: Player, delta: number, reason: string, week: number): void {
  const rounded = Math.round(delta);
  if (rounded === 0) return;
  p.state.morale = clamp(p.state.morale + rounded, 0, 100);
  p.state.moraleLog.push({ week, delta: rounded, reason });
  if (p.state.moraleLog.length > 12) p.state.moraleLog.splice(0, p.state.moraleLog.length - 12);
}

/** Minutes per match a player expects from his status. */
export const EXPECTED_MINUTES: Record<SquadStatus, number> = {
  key: 75,
  regular: 55,
  rotation: 30,
  backup: 10,
  prospect: 5,
};

/** Squad status from overall rank within the club (recomputed each week for AI and at career start). */
export function assignStatuses(squad: Player[], seasonStartDate: string): void {
  const startYear = Number(seasonStartDate.slice(0, 4));
  const ranked = [...squad].sort((a, b) => overall(b) - overall(a));
  ranked.forEach((p, i) => {
    const age = startYear - Number(p.birthDate.slice(0, 4));
    let status: SquadStatus = i < 6 ? "key" : i < 13 ? "regular" : i < 19 ? "rotation" : "backup";
    if (age <= 20 && i >= 11) status = "prospect";
    p.state.status = status;
  });
}

/**
 * Weekly morale update after a matchday: results, individual performance, playing time compared
 * with status, and a gentle drift back toward a neutral level.
 */
export function weeklyMorale(
  squad: Player[],
  week: number,
  result: "W" | "D" | "L" | null,
  ratings: Record<string, number>,
  minutes: Record<string, number>,
  opts: { moraleRecovery: number; egoTolerance: number },
): void {
  for (const p of squad) {
    if (p.state.absence) continue;
    const played = minutes[p.id] ?? 0;
    p.state.recentMinutes.push(played);
    if (p.state.recentMinutes.length > 4) p.state.recentMinutes.shift();

    if (result) {
      const involvement = played > 0 ? 1.2 : 0.6;
      const resilience = 1 - (p.personality.resilience - 10) * 0.03;
      if (result === "W") addMorale(p, 4 * involvement, "Team win", week);
      else if (result === "L") addMorale(p, -4 * involvement * resilience, "Team defeat", week);
    }
    const rating = ratings[p.id];
    if (rating !== undefined && played >= 30) {
      if (rating >= 7.6) addMorale(p, 3, "Excellent personal performance", week);
      else if (rating <= 5.6) addMorale(p, -3, "Poor personal performance", week);
    }

    // Playing time vs status (only once we have a few weeks of data).
    if (p.state.recentMinutes.length >= 3 && !p.state.injury && p.state.suspension === 0) {
      const avg = mean(p.state.recentMinutes);
      const expected = EXPECTED_MINUTES[p.state.status];
      const shortfall = expected - avg;
      if (shortfall > 25) {
        const ego = 0.6 + p.personality.ego / 20;
        addMorale(
          p,
          ((-shortfall / 12) * ego) / opts.egoTolerance,
          "Unhappy with playing time",
          week,
        );
      } else if (avg > expected + 30 && p.state.status !== "key") {
        addMorale(p, 2, "Enjoying more football than expected", week);
      }
    }

    // Drift toward a neutral 62.
    const drift = (62 - p.state.morale) * 0.08 * (p.state.morale < 62 ? opts.moraleRecovery : 1);
    if (Math.abs(drift) >= 1) {
      p.state.morale = clamp(p.state.morale + drift, 0, 100);
    }
  }
}

export type TalkTopic = "praise" | "reassure" | "challenge" | "playingTime";

export const TALK_TOPICS: { id: TalkTopic; label: string; hint: string }[] = [
  { id: "praise", label: "Praise his form", hint: "Works when he has earned it." },
  { id: "reassure", label: "Reassure him", hint: "Helps a player whose confidence is low." },
  { id: "challenge", label: "Challenge him to do more", hint: "Can fire him up, or backfire." },
  { id: "playingTime", label: "Discuss playing time", hint: "Explain his role in the squad." },
];

export const TALK_COOLDOWN_WEEKS = 3;

/**
 * A one-to-one conversation. Outcome depends on context, personality and the manager's
 * man-management (`bonus`, from managerMods). Returns a short report line.
 */
export function talkToPlayer(
  p: Player,
  topic: TalkTopic,
  week: number,
  roll: number,
  bonus: number,
): { success: boolean; message: string } {
  p.state.lastTalkWeek = week;
  const form = p.state.form.length > 0 ? mean(p.state.form) : 6.5;
  const pers = p.personality;
  let chance: number;
  switch (topic) {
    case "praise":
      chance = (form >= 6.9 ? 0.8 : 0.3) + (pers.ego - 10) * 0.01 + bonus;
      if (roll < chance) {
        addMorale(p, 6, "Praised by the manager", week);
        return { success: true, message: `${p.shortName} appreciated the praise.` };
      }
      addMorale(p, -2, "Felt the praise was hollow", week);
      return {
        success: false,
        message: `${p.shortName} knows his form hasn't been good enough. The praise fell flat.`,
      };
    case "reassure":
      chance = (p.state.morale < 55 ? 0.6 : 0.35) + (pers.resilience - 10) * 0.015 + bonus;
      if (roll < chance) {
        addMorale(p, 8, "Reassured by the manager", week);
        return { success: true, message: `${p.shortName} looks more settled after your chat.` };
      }
      addMorale(p, -1, "Unconvinced by the manager's words", week);
      return { success: false, message: `${p.shortName} listened, but didn't seem convinced.` };
    case "challenge":
      chance = 0.3 + (pers.professionalism - 10) * 0.025 + (pers.temperament - 10) * 0.02 + bonus;
      if (roll < chance) {
        addMorale(p, 5, "Fired up by the manager's challenge", week);
        p.state.perfMods.push({
          value: 1.03,
          weeksLeft: 2,
          reason: "Responding to your challenge",
        });
        return {
          success: true,
          message: `${p.shortName} took the challenge personally, in a good way.`,
        };
      }
      addMorale(p, pers.temperament < 8 ? -12 : -7, "Resented being challenged", week);
      return {
        success: false,
        message:
          pers.temperament < 8
            ? `${p.shortName} reacted angrily and stormed out.`
            : `${p.shortName} didn't take the criticism well.`,
      };
    case "playingTime": {
      const avg =
        p.state.recentMinutes.length > 0
          ? mean(p.state.recentMinutes)
          : EXPECTED_MINUTES[p.state.status];
      const fair = avg >= EXPECTED_MINUTES[p.state.status] - 15;
      chance = (fair ? 0.7 : 0.4) - (pers.ego - 10) * 0.02 + bonus;
      if (roll < chance) {
        addMorale(p, 5, "Accepts his role in the squad", week);
        return {
          success: true,
          message: `${p.shortName} understands his role and will keep working.`,
        };
      }
      addMorale(p, -5, "Disagrees about his playing time", week);
      return { success: false, message: `${p.shortName} still feels he deserves more minutes.` };
    }
  }
}
