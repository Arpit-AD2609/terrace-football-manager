# Terrace: product specification

> "Terrace" is a working title. Status: **approved**, revision 3 (2026-12-01). M1 implemented; see [STATUS.md](STATUS.md).
>
> - Revision 2 added position-specific attributes, roles, team playstyles, training, personality, morale, fitness, injuries and random events.
> - Revision 3 adds club finances, a multi-season career, the manager profile (questionnaire, hidden potential, attributes, skill tree), reputation and the job market, transfers, and a fictional second division. Work is split into three playable milestones (section 4).

## 1. Vision

A retro, browser-based, single-player football management **career** game. You create a manager with a background, a hidden potential and your own strengths, then take over a lower Premier League club in 2025/26. You shape **how your team plays** (formation, playstyle, player roles), **develop** players through weekly training, **manage people** (morale, egos, life events) and **run the club's finances** within the rules. Over multiple seasons, overachieving builds your reputation until bigger clubs come calling. Our own probability-based simulation produces every result, narrated through live text commentary.

It feels like a classic 1990s/2000s management game: dense tables, keyboard-friendly navigation and tense match text. It has its own visual identity and copies no existing game's screens or assets.

## 2. Principles

1. **Offline and free.** No AI models, paid APIs, accounts or network calls during play.
2. **Decisions matter, with trade-offs.** Roles, styles, training and man-management measurably change outcomes. No single setting always wins.
3. **Ability first, emotions second.** Morale, personality and events change performance, but within bounds, so a good squad stays good.
4. **Believable, not a replay.** Results look like real football but do not replay what actually happened in 2025/26.
5. **Data kept separate from the game.** The engine plays any valid data pack. The public repo ships a fictional pack, and the real-player pack is built locally (see section 8).
6. **Respect for real people.** Invented sensitive storylines are never attached to real, named individuals (section 8).
7. **Skill beats luck.** Manager potential and attributes amplify good decisions; they never replace them. A low-potential manager who decides well can still succeed.
8. **Playable at every milestone.** Each milestone is a complete, tested game; later milestones extend it.

## 3. Game model

### 3.1 Player attributes (1–20 scale)

Every player has the same attribute set, so any player can be judged in any position or role. **Position and role decide which attributes count.**

| Group           | Attributes                                                                                   | Who they matter for                                 |
| --------------- | -------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Technical (9)   | Finishing, Long Shots, Passing, Crossing, Dribbling, First Touch, Tackling, Marking, Heading | Outfield players                                    |
| Mental (7)      | Vision, Decisions, Positioning, Off the Ball, Composure, Work Rate, Aggression               | Everyone                                            |
| Physical (4)    | Pace, Stamina, Strength, Jumping                                                             | Everyone                                            |
| Goalkeeping (6) | Handling, Reflexes, One-on-Ones, Aerial Reach, Command of Area, Distribution                 | Goalkeepers (outfield players have very low values) |

**Hidden personality** (1–20, shown only through scout-style descriptions such as "Model professional" or "Hot-headed"):
Professionalism, Temperament, Adaptability, Big-Game Nerve, Resilience, **Ego** (how much the player expects to be treated as a star; high-Ego players test managers with low Man-Management).

**Potential** (hidden): the ability ceiling a player can reach, which matters from M2 onwards when players develop across seasons.

**Changing state:** Morale (5 levels: Abysmal, Low, Okay, Good, Superb), Condition (0–100%), injury/suspension/absence status, role familiarity per role (0–100), and season stats.

### 3.2 Positions and roles

Each player has a natural position and may have secondary positions. Each tactical slot has a position and a **role**. A player's **role rating** combines his attributes (weighted by the role's key attributes), position fit and familiarity with the role.

| Position   | Roles                                                        | Key attributes (examples)                                                          |
| ---------- | ------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| GK         | Shot Stopper, Sweeper Keeper                                 | Reflexes, Handling / One-on-Ones, Distribution, Pace                               |
| CB         | Stopper, Ball-Playing CB, Covering CB                        | Tackling, Strength, Heading / Passing, Composure / Positioning, Pace               |
| FB/WB      | Defensive Full-Back, Attacking Wing-Back, Inverted Full-Back | Marking, Positioning / Crossing, Stamina / Passing, Decisions                      |
| DM         | Anchor, Deep Playmaker, Ball-Winner                          | Positioning, Marking / Passing, Vision / Tackling, Aggression                      |
| CM         | Box-to-Box, Creative Playmaker, Ball-Winning CM              | Stamina, Work Rate / Vision, Passing / Tackling, Work Rate                         |
| AM         | Advanced Playmaker, Shadow Striker                           | Vision, First Touch / Off the Ball, Finishing                                      |
| Wide (W/M) | Winger, Inside Forward, Wide Playmaker                       | Crossing, Pace / Dribbling, Finishing / Passing, Vision                            |
| ST         | Target Forward, Poacher, Pressing Forward, False Nine        | Heading, Strength / Finishing, Off the Ball / Work Rate, Stamina / Passing, Vision |

In the match engine, roles decide **how involved** a player is (share of possession, chance creation, shots), how much he **presses and covers**, and his **stamina cost**. Example: two Creative Playmakers in midfield create more chances but leave the defence more exposed.

### 3.3 Team playstyle and instructions

The manager picks a **playstyle preset** and can adjust each instruction underneath it:

| Preset         | Mentality | Pressing  | Tempo | Width  | Passing | Def. line |
| -------------- | --------- | --------- | ----- | ------ | ------- | --------- |
| Possession     | Balanced  | Medium    | Slow  | Wide   | Short   | High      |
| Counter-Attack | Cautious  | Low       | Fast  | Narrow | Direct  | Deep      |
| High Press     | Positive  | Very high | Fast  | Medium | Mixed   | Very high |
| Direct         | Positive  | Medium    | Fast  | Wide   | Long    | Medium    |
| Low Block      | Defensive | Low       | Slow  | Narrow | Mixed   | Very deep |

Every instruction has a trade-off. For example, a high press wins the ball back higher up the pitch but drains Condition and leaves space behind; a deep line concedes fewer chances in behind but invites shots from distance.

**Style suitability:** each style relies on certain attributes (High Press needs Work Rate, Stamina and Pace). The squad's fit is shown on the tactics screen.

**Team familiarity** (0–100%) with the current formation and playstyle grows through training and matches, and drops when you change things often. Low familiarity reduces performance.

### 3.4 Time, training and development

The season runs in **weeks**: training → events → matchday. There are 38 matchdays, one per week, in the real 2025/26 match order where available, otherwise a generated schedule.

Each week the manager sets:

- **Team focus**: Tactical (style and formation familiarity), Attacking, Defending, Fitness, Recovery, or Match Prep (a small one-match bonus against the next opponent).
- **Individual focus** per player (optional): **learn a role** (raises role familiarity) or **improve an attribute group**.
- **Intensity**: Light, Normal or Hard. Hard means faster progress but more fatigue and injury risk.

Progress depends on age (young players learn fastest; players over 30 may decline physically), Professionalism, Adaptability (for roles), Morale, and how far below his potential the player is. Attribute changes within one season are small (typically 0 to +3, and possibly negative for veterans). Role familiarity changes faster (a new role learned over about 6–10 weeks).

### 3.5 Morale and personality

Morale moves with:

- results;
- playing time compared with what the player expects from his **squad status** (Key Player, Regular, Rotation, Backup, Prospect);
- individual performances;
- events and the manager's choices in them;
- **player conversations** (praise, reassure, challenge, discuss playing time; the outcome depends on personality and morale).

Effects:

- match performance changes by up to about ±8%;
- training progress changes;
- event likelihood (low-morale players are more prone to negative events).

Personality shapes reactions. For example, a low-Temperament player gets more cards and reacts badly to criticism; a high-Big-Game-Nerve player performs better in derbies and against top clubs; high Resilience means recovering faster from setbacks.

### 3.6 Fitness and injuries

- Condition drops in matches (depending on role, style and Stamina) and recovers during the week (depending on training intensity and focus).
- Playing tired players lowers performance and raises injury risk.
- Injuries happen in matches and in training. They range from knocks (days) to serious (months), with a return date. Players who have just come back from injury are rusty.
- AI clubs rotate tired players.

### 3.7 Random events

A deck of event templates, each with **trigger conditions**, a **probability**, a **duration**, **effects** (morale, availability, condition, performance, relationships) and usually **manager choices** with trade-offs. Personality changes both the odds and the outcome. Events arrive in the **inbox**.

| Category       | Examples                                                                                                               |
| -------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Squad dynamics | Training-ground fight between two players, dressing-room leader backs the manager, clique forms around an unhappy star |
| Health         | Flu sweeps the squad, minor training knock, recurring niggle                                                           |
| Form and mind  | Confidence surge after a goal run, striker's goal drought weighs on him, nerves before a big game                      |
| Career         | Unhappy about playing time, agent stirs transfer speculation, new contract demands (story only, no finances in v0.1)   |
| Personal life  | Homesickness (overseas players), new baby (positive), bereavement, mental-health struggle, relationship breakdown      |
| Club           | Board meeting about results, fan protest after a bad run, an unexpected boost to stadium atmosphere                    |

Example of a manager choice: _"Player X has asked for time away for personal reasons."_ Options: grant two weeks' leave (he's unavailable, but recovery is likely), offer support and keep him in training (he's available but at risk of a dip in form), or leave the decision to him (the outcome depends on his personality).

Rates are tuned so that the user's club sees a meaningful event about every 2–3 weeks. Serious personal-life events are rare (about 1–2 per club per season at most).

### 3.8 Clubs and finances

**Club tier** comes from squad market value and stadium size, and sets revenue, budgets, reputation and board expectations:

| Tier                     | Example expectation      | Budget level |
| ------------------------ | ------------------------ | ------------ |
| Elite                    | Title / top 4            | Very high    |
| Established              | Europe / top 8           | High         |
| Mid-table                | Top half                 | Moderate     |
| Strugglers               | Avoid relegation         | Modest       |
| 2nd division (fictional) | Promotion push / stay up | Low          |

**Revenue (per season, paid weekly or at set dates):**

- TV money: an equal share plus a merit payment by final position (much lower in the 2nd division, with "parachute" payments after relegation).
- Matchday: stadium capacity × attendance × ticket price. Attendance rises with results and reputation.
- Commercial: depends on club reputation.
- Prize money and player sales (from M2).

**Costs:** player and staff wages, transfer fees (from M2), running costs.

**Board rules (the same simple rules for every club):**

1. Wage bill at most **70% of revenue**. Going over means the board blocks new signings until it's fixed.
2. Total losses over **3 seasons** must stay under a tier-based limit. Breaking it brings a warning, then a transfer embargo, then a **points deduction**.
3. The board sets a **transfer budget and wage budget** each season from revenue, tier and owner investment. The manager can ask for more (success depends on reputation, board relationship and Negotiation).

**Financial events** (same structure as section 3.7: conditions, probability, effects, choices): new sponsor deal, owner investment or withdrawal of funding, takeover, stadium expansion (spend now, earn later), fine for a rule breach, TV deal rise, sell-on clause windfall, unexpected repair costs. For real clubs these are clearly game fiction.

The finance screen shows revenue and cost breakdown, wage-to-revenue ratio, 3-season result against the limit, and budgets. All figures are **game estimates**, not real club accounts.

### 3.9 The manager (you)

**Creation questionnaire** (about 6–8 questions):

- Background: ex-professional player, coaching badges, data analyst, Sunday-league coach, youth coach.
- Philosophy: possession, pressing, counter, pragmatic.
- Personality: calm, demanding, charismatic, studious.

Answers set your **starting attributes** and which skill-tree branches are cheaper. An ex-pro starts with higher Man-Management and reputation; an analyst starts with higher Tactical Knowledge but lower reputation.

**Hidden potential** is rolled once per career. It cannot be re-rolled, and starting a new career gives a new roll.

| Tier         | Chance | What it means                                                     |
| ------------ | ------ | ----------------------------------------------------------------- |
| Grassroots   | 45%    | Slow growth; realistic ceiling around Mid-table/Established clubs |
| Journeyman   | 35%    | Steady growth                                                     |
| Promising    | 15%    | Fast growth                                                       |
| Elite        | 4.5%   | Very fast growth; high ceiling                                    |
| Generational | 0.5%   | Exceptional growth and ceiling                                    |

Your potential is **never shown as a number**. Hints get sharper over time: press comments, board remarks, and a scouting-style range on your profile that narrows each season ("pundits rate you between Journeyman and Elite").

**Manager attributes (1–20).** These amplify decisions rather than adding flat match bonuses:

| Attribute          | Effect                                                                                               |
| ------------------ | ---------------------------------------------------------------------------------------------------- |
| Tactical Knowledge | Team familiarity grows faster; in-match changes take effect more strongly                            |
| Attacking Coaching | Better results from attacking training; small boost to chance quality when the style suits the squad |
| Defensive Coaching | Better results from defensive training; better defensive organisation                                |
| Set Pieces         | Better set-piece chances for, fewer against                                                          |
| Man-Management     | Better conversation and event outcomes; keeps high-Ego players happy                                 |
| Motivation         | Morale recovers faster after bad results; slightly stronger performances in big games                |
| Youth Development  | Players under 23 develop faster (M2)                                                                 |
| Fitness Coaching   | Better recovery; fewer training injuries                                                             |
| Negotiation        | Better transfer and contract terms (M2); more success asking the board for budget                    |
| Adaptability       | Smaller penalty when changing style or formation; settles faster at a new club (M3)                  |

**Skill tree and growth:**

- You earn **XP** from matches (wins, overachieving against the odds), milestones (clean-sheet runs, beating a top club, avoiding relegation) and season outcomes compared with expectations.
- XP buys **skill points** for attribute upgrades and **perks** in branches: Tactician, Motivator, Developer, Dealmaker, Conditioner.
- **Potential sets your XP rate and the maximum level** of each attribute. Questionnaire answers make some branches cheaper.
- Perk examples: "Second Wind" (half-time talk restores some condition), "Set-Piece Lab" (unlock custom set-piece routines), "Father Figure" (high-Ego players accept bench time better).

### 3.10 Reputation and career

- **Manager reputation** (local → national → continental → world class) rises with performance **relative to expectation**. Keeping a Struggler up counts for more than finishing 6th with an Elite squad.
- **Board relationship** per club: confidence moves with results, finances, and promises kept. Very low confidence means the sack (possible from M1, ending the career or, from M3, starting a job hunt).
- **Job market (M3):** clubs with vacancies make offers based on reputation, recent overachievement and their tier. You can also apply for vacancies. Accepting an offer moves your career to the new club; your attributes, XP and reputation carry over.
- **Starting clubs:** only lower-tier clubs (PL Strugglers, and the fictional 2nd division in M2+ as a "hard start"). Bigger clubs must be earned.
- **Career history** screen: clubs, seasons, honours, records.

### 3.11 Transfers and contracts (M2)

- Transfer windows: summer (pre-season) and January.
- Search and filter players; scouting reports reveal attributes more accurately the longer a player is scouted.
- Bids with fee, instalments and sell-on clause; clubs accept, reject or counter. Players then negotiate wages and contract length and can refuse (ambition, club reputation, playing time).
- Contracts: wage, length, squad-status promise. Breaking a playing-time promise hurts morale.
- Loans and free agents.
- AI clubs buy and sell sensibly, within the same finance rules.

### 3.12 Seasons and leagues (M2)

- **Leagues:** the Premier League (20 clubs) and a **fictional 24-club second division**, fully simulated. The bottom 3 of the PL are relegated; the top 2 of the 2nd division plus a play-off winner (3rd–6th) are promoted.
- **End of season:** awards, board review, contract expiries, retirements, ageing (development or decline depends on age, potential, minutes, training, professionalism), and **newly generated youth players** (fictional) arriving at every club.
- **Pre-season:** the board sets new objectives and budgets; the transfer window opens; friendlies are optional.
- New seasons are labelled 2026/27, 2027/28 and so on, and are entirely fictional from that point.

## 4. Scope and milestones

Each milestone is a complete, playable and tested game. The next milestone starts only after the previous one meets its success criteria (section 9).

| Milestone | Theme                                                                                           | Rough effort |
| --------- | ----------------------------------------------------------------------------------------------- | ------------ |
| **M1**    | One full season: tactics, roles, training, people, manager profile, finances                    | ~1.5–2 weeks |
| **M2**    | Multi-season: transfers, contracts, ageing, youth, fictional 2nd division, promotion/relegation | ~1–1.5 weeks |
| **M3**    | Manager career: reputation, job market, moving clubs, skill-tree progression across seasons     | ~1 week      |

### M1: one season

| #   | Feature                                                                                                                                                                       |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1  | New career: manager name, data pack, questionnaire, hidden potential roll, then a choice of **lower-tier PL clubs** (Strugglers, and Mid-table if the background earns it)    |
| F2  | Board expectations, budgets and confidence per club from its tier. Being sacked ends the career in M1                                                                         |
| F3  | Squad screen: sortable table with position, age, condition, morale, status, overall and role ratings, season stats                                                            |
| F4  | Player profile: attributes by group, personality description, positions, role ratings and familiarity, morale and its reasons, injury/absence history, season stats           |
| F5  | Tactics: formation (at least 4-4-2, 4-3-3, 4-2-3-1, 3-5-2, 5-3-2, 4-1-4-1, 3-4-3), XI and 7 substitutes, a **role per slot**, playstyle preset plus 6 adjustable instructions |
| F6  | Fit indicators: player fit for position and role, squad fit for style, team familiarity                                                                                       |
| F7  | Weekly training screen: team focus, intensity, individual role/attribute focus, and a training report (progress, fatigue, injuries)                                           |
| F8  | Morale and squad status; player conversations with personality-dependent outcomes                                                                                             |
| F9  | Fitness and injuries (match and training), with a medical overview                                                                                                            |
| F10 | Random events with manager choices via the **inbox**, including the respectful handling of sensitive events (section 8)                                                       |
| F11 | Fixture list for 38 matchdays                                                                                                                                                 |
| F12 | Match day: live text commentary (speed control, pause, skip) or quick-sim                                                                                                     |
| F13 | In-match: up to 5 substitutions (3 windows plus half-time) and changes to roles, style or instructions while paused                                                           |
| F14 | Match events: goals and assists, shots, saves, cards, injuries, substitutions; live stats (shots, on target, possession); player match ratings                                |
| F15 | Suspensions: a red card means a 1-match ban; 5 yellows means a 1-match ban                                                                                                    |
| F16 | All other matches simulated. AI clubs handle selection, roles, rotation, training and events automatically                                                                    |
| F17 | League table with PL tiebreakers and form; matchday results screen                                                                                                            |
| F18 | Season stats and leaders (goals, assists, average rating, cards)                                                                                                              |
| F19 | Autosave every week; continue from the title screen; export/import a save file                                                                                                |
| F20 | End of season: final position, board verdict, awards, development summary (biggest improvers)                                                                                 |
| F21 | Fictional data pack bundled; real 2025/26 pack produced by a local import script                                                                                              |
| F22 | Manager profile: attributes, perks, XP, skill tree (spend points during the season), potential hints                                                                          |
| F23 | Manager attributes applied as amplifiers (section 3.9) in training, events, conversations, matches and set pieces                                                             |
| F24 | Club finances: revenue, wages, running costs, 70% wage rule, 3-season loss rule (tracked from M1), finance screen. Budgets visible; transfer spending starts in M2            |
| F25 | Financial events with board/manager choices, in the inbox                                                                                                                     |
| F26 | Ask the board for more budget or facilities (outcome depends on reputation, relationship, Negotiation)                                                                        |

### M2: multiple seasons

| #   | Feature                                                                                                        |
| --- | -------------------------------------------------------------------------------------------------------------- |
| F27 | Transfer windows, scouting, bids and counter-bids, player contract negotiation, loans, free agents             |
| F28 | AI club transfers within the finance rules                                                                     |
| F29 | Contracts: wages, length, status promises; expiries and renewals                                               |
| F30 | Fictional 24-club second division, fully simulated; relegation (bottom 3) and promotion (top 2 plus play-off)  |
| F31 | End-of-season processing: ageing, development or decline toward potential, retirements, generated youth intake |
| F32 | Pre-season: new board objectives and budgets; seasons continue (2026/27 onwards, fictional)                    |
| F33 | Club history: past tables, champions, records                                                                  |

### M3: manager career

| #   | Feature                                                                                                             |
| --- | ------------------------------------------------------------------------------------------------------------------- |
| F34 | Manager reputation levels driven by performance against expectations                                                |
| F35 | Job market: vacancies, offers, applications, interviews (simple choices), moving clubs; sackings lead to a job hunt |
| F36 | "Hard start" option at a 2nd-division club                                                                          |
| F37 | Potential hints sharpen with each season; skill-tree progression across a career                                    |
| F38 | Career history screen: clubs, seasons, honours, records                                                             |

### Not planned yet

Cups and Europe, press conferences, team talks before matches, staff hiring, more leagues, multiplayer.

## 5. User stories and acceptance criteria

Stories US1–US10 belong to M1. M2 and M3 stories will be detailed before those milestones start.

**US1: Create my manager and start a career** (F1, F2, F22)

- I enter a name (1–30 characters) and answer the questionnaire. My starting attributes reflect my answers, and the summary explains why.
- My potential is rolled once and never shown as a number. Only a broad hint is shown ("Pundits know little about you yet").
- Only lower-tier clubs are offered. Each shows its tier, board expectation, budgets and squad strength.
- I land on the club home screen with this week's overview.
- A missing or invalid data pack shows a clear error.

**US2: Shape how my team plays** (F5, F6)

- Kick-off is blocked unless there are 11 starters (exactly 1 GK) and at most 7 substitutes, each starter has a role, and no suspended or injured player is selected. The reason is shown.
- Changing a role or style updates the fit and familiarity indicators immediately.
- "Auto-pick" chooses the best XI and roles for the current formation and style.
- The whole tactics screen is usable with the keyboard alone.

**US3: Train my players** (F7)

- I can set the team focus, intensity and individual focus, then advance the week.
- The training report lists familiarity and attribute changes, condition changes and any injuries.
- A player training a new role reaches "Accomplished" (≥ 75 familiarity) in a believable time (about 6–10 weeks for an average learner).

**US4: Manage people** (F8, F10)

- Every morale change has a visible reason on the player profile.
- Events arrive in the inbox. If an event needs a decision, I must choose before the next match, and the consequences show up in later weeks.
- Player conversations give different outcomes depending on personality and current morale.

**US5: Play a match** (F12–F15)

- Live commentary has at least 3 speeds plus skip. Pausing allows substitutions and tactical changes that affect the rest of the match.
- Score, scorers, cards, injuries, stats and ratings match the commentary exactly.
- The same save and the same inputs give the same results (seeded randomness).

**US6: Follow the season** (F11, F16–F18)

- After each matchday, all 10 results are shown and the table is correct.
- After 38 matchdays, every club has played 38 games (19 home, 19 away) against all others home and away.

**US7: Keep my progress** (F19)

- Reopening the tab restores the last completed week.
- Export then import in a fresh browser restores an identical state. An invalid file is rejected without changes.

**US8: Finish the season** (F20)

- The end screen shows final position, board verdict, awards, the development summary and my XP earned.

**US9: Run the club's money** (F24–F26)

- The finance screen shows revenue and costs by type, the wage-to-revenue ratio and the 3-season result, each matching the weekly ledger.
- Financial events arrive in the inbox with choices whose effects show in the ledger.
- Asking the board for more budget gives a reasoned answer; repeated requests in a short time hurt the relationship.

**US10: Grow as a manager** (F22, F23)

- I earn XP from matches and milestones, and can spend skill points on attributes or perks within my (hidden) potential cap. Reaching the cap shows "You feel you've reached your limit in this area."
- Upgrading an attribute has a visible effect (e.g. Set Pieces raises my team's set-piece goal share in the season stats).

## 6. Simulation quality targets

Automated harness: at least 1,000 seasons with the real 2025/26 pack, all clubs AI-managed.

| Metric                          | Real 2025/26         | Acceptable                  |
| ------------------------------- | -------------------- | --------------------------- |
| Goals per game                  | 2.75                 | 2.55 – 2.95                 |
| Home win / draw / away win      | 42.6 / 27.4 / 30.0 % | each ±4 points              |
| 0-0 share                       | (to measure)         | 5 – 10 %                    |
| Strongest squad wins the league | —                    | 25 – 60 % of seasons        |
| A bottom-3 squad is relegated   | —                    | ≥ 80 % of seasons           |
| Red cards per game              | (to measure)         | 0.05 – 0.20                 |
| Injuries per club per season    | (to research)        | believable; tuned in design |

Balance checks:

- The best-suited role/XI beats a badly fitted one over many matches.
- No formation, style or role combination improves an average team's win rate by more than about 10 points.
- Morale moves performance by at most about ±8%. A full-strength squad with low morale still beats a much weaker squad more often than not.
- Training intensity trade-off: Hard training produces more development **and** measurably more injuries than Normal.
- **Manager attributes:** for the same squad and decisions, a manager with all attributes 20 instead of 5 gains at most about 8–10 extra league points over a season. A well-run Struggler with a Grassroots manager can still stay up.
- **Finances:** with AI managers and no unusual events, no club breaks the wage rule in ≥ 95% of seasons; Strugglers' budgets are clearly lower than Elite budgets (roughly 1:4 to 1:6).
- **Potential:** a simulated Generational manager reaches the max level in key attributes in about 3–4 seasons; a Grassroots manager in about 10+ seasons, or never for some attributes.

Performance: quick-sim a full matchday (10 matches plus weekly training/event processing for 20 clubs) in under 300 ms; a full season in under 5 s.

## 7. Non-functional requirements

- **Platforms:** latest Chrome, Firefox, Edge, Safari. Desktop first; usable on a tablet.
- **Accessibility:** semantic tables and headings, labelled controls, full keyboard play, WCAG AA contrast, polite live announcements for goals, reduced motion respected.
- **Offline:** no network requests after load.
- **States:** every screen handles loading, empty, success and error.
- **Visual identity:** retro but original. No club badges, kits, player photos or copied interfaces.
- **Tone:** event text is written with care. Sensitive topics are treated seriously, never as jokes.

## 8. Data, licensing and real-person policy

- The engine reads a versioned, validated **data pack** (clubs, players, season, optional event text).
- **Fictional pack** (committed): 20 generated clubs and squads. It is the default and used in tests and the demo.
- **Real 2025/26 pack** (local only): built by an import script from [transfermarkt-datasets](https://github.com/dcaribou/transfermarkt-datasets). Raw data and the generated pack are gitignored and never published.
- **Squads:** players with at least one PL appearance for the club before 1 Jan 2026, at their first PL club that season.
- **Club tiers and finances** are derived from squad market value and stadium capacity (both in the dataset), and labelled as game estimates. No real financial accounts are imported.
- **Second division and future players are fictional:** 24 generated clubs, plus generated youth players each season (M2). The real pack covers only the 2025/26 starting squads.
- **Attributes are game-generated, not real ratings.** Overall level comes from start-of-season facts (market value on or before 2025-09-01, age, position, previous-season minutes and goal contributions). Individual attributes come from a position template with seeded variation, nudged by facts (goals → Finishing, assists → Passing/Vision, height → Heading/Jumping, cards → Aggression, age → Pace and Decisions). Personality is fully generated. The method is documented and reproducible, and the UI labels attributes as game ratings.
- **Real-person policy:** event templates are tagged by sensitivity. In packs built from real people, _sensitive_ events (bereavement, mental health, relationships, family crises) use **neutral wording** ("absent for personal reasons", "dealing with a private matter"), with the same choices and gameplay effects. Full storylines are used only for fictional players. Non-sensitive football events (fights, form, homesickness, agent talk) can appear for everyone. They are clearly fiction within the game.
- Real names only; no images or club marks. The README credits the data sources and explains these policies.

## 9. Success criteria per milestone

**M1:**

1. A new player can create a manager and play a full 38-week season (training, events, finances, matches) without errors.
2. The section 5 acceptance criteria pass, automated where practical.
3. Harness metrics are within the section 6 ranges.
4. Lint, type check, unit tests, E2E test and production build all pass.
5. A save from M1 loads in M2 (save format is versioned with migrations).

**M2:** play 5 consecutive seasons without errors; promotion/relegation and squad turnover look believable (harness: no club's squad collapses below 18 players; average squad quality stays stable across 10 simulated seasons).

**M3:** a manager can be sacked, find a new job and move up from a Struggler to an Elite club within a believable career span; harness shows that overachievement, not just time, drives offers.

Total estimated effort: about 3–5 weeks of focused building across the three milestones.

## 10. Open questions (for the design stages)

- Exact weightings for role ratings and the match-engine formulas (stage 3).
- Event template list (player and financial), text and rates (stage 3; text written during implementation).
- Exact questionnaire questions and the skill-tree layout (stage 3/4).
- Revenue and budget figures per tier (stage 3, tuned in the harness).
- Whether AI clubs default to their most-used real 2025/26 formation.
- Final game name.
