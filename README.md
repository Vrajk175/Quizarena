# QuizArena

**Challenge your mind. Compete in real time.** A live multiplayer quiz application for a full-stack engineering assessment. Hosts create multiple-choice quizzes and open rooms; authenticated players enter a code, answer within ten seconds, and compete on a persistent leaderboard.

## Features and architecture

React/Vite, React Router, Tailwind CSS, Lucide, Axios and React Hot Toast form the responsive client. Express, Socket.IO, Zod, bcryptjs, JWT and node-postgres provide the API, live signaling, authentication and storage. PostgreSQL is the source of truth. The client never determines eligibility or awarded points.

```mermaid
flowchart LR
  A[Host browser] --> B[Express and Socket.IO]
  C[Player browsers] --> B
  B --> D[Game service and deadline worker]
  D --> E[(PostgreSQL)]
  B -->|Room events| A
  B -->|Room events| C
```

## Project structure

```text
quizarena/
  client/                  React application
    src/components/        Shared UI and leaderboard
    src/context/           Authentication
    src/hooks/             Real-time state synchronization
    src/pages/             Landing, dashboards, editor, game
    src/services/          HTTP client
  server/
    src/config/            Environment configuration
    src/database/          Pool, transactions and setup
    src/middleware/        Auth and error helpers
    src/routes/            REST API
    src/services/          Game transitions and scoring
    src/sockets/           Authenticated room signaling
    migrations/            PostgreSQL schema
    seeds/                 Demo accounts and quizzes
  compose.yaml             Optional local PostgreSQL
  .env.example
  package.json
```

## Installation

Requirements: Node.js 22 LTS (or compatible Node 20.19+), npm, PostgreSQL 16 or compatible, optionally Docker Compose. From the repository root:

```bash
npm install
cp .env.example .env
# Windows PowerShell: Copy-Item .env.example .env
# Edit .env and replace JWT_SECRET with a long random secret.
docker compose up -d db
npm run db:setup
npm run db:seed
npm run dev
```

Open http://localhost:5173. API and Socket.IO are proxied to port 4000 by Vite. The database may instead be created on an existing PostgreSQL server; update DATABASE_URL accordingly. Wait for PostgreSQL to accept connections before running setup. For a single-origin production-style build:

```bash
npm run build
npm start
```

Open http://localhost:4000; set CLIENT_ORIGIN to the deployed origin. Use HTTPS in public deployments. Do not seed demo credentials in a public production database.

| Variable | Purpose |
|---|---|
| DATABASE_URL | PostgreSQL connection string |
| JWT_SECRET | Random secret, minimum 32 characters |
| PORT | API server port, default 4000; update Vite proxy if changed |
| CLIENT_ORIGIN | Allowed browser origin |
| DATABASE_SSL | Set true for verified TLS database connections |

## Demo accounts

All passwords: `ArenaDemo123!`.

| Role | Email |
|---|---|
| Host | host@quiz.local |
| Player | alex@quiz.local |
| Player | maya@quiz.local |
| Player | sam@quiz.local |

Two five-question quizzes are seeded. Sign in as host, open a quiz, copy its room code, and have players join from separate browser profiles. Start the quiz, submit answers, wait for the reveal, and advance until final results. Create a new quiz for another session; completed sessions remain available in history.

## Database design

- `users`: unique email, password hash, role.
- `quizzes`: host, room code, status, current question order, authoritative start and deadline timestamps.
- `questions`: ordered questions, fixed ten-second duration.
- `answer_options`: four choices per question, one correct option enforced by application validation and partial unique index.
- `quiz_players`: unique user membership, persistent points, correctness and elapsed time.
- `player_answers`: unique player/question pair, selected option, correctness, points and receipt time; composite foreign keys enforce matching quiz and question.

Parameterized queries, indexes and transactions protect relational integrity. Shared quiz locks allow submissions to proceed concurrently while exclusive locks serialize phase changes. An insert with `ON CONFLICT DO NOTHING` awards points only if a new answer is inserted. The phase worker updates expired active questions to REVEAL even after an application restart.

## API

JSON requests; protected routes use `Authorization: Bearer <token>`. Errors return `{error: string}`.

| Method | Path under /api | Purpose |
|---|---|---|
| GET | /health | Database connectivity |
| POST | /auth/register | username, email, password, role |
| POST | /auth/login | email, password |
| GET | /auth/me | Current account |
| GET/POST | /quizzes | List owned/joined quizzes or create |
| GET/PUT | /quizzes/:id | Read metadata or edit before start |
| POST | /quizzes/join | roomCode |
| GET | /quizzes/code/:code | Authorized room lookup |
| GET/POST | /quizzes/:id/questions | Host question list or append |
| POST | /quizzes/:id/start, /quizzes/:id/end | Host transitions |
| GET | /quizzes/:id/state | Personalized game snapshot |
| GET | /quizzes/:id/my-progress | Saved score and current answer |
| GET | /quizzes/:id/players, /quizzes/:id/leaderboard | Participant standings |

Create/edit payload: `{title, description, questions:[{text, options:[string,string,string,string], correct:0}]}`. Correct is a zero-based option index. Append question accepts one question object. Player-facing question state excludes correct options until reveal.

## Real-time protocol

Socket handshake uses `auth: {token}`. Client operations use acknowledgements `{ok:true,data}` or `{ok:false,error}`. Join membership is created via REST before joining a socket room. Events carry quizId, and submissions also carry questionId and optionId. Host operations check ownership on every call.

| Client event | Purpose |
|---|---|
| join_quiz / reconnect_player | Subscribe and restore personalized snapshot |
| leave_quiz | Unsubscribe without deleting membership |
| start_quiz / next_question / end_quiz | Authorized phase transitions |
| submit_answer | Validate and persist one answer |

Server emits `lobby_updated`, `quiz_started`, `new_question`, `participation_updated`, `question_ended`, `leaderboard_updated`, `quiz_completed` and `error_message`. These are room-scoped invalidation signals; clients fetch personalized state over REST on receipt, with periodic fallback polling. This intentionally avoids broadcasting private answer records or correct options. Socket acknowledgements report accepted submissions. The implementation does not use separate player_joined/player_left/answer_result events; their UI effects are handled by state synchronization.

## Timing, scoring and reconnecting

State phases are LOBBY → ACTIVE → REVEAL → ACTIVE (next question) or COMPLETED. A deadline worker closes expired rounds; the submission handler independently rejects answers at or after the persisted deadline regardless of worker timing. Timing uses server receipt time, not a client timestamp. Requests queued behind a phase transition can be rejected even if received shortly before the deadline. Correct scores are `round(500 + 500 × (1 − elapsed_ms/10000))`, clamped to 500–1000. Incorrect and unanswered questions earn zero. Ties are broken by lower total elapsed submission time, then stable membership ID. Accuracy divides correct answers by questions presented.

On reconnect, JWT identifies the player and the server restores membership, active question, deadline, selected answer and score from PostgreSQL. No deadline is extended. Duplicate submissions return the original accepted option without awarding more points. A periodic snapshot refresh repairs missed room signals. Scores are persistent across socket disconnects and server restarts.

## Design note: supporting 100,000 simultaneous players

The following six points are **future architecture**, not a claim that this MVP has been benchmarked or deployed at that scale.

1. **Horizontal scaling:** distribute Socket.IO connections across Node instances behind a load balancer; use sticky sessions for HTTP long-polling or websocket-only transport when appropriate. Partition rooms and avoid a single process bottleneck. Apply backpressure and bounded queues during the ten-second answer burst.
2. **Distributed room communication:** add the Socket.IO Redis adapter for Pub/Sub across instances. Keep authoritative transitions in a transactional store; use versioned game events and durable state resync because Pub/Sub does not guarantee replay. Broadcast sanitized question payloads directly rather than trigger a REST fetch storm.
3. **Leaderboard ranking:** maintain per-room Redis sorted sets from committed score updates; publish top-N plus personalized rank, not all 100,000 rows. Reconcile from PostgreSQL and use deterministic elapsed-time tie breaking.
4. **PostgreSQL performance:** retain unique constraints, partition answer data by room/session where appropriate, pool connections through PgBouncer and batch independent writes. Use an outbox or durable ingestion queue to handle bursts with idempotent processing; acknowledge only durable acceptance. Capacity-plan database and network throughput.
5. **Authoritative timing:** persist one question start/deadline and version, synchronize server clocks, and use one fenced scheduler per room. Capture trusted ingress receipt time and close only after all durably accepted in-window submissions are processed. Never rely on client clocks or reset deadlines on reconnect.
6. **Persistent recovery:** use stable authenticated player identity and durable membership, score and answer records. Cache snapshots with version numbers, use bounded exponential backoff with jitter for reconnection and recover missed events from authoritative state. Load-test burst submissions and mass reconnections before claiming production capacity.

## Known limitations

Single-instance MVP; no Redis, distributed workers, or load testing. The room count represents joined members rather than exact online presence; no guest mode, rate limiting, refresh tokens, password recovery, or multi-session quiz templates. Full snapshots and polling are simple but unsuitable for very large rooms. Ten seconds is intentionally fixed to match the assessment. The supplied source has not been installed, built or exercised against a running PostgreSQL database in the generation environment, in keeping with the requested no-testing workflow. Dependency lockfile is generated by npm install. Review and run the application before public deployment.

## Publish to GitHub

Create an empty public repository, then from this directory:

```bash
git init
git add .
git commit -m "Build QuizArena live multiplayer quiz application"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/quizarena.git
git push -u origin main
```

Never commit `.env`, database credentials or personal information.
