# Research notes

Discovery findings (2026-12-01) behind the product and data decisions. Not legal advice.

## Data sources

| Source                                                                                                               | Licence                                                                                                                                                                                       | What it gives us                                                                                                                                                  | Verdict                                                                                                            |
| -------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| [transfermarkt-datasets](https://github.com/dcaribou/transfermarkt-datasets)                                         | Repo is CC0 1.0, but the data is scraped from Transfermarkt, which reportedly restricts redistribution ([2018 discussion](https://stat.ethz.ch/pipermail/r-package-devel/2018q1/002345.html)) | Games, appearances (minutes, goals, assists, cards), players (position, sub-position, DOB, foot, height, nationality), dated market values                        | **Primary source for the local real-player pack.** Never commit raw or derived data.                               |
| [Wikidata](https://www.wikidata.org/wiki/Wikidata:Licensing)                                                         | CC0                                                                                                                                                                                           | Names, DOB, positions, club spells                                                                                                                                | Optional cross-check only. Club spells often lack end dates, and the league field (P118) already reflects 2026/27. |
| [openfootball/football.json](https://github.com/openfootball/football.json)                                          | Public domain                                                                                                                                                                                 | Clubs and fixtures                                                                                                                                                | Optional. We generate our own fixtures.                                                                            |
| EA FC / FIFA Kaggle datasets ([example](https://www.dagshub.com/DagsHub/open-source-ml-datasets/src/main/EA_SPORTS)) | Labelled CC0 by uploaders, but they are scraped from sofifa and the ratings are EA's                                                                                                          | Detailed attributes                                                                                                                                               | **Rejected.** Third-party proprietary ratings.                                                                     |
| FBref                                                                                                                | Proprietary                                                                                                                                                                                   | Basic stats only; Opta advanced data [removed Jan 2026](https://awfulannouncing.com/soccer/sports-reference-pulls-advanced-data-agreement-violation-dispute.html) | Not used.                                                                                                          |

transfermarkt-datasets stopped updating in July 2026 ([announcement](https://github.com/dcaribou/transfermarkt-datasets/discussions/383)) and has no 2026/27 squads, so we start from 2025/26.

## 2025/26 Premier League coverage (measured)

- 380 games (2025-08-15 to 2026-05-24) and all 20 clubs.
- 537 players with at least one PL appearance, 22–31 per club.
- 100% have position, sub-position, DOB and nationality; 98.5% have foot; 98.7% have height.
- 517/537 (96%) have a market value dated on or before 2025-09-01, so ratings can use start-of-season information only.
- 57 players first appeared in January 2026 or later. They are excluded from starting squads.

## Calibration targets (real 2025/26)

| Goals/game | Home goals | Away goals | Home win | Draw  | Away win |
| ---------- | ---------- | ---------- | -------- | ----- | -------- |
| 2.75       | 1.53       | 1.22       | 42.6%    | 27.4% | 30.0%    |

Most common formations (team-matches): 4-2-3-1 (416), 4-3-3 (109), 3-4-2-1 (67), 3-4-3 (37), 3-5-2 (24), 4-1-4-1 (23), 5-4-1 (16).

## Simulation and scheduling references

- Goal model: Poisson-based. The classic reference is [Dixon & Coles (1997)](https://eprints.lancs.ac.uk/id/eprint/19492), which also notes that real 0-0 and 1-1 draws are more common than independent Poisson predicts.
- Fixtures: circle method / Berger tables ([NRICH](https://nrich.maths.org/articles/tournament-scheduling), [Rosetta Code](https://rosettacode.org/wiki/Round-robin_tournament_schedule)). It is known to create carry-over imbalance ([KU Leuven](https://lirias.kuleuven.be/retrieve/384373)), which is acceptable for v0.1.

## Comparable open projects

[VirtuaFC](https://virtuafc.com/index-en), [Openfoot Manager](https://awesome.ecosyste.ms/projects/github.com%2Fopenfootmanager%2Fopenfootmanager), [open-football](https://github.com/ZOXEXIVO/open-football), [Bygfoot](https://www.sourceforge.net/projects/bygfoot).
