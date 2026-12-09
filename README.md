# QuizArena

**Challenge your mind. Compete in real time.**

QuizArena is a real-time, multiplayer quiz application built for a full-stack engineering assessment. A host creates a quiz and opens a room; authenticated players join with a room code, answer timed multiple-choice questions, and compete on a leaderboard.

The application uses React, Node.js, Socket.IO and PostgreSQL. The server is authoritative for quiz state, deadlines, answer validation and scoring.

> **Assessment scope:** This repository describes a single-instance MVP. The 100,000-player architecture below is a proposed production scaling design, not a claim of measured capacity. The source has not been installed, built or exercised against a running PostgreSQL instance as part of this delivery.

---

## Contents

- [Features](#features)
- [Technology stack](#technology-stack)
- [Architecture](#architecture)
- [Repository structure](#repository-structure)
- [Getting started](#getting-started)
- [Environment configuration](#environment-configuration)
- [Demo accounts and walkthrough](#demo-accounts-and-walkthrough)
- [Database design](#database-design)
- [Application API](#application-api)
- [Socket.IO protocol](#socketio-protocol)
- [Game lifecycle, scoring and recovery](#game-lifecycle-scoring-and-recovery)
- [Scaling design: 100,000 concurrent players](#scaling-design-100000-concurrent-players)
- [Current scope and limitations](#current-scope-and-limitations)
- [GitHub submission](#github-submission)

## Features

### Host experience
- Register or sign in with a host account.
- Create quizzes with a title, description and multiple-choice questions.
- Add four answer options per question and select the correct option.
- Open a quiz room with a unique room code.
- Start and end a quiz, and advance through its questions.
- View participants and quiz standings.

### Player experience
- Register or sign in as a player.
- Join a quiz using its room code.
- Receive questions in real time.
- Submit one answer per question within the ten-second deadline.
- View answer reveals, scores and leaderboard standings.
- Reconnect and recover saved progress from PostgreSQL.

### Engineering features
- React single-page application with responsive layouts.
- Express REST API and authenticated Socket.IO connections.
- PostgreSQL-backed users, quizzes, memberships, answers and scores.
- Server-side deadline enforcement and score calculation.
- Database constraints and transactions to protect answer integrity.
- A deadline worker that can recover expired active questions after an application restart.

## Technology stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, React Router, Tailwind CSS |
| UI and notifications | Lucide React, React Hot Toast |
| HTTP client | Axios |
| Backend | Node.js, Express |
| Real-time communication | Socket.IO |
| Validation and security | Zod, bcryptjs, JSON Web Tokens |
| Database | PostgreSQL, node-postgres (`pg`) |
| Local database option | Docker Compose |

## Architecture

```mermaid
flowchart LR
  H[Host browser] -->|REST and Socket.IO| S[Express API and Socket.IO]
  P[Player browsers] -->|REST and Socket.IO| S
  S --> G[Game services and deadline worker]
  G --> DB[(PostgreSQL)]
  S -->|Room-scoped events| H
  S -->|Room-scoped events| P
```

PostgreSQL is the persistent source of truth. The backend owns quiz transitions, question deadlines, answer validation and awarded points. The browser displays the countdown but does not decide whether an answer is eligible or how many points it receives.

Socket.IO room events are used as state-change notifications. Clients retrieve personalized state through the REST API when they receive those notifications; this avoids broadcasting private answer records or correct options to every player.

## Repository structure

```text
quizarena/
├── client/
│   └── src/
│       ├── components/       # Shared UI and leaderboard components
│       ├── context/          # Authentication context
│       ├── hooks/            # Real-time state synchronization
│       ├── pages/             # Landing, dashboards, editor and game pages
│       └── services/          # HTTP client and API access
├── server/
│   ├── src/
│   │   ├── config/            # Environment configuration
│   │   ├── database/          # PostgreSQL pool and database helpers
│   │   ├── middleware/        # Authentication and error handling
│   │   ├── routes/             # REST API routes
│   │   ├── services/           # Game transitions and scoring
│   │   └── sockets/            # Authenticated Socket.IO handlers
│   ├── migrations/             # PostgreSQL schema
│   └── seeds/                  # Demo accounts and quizzes
├── compose.yaml                # Optional local PostgreSQL service
├── .env.example                # Environment variable template
├── package.json                # Root scripts and dependencies
└── README.md
```

## Getting started

### Prerequisites

- Node.js 22 LTS, or a compatible Node.js 20.19+ release.
- npm.
- PostgreSQL 16 or a compatible PostgreSQL server.
- Docker Compose is optional if you prefer to run the database locally with the supplied Compose configuration.

### 1. Get the source code

```bash
git clone https://github.com/YOUR_USERNAME/quizarena.git
cd quizarena
```

If you downloaded the source as a ZIP, extract it and open a terminal in the project root.

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Copy the example file:

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Edit `.env`. Set your PostgreSQL connection string and replace the example JWT secret with a long, random secret. See [Environment configuration](#environment-configuration).

### 4. Start PostgreSQL

If Docker Compose is available:

```bash
docker compose up -d db
```

Alternatively, start your existing PostgreSQL server and set `DATABASE_URL` to point to it.

### 5. Initialize and seed the database

Wait until PostgreSQL is accepting connections, then run:

```bash
npm run db:setup
npm run db:seed
```

### 6. Start the application

```bash
npm run dev
```

Open **http://localhost:5173**.

The Vite development server proxies API and Socket.IO traffic to the backend on port `4000`. If you change the backend port, update the Vite proxy configuration accordingly.

### Production-style build

Build the client and start the server:

```bash
npm run build
npm start
```

Open **http://localhost:4000**. Set `CLIENT_ORIGIN` to the deployed client origin when the client and server are hosted separately. Use HTTPS for public deployments.

> Do not seed the documented demo accounts into a public production database. Use unique credentials and a strong secret for any deployed environment.

## Environment configuration

The application reads the following variables:

| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `JWT_SECRET` | Random signing secret; use at least 32 characters |
| `PORT` | API server port; defaults to `4000` |
| `CLIENT_ORIGIN` | Allowed browser origin |
| `DATABASE_SSL` | Set to `true` when using a database connection that requires verified TLS |

Keep real credentials in `.env` or your hosting provider's secret manager. Never commit `.env` or publish database passwords, JWT secrets or other credentials.

## Demo accounts and walkthrough

The seed data provides the following accounts. The seeded password for each account is:

**`ArenaDemo123!`**

| Role | Email |
|---|---|
| Host | `host@quiz.local` |
| Player | `alex@quiz.local` |
| Player | `maya@quiz.local` |
| Player | `sam@quiz.local` |

Two quizzes with five questions each are included in the seed data.

### Suggested demonstration flow

1. Sign in using the host account.
2. Open a seeded quiz and copy its room code.
3. Open separate browser profiles or sessions for the player accounts.
4. Sign in as each player and join using the room code.
5. Start the quiz from the host account.
6. Submit answers from the player sessions before the ten-second deadline.
7. Wait for the answer reveal and leaderboard update.
8. Advance through the remaining questions and view the final results.

Create a new quiz for another session if needed. Completed sessions remain available in quiz history.

## Database design

The PostgreSQL schema uses the following main tables:

| Table | Responsibility |
|---|---|
| `users` | Accounts, unique email addresses, password hashes and roles |
| `quizzes` | Host, room code, status, current question order, and authoritative start/deadline timestamps |
| `questions` | Ordered questions and their ten-second duration |
| `answer_options` | Four choices per question and the correct option |
| `quiz_players` | Quiz membership, persistent score, correctness and elapsed time |
| `player_answers` | Selected option, correctness, awarded points, elapsed time and answer receipt time |

### Data integrity

- Foreign keys maintain relationships between users, quizzes, questions, options and answers.
- Unique constraints prevent duplicate room codes, duplicate player membership and more than one answer per player per question.
- Parameterized queries are used for database access.
- Transactions protect answer submission and score updates.
- Shared quiz locks allow answer submissions to proceed concurrently while exclusive locks serialize quiz phase transitions.
- An insert using `ON CONFLICT DO NOTHING` awards points only when a new answer record is created.
- A phase worker moves expired active questions to the reveal phase, including after an application restart.

## Application API

Requests and responses use JSON. Protected routes require:

```http
Authorization: Bearer <token>
```

Errors use the response shape:

```json
{ "error": "Description of the error" }
```

The API is mounted under `/api`.

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/health` | Check API/database connectivity |
| `POST` | `/auth/register` | Register an account |
| `POST` | `/auth/login` | Authenticate with email and password |
| `GET` | `/auth/me` | Get the authenticated account |
| `GET` / `POST` | `/quizzes` | List accessible quizzes or create a quiz |
| `GET` / `PUT` | `/quizzes/:id` | Read quiz metadata or edit before the quiz starts |
| `POST` | `/quizzes/join` | Join a quiz using `roomCode` |
| `GET` | `/quizzes/code/:code` | Retrieve an authorized room lookup |
| `GET` / `POST` | `/quizzes/:id/questions` | List questions for the host or append a question |
| `POST` | `/quizzes/:id/start` | Host starts the quiz |
| `POST` | `/quizzes/:id/end` | Host ends the quiz |
| `GET` | `/quizzes/:id/state` | Retrieve a personalized game snapshot |
| `GET` | `/quizzes/:id/my-progress` | Retrieve saved score and current answer |
| `GET` | `/quizzes/:id/players` | Retrieve quiz participants |
| `GET` | `/quizzes/:id/leaderboard` | Retrieve leaderboard standings |

### Quiz creation payload

The create/edit payload uses this structure:

```json
{
  "title": "General Knowledge",
  "description": "A short sample quiz",
  "questions": [
    {
      "text": "Which planet is known as the Red Planet?",
      "options": ["Earth", "Mars", "Jupiter", "Venus"],
      "correct": 1
    }
  ]
}
```

`correct` is a zero-based option index. The append-question endpoint accepts one question object. Player-facing question state does not include the correct option before the reveal phase.

## Socket.IO protocol

Socket.IO connections authenticate during the handshake using:

```js
{
  auth: {
    token: "<JWT>"
  }
}
```

Client operations use acknowledgements with one of these shapes:

```json
{ "ok": true, "data": {} }
```

```json
{ "ok": false, "error": "Description of the error" }
```

A player joins a quiz through the REST API before subscribing to its Socket.IO room. Events include a `quizId`; answer submissions also include `questionId` and `optionId`. Host operations verify quiz ownership.

### Client-to-server events

| Event | Purpose |
|---|---|
| `join_quiz` / `reconnect_player` | Subscribe to a room and restore a personalized snapshot |
| `leave_quiz` | Unsubscribe without deleting persistent membership |
| `start_quiz` | Start a quiz; host authorization is required |
| `next_question` | Advance the quiz; host authorization is required |
| `submit_answer` | Validate and persist one answer |
| `end_quiz` | End the quiz; host authorization is required |

### Server-to-client events

The server emits:

- `lobby_updated`
- `quiz_started`
- `new_question`
- `participation_updated`
- `question_ended`
- `leaderboard_updated`
- `quiz_completed`
- `error_message`

These are room-scoped state-change notifications. Clients fetch their personalized state over REST when notified, with periodic fallback polling to recover missed signals. The implementation intentionally does not broadcast private answer records or correct options before reveal.

The current implementation does not use separate `player_joined`, `player_left` or `answer_result` events; corresponding UI updates are handled through state synchronization and acknowledgements.

## Game lifecycle, scoring and recovery

### Quiz phases

The game follows these phases:

```text
LOBBY → ACTIVE → REVEAL → ACTIVE (next question) → ... → COMPLETED
```

The server persists the question start time and deadline. A deadline worker closes expired questions. The answer submission handler independently checks the persisted deadline, so an answer is rejected at or after the deadline even if the worker has not yet run.

Timing is based on server receipt time, not a timestamp supplied by the player's browser. Requests queued behind a phase transition may be rejected even if they were received shortly before the deadline.

### Scoring

For a correct answer:

```text
score = round(500 + 500 × (1 - elapsed_ms / 10000))
```

The awarded score is clamped to the range **500–1000**. Incorrect and unanswered questions earn zero points. The server calculates elapsed time and score; the client cannot award itself points.

Leaderboard ordering is:
1. Total score, descending.
2. Total elapsed submission time, ascending.
3. Stable membership ID as a deterministic final tie-breaker.

Accuracy is calculated as correct answers divided by questions presented.

### Reconnection

On reconnect, the authenticated player's identity is used to restore quiz membership and retrieve the active question, persisted deadline, selected answer, score and leaderboard from PostgreSQL.

Reconnection does not extend the deadline. Duplicate submissions return the previously accepted answer without awarding points again. Periodic state refresh helps recover missed room notifications. Scores and answers remain stored across socket disconnects and application restarts.

## Scaling design: 100,000 concurrent players

The following six points describe **future production architecture**. They are not implemented or load-tested in this single-instance MVP.

1. **Horizontal scaling:** Run multiple Node.js instances behind a load balancer. Use sticky sessions for HTTP long-polling, or consider WebSocket-only transport where appropriate. Partition room workloads, apply backpressure and use bounded queues during the answer burst.
2. **Distributed room communication:** Add the Socket.IO Redis adapter to distribute room events across instances. Keep authoritative game transitions in a transactional store. Use versioned events and state resynchronization because Pub/Sub does not provide durable replay.
3. **Leaderboard ranking:** Maintain per-room Redis Sorted Sets from committed score updates. Publish top players and personalized ranks rather than sending all 100,000 rows. Reconcile cached rankings against PostgreSQL.
4. **PostgreSQL performance:** Retain unique constraints, add appropriate indexes, use connection pooling (for example, PgBouncer), and batch independent writes. Consider partitioning answer data by room or session. Use an outbox or durable ingestion queue for bursts and idempotent processing.
5. **Authoritative timing:** Persist one start time, deadline and version per question. Synchronize server clocks and use a fenced scheduler per room. Record trusted ingress receipt time and ensure durably accepted in-window submissions are processed before closing a question. Never rely on client clocks or extend deadlines after reconnect.
6. **Persistent recovery:** Keep stable player identity, membership, score and answer records durable. Cache versioned snapshots, use bounded exponential backoff with jitter for reconnect attempts, and recover missed events from authoritative state. Load-test burst submissions and mass reconnections before making production-capacity claims.

## Current scope and limitations

This repository is a single-instance MVP intended to demonstrate the core assessment requirements.

- Redis, distributed workers and multi-instance Socket.IO deployment are not included.
- The application has not been load-tested for 100,000 concurrent players.
- The displayed room count represents joined members, not necessarily exact online presence.
- Guest mode, rate limiting, refresh tokens, password recovery and multi-session quiz templates are not included.
- Full state snapshots and polling are intentionally simple and would need refinement for very large rooms.
- The question duration is fixed at ten seconds to match the assessment.
- The source has not been installed, built or exercised against a running PostgreSQL database in the generation environment.
- A dependency lockfile is generated by `npm install`.

Review the configuration and run the application in your own environment before any public production deployment.

## GitHub submission

Create an empty **public** GitHub repository, then run these commands from the project root:

```bash
git init
git add .
git commit -m "Build QuizArena live multiplayer quiz application"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/quizarena.git
git push -u origin main
```

Replace `YOUR_USERNAME` with your GitHub username.

Before committing, confirm that `.env` and other secret files are excluded by `.gitignore`. Commit `.env.example`, not your real credentials.
