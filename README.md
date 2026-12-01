# TERRACE — Football Management Simulator

![Version](https://img.shields.io/badge/version-0.1.0-emerald)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?logo=react&logoColor=61DAFB)
![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white)
![Platform](https://img.shields.io/badge/platform-browser-blue)
![Development](https://img.shields.io/badge/development-active-brightgreen)

**Build your team. Shape your tactics. Manage your club. Make every match count.**

Terrace is a local-first, single-player football management simulator built for the browser. Take control of a football club, develop your players, manage finances, design tactical systems and experience an entire football season through a custom match simulation engine.

The game combines strategic football management, probability-based simulation and an evolving sports-inspired interface. All gameplay and save data remain on the player's computer, without requiring accounts, external servers or paid services.

> **Current version:** v0.1.0  
> **Development status:** Playable — actively under development  
> **Current milestone:** Floodlights interface redesign

---

## Screenshots

![Terrace Title Screen](docs/screenshots/01-title.png)

|                  Club Dashboard                   |                 Squad Management                  |
| :-----------------------------------------------: | :-----------------------------------------------: |
|    ![Dashboard](docs/screenshots/05-home.png)     |      ![Squad](docs/screenshots/07-squad.png)      |
|                **Player Profile**                 |                  **Live Match**                   |
| ![Player Profile](docs/screenshots/08-player.png) | ![Live Match](docs/screenshots/09-match-live.png) |

_Screenshots feature the built-in fictional football league._

---

## Project Overview

Terrace explores the intersection of football, software engineering, simulation and interactive game design.

The project focuses on creating a football management experience where tactical decisions, player attributes, morale, fitness, finances and probability influence the outcome of a season.

At its core is an independent TypeScript simulation engine, separated from the React interface. This architecture allows gameplay mechanics to be tested, calibrated and extended without depending on the presentation layer.

### Core Highlights

- Custom football match simulation engine.
- Complete 38-matchweek league season.
- Tactical formations, player roles and team instructions.
- Player development and training systems.
- Club finances and board expectations.
- Live minute-by-minute match commentary.
- Personality-driven player interactions.
- Local-first save management.
- Automated simulation and browser testing.
- Optional real-world football data integration.

---

## Features

### Manager Career

Create your own managerial identity and develop your abilities throughout the season.

- Seven-question manager creation system.
- Ten manager attributes influenced by initial decisions.
- Hidden managerial potential.
- Experience points, skill progression and unlockable perks.
- Board expectations and performance objectives.
- Dynamic job security based on club performance.

### Squad Management

Manage individual players and develop a squad capable of meeting your tactical objectives.

- Detailed player attributes.
- Player personalities and morale.
- Fitness, injuries and suspensions.
- Position and role familiarity.
- Individual player conversations.
- Automatic team-sheet adjustments for unavailable players.
- Weekly team training and individual development plans.

### Tactical System

Build tactical approaches around the strengths and weaknesses of your squad.

- 7 formations.
- 23 player roles.
- 5 tactical playstyles.
- Adjustable team instructions.
- Starting eleven selection.
- Automatic squad selection.
- In-match tactical adjustments.
- Up to five substitutions during a match.

### Match Simulation

Experience matches through an independent probability-based football simulation engine.

- Minute-by-minute match simulation.
- Live text commentary.
- Three match playback speeds.
- Pause and resume functionality.
- Substitutions and tactical changes.
- Quick match simulation.
- League-wide fixture simulation.
- Match statistics and season performance tracking.

The simulation engine is calibrated against reference statistics from the 2025/26 English Premier League, targeting approximately 2.8 goals per match alongside realistic home, away and draw distributions.

### League and Season

- 20 competing football clubs.
- Full 38-matchweek league schedule.
- Dynamic league standings.
- Premier League-style tie-breaking rules.
- Player statistics and league leaders.
- End-of-season reviews and awards.

### Club Management

Manage the financial and operational responsibilities of running a football club.

- Matchday, commercial and television revenue.
- Player wages and operational expenses.
- Weekly financial ledger.
- Financial regulations and spending restrictions.
- Board confidence and season objectives.
- 22 categories of dynamic club events.
- Decisions with consequences for players, finances and club performance.

### Save System

Continue your managerial career without requiring an online account.

- Automatic saving after game actions.
- Three manual save slots.
- Save-file export and import.
- Save-data validation.
- Persistent browser storage using IndexedDB.

---

## Technology Stack

| Technology     | Purpose                                                 |
| -------------- | ------------------------------------------------------- |
| TypeScript 6   | Type-safe application and simulation development        |
| React 19       | Component-based user interface                          |
| Vite 8         | Development server and production builds                |
| CSS            | Custom design system, responsive layouts and animations |
| IndexedDB      | Persistent local game storage                           |
| idb            | IndexedDB integration                                   |
| Zod            | Runtime data and save-file validation                   |
| Lucide         | Interface icons                                         |
| Vitest         | Unit and integration testing                            |
| Playwright     | End-to-end browser testing                              |
| Node.js        | Development tools and simulation harness                |
| GitHub Actions | Continuous integration and automated verification       |

---

## System Architecture

Terrace follows a modular architecture that separates game mechanics, application state, presentation and persistent storage.

```mermaid
flowchart TD
    A[React User Interface] --> B[Game Commands]
    B --> C[TypeScript Game Engine]
    C --> D[Updated Game State]
    D --> E[Application Store]
    E --> A
    E --> F[IndexedDB Storage]
    F --> G[Saved Career]
    H[Football Data Pack] --> C
```

### Game Engine

The simulation engine contains the game's core rules, including match simulation, tactics, player development, finances, events and season progression.

It operates independently of the browser interface, allowing game mechanics to be tested and simulated directly.

### Command Layer

User interactions are processed through validated game commands rather than directly modifying application state.

Commands evaluate the requested action and produce an updated game state.

### State Management

The application store manages the current career state, synchronises the interface and coordinates automatic saving.

### Presentation Layer

React components render game information, navigation, player profiles, tactical controls and match commentary.

### Persistence Layer

IndexedDB stores career progress directly in the player's browser, eliminating the need for a remote database.

---

## Project Structure

```text
terrace-football-manager/
│
├── src/
│   ├── engine/              # Core game mechanics and simulation
│   │
│   ├── ui/
│   │   ├── app/             # Application layout and navigation
│   │   ├── components/      # Reusable interface components
│   │   ├── screens/         # Individual game screens
│   │   ├── styles/          # Design system and styling
│   │   ├── store/           # Application state and storage
│   │   └── assets/          # Fonts and asset management
│   │
│   └── data/                # Built-in fictional football league
│
├── tools/
│   ├── import-tm/           # Optional real-world data importer
│   ├── build-pack/          # Fictional league generator
│   ├── harness/             # Simulation and balance testing
│   └── assets/              # Asset management utilities
│
├── e2e/                     # End-to-end browser tests
├── docs/                    # Technical and project documentation
├── .github/                 # Continuous integration workflows
├── package.json             # Dependencies and development scripts
└── README.md
```

---

## Getting Started

### Prerequisites

- Node.js 26 or newer
- npm
- Git
- A modern web browser

### Installation

Clone the repository:

```bash
git clone https://github.com/Arpit-AD2609/terrace-football-manager.git
```

Navigate into the project directory:

```bash
cd terrace-football-manager
```

Install dependencies:

```bash
npm ci
```

Start the development server:

```bash
npm run dev
```

Open the following address in your browser:

```text
http://127.0.0.1:5173
```

No database configuration, API keys or external services are required to play the built-in fictional league.

---

## How to Play

1. Launch the game and select **Start a new career**.
2. Create your manager and complete the managerial questionnaire.
3. Select a football club.
4. Review your squad, finances and board expectations.
5. Configure your formation, player roles and tactical instructions.
6. Set your weekly training schedule.
7. Review club news and respond to important decisions.
8. Prepare your starting eleven.
9. Select **Continue** to progress through the week.
10. Watch matches live or simulate the result.
11. Manage your club throughout the 38-matchweek season.

Your decisions influence player development, squad morale, financial stability, match performance and managerial reputation.

---

## Football Data

### Fictional Football League

Terrace includes a complete fictional football world containing 20 clubs, generated players, stadiums, club identities and team characteristics.

The fictional league is available immediately after installation.

### Optional Real-World Squads

Terrace also supports an optional data pack based on the 2025/26 English Premier League.

Generate the data pack locally:

```bash
npm run pack:real -- --download
```

The importer downloads the required public reference data and creates:

```text
data-local/real-2025-pack.json
```

Select **Load a data pack** from the title screen to start a career using the imported squads.

The imported data remains on the user's computer and is excluded from the public repository.

Player attributes are generated by Terrace's own rating model rather than imported from other football management games.

### Custom Club Crests and Player Images

Users can optionally add their own image assets locally.

```text
private-assets/
├── crests/
├── players/
└── stadiums/
```

After adding images, generate the local asset manifest:

```bash
npm run assets:manifest
```

Restart the development server.

Private assets are excluded from version control and public production builds. Generated crests and avatars remain available as fallback assets.

---

## Development Commands

| Command                           | Description                                           |
| --------------------------------- | ----------------------------------------------------- |
| `npm run dev`                     | Start the development server                          |
| `npm run check`                   | Run linting, formatting, type checks, tests and build |
| `npm test`                        | Execute unit tests                                    |
| `npm run test:e2e`                | Execute end-to-end browser tests                      |
| `npm run harness`                 | Run automated season simulations                      |
| `npm run pack:real -- --download` | Generate the optional real-world data pack            |
| `npm run assets:manifest`         | Generate the private asset manifest                   |

---

## Testing and Quality Assurance

Terrace uses multiple levels of automated testing to validate both application behaviour and football simulation mechanics.

### Unit Testing

Vitest is used to verify individual game mechanics, calculations, validation rules and state transitions.

### Simulation Testing

A dedicated simulation harness runs automated football seasons to evaluate:

- Average goals per match.
- Home and away win distributions.
- Draw frequency.
- Team strength and league performance.
- Competition balance.
- Long-term season outcomes.

### End-to-End Testing

Playwright tests gameplay flows in a real browser, including career creation and progression through the opening matchweek.

### Continuous Integration

GitHub Actions automates development checks, including linting, type validation, unit tests, simulation smoke tests, production builds and browser tests.

[View GitHub Actions](https://github.com/Arpit-AD2609/terrace-football-manager/actions)

---

## Floodlights

**Floodlights** is the ongoing visual and experiential redesign of Terrace.

The redesign introduces a modern football management interface while preserving selected retro-inspired elements, including the live results vidiprinter.

### Design Direction

- Modern sports-inspired visual identity.
- Club-specific colour themes.
- Redesigned management dashboards.
- Smooth page transitions and animations.
- Custom club crests and player avatars.
- Improved tactical and statistical visualisations.
- Immersive matchday presentation.
- Integrated music and sound systems.

The foundations of the redesign have been implemented. Additional screens, audio systems and matchday improvements remain under development.

---

## Development Roadmap

### Version 0.1.0 — Core Gameplay

- [x] Football simulation engine
- [x] Manager creation and progression
- [x] Squad management
- [x] Tactical formations and player roles
- [x] Training and player development
- [x] Full league season
- [x] Live match commentary
- [x] Club finances
- [x] Board confidence system
- [x] Local save management
- [x] Automated testing infrastructure

### Floodlights — Interface and Immersion

- [x] Design system and application layout
- [x] Club-specific colour themes
- [x] Redesigned dashboard
- [x] Redesigned squad and player screens
- [x] Redesigned league standings
- [x] Generated club crests and avatars
- [ ] Background music and soundtrack player
- [ ] Interface sound effects
- [ ] Audio settings
- [ ] Interactive tactical pitch
- [ ] Redesigned remaining management screens
- [ ] Enhanced matchday interface
- [ ] Stadium ambience and crowd reactions
- [ ] Match momentum and chance visualisation
- [ ] Half-time team talks
- [ ] Dynamic football news
- [ ] Achievements and trophy cabinet
- [ ] Accessibility and performance improvements

### Future Gameplay Expansion

- [ ] Transfer market
- [ ] Player contracts
- [ ] Multiple playable seasons
- [ ] Youth academy and player development
- [ ] Player ageing and retirement
- [ ] Additional football divisions
- [ ] Promotion and relegation
- [ ] Manager reputation
- [ ] Job offers and club changes
- [ ] Extended managerial career history

---

## Current Limitations

Terrace is currently an early-stage playable football management simulator.

- Careers are limited to one complete season.
- The transfer market and contract negotiations are not yet implemented.
- Some management screens retain their earlier layouts.
- Reloading during a live match restarts that match from kick-off.
- Player ratings are generated game attributes rather than official assessments.
- Simulation balance continues to be refined.
- The interface is primarily designed for desktop browsers.
- A comprehensive accessibility audit is planned.

---

## Engineering Highlights

Terrace demonstrates several software engineering and application development concepts:

- Modular TypeScript architecture.
- Separation of business logic and presentation.
- Probability-based event simulation.
- Command-driven state management.
- Component-based frontend development.
- Custom design systems.
- Browser-based data persistence.
- Runtime schema validation.
- Save-file compatibility and migrations.
- Automated testing and continuous integration.
- Data import and processing pipelines.
- Local-first application design.

---

## Documentation

Additional technical documentation is available within the repository.

| Document                                 | Description                                    |
| ---------------------------------------- | ---------------------------------------------- |
| [Architecture](docs/ARCHITECTURE.md)     | System design and architectural decisions      |
| [Product Specification](docs/PRODUCT.md) | Gameplay requirements and acceptance criteria  |
| [Technical Guide](docs/GUIDE.md)         | Application structure and implementation guide |
| [Redesign](docs/REDESIGN.md)             | Floodlights redesign specification             |
| [Project Status](docs/STATUS.md)         | Implementation status and known limitations    |
| [Research](docs/RESEARCH.md)             | Reference data and simulation calibration      |
| [Original UI Design](docs/UI.md)         | Original interface design specification        |

---

## Data, Assets and Licensing

### Football Data

The built-in fictional league is generated specifically for Terrace.

Optional real-world football data is sourced through:

- [Transfermarkt Datasets](https://github.com/dcaribou/transfermarkt-datasets)

Third-party football data is subject to the applicable source terms. Raw datasets and generated real-world data packs are excluded from the public repository.

### Visual Assets

The public version uses generated club crests, player avatars and stadium artwork.

Official club logos, player photographs and other third-party branding are not distributed as part of the public game.

Terrace is an independent project and is not affiliated with the Premier League, its clubs or any football governing organisation.

### Fonts and Icons

- [Barlow](https://github.com/jpt/barlow) — SIL Open Font License.
- [Bedstead](https://bjh21.me.uk/bedstead/) — Public domain.
- [Lucide](https://lucide.dev/) — ISC License.

### Source Code

Copyright © 2026 Arpit Devashetti.

All rights reserved. The source code is available for inspection and local use. Redistribution or reuse requires permission from the copyright holder.

---

## Author

**Arpit Devashetti**

[GitHub](https://github.com/Arpit-AD2609) · [LinkedIn](https://www.linkedin.com/in/arpit-devashetti-a22597339/)

---

<p align="center">
  <strong>TERRACE</strong><br>
  Every decision matters. Every match tells a story.
</p>
