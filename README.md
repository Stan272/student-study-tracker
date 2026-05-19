# Study Tracker

A small full-stack study tracking app for logging sessions, setting goals, and reviewing study patterns.

## Features

- Persistent study sessions stored in `data/store.json`
- Add, edit, delete, search, filter, and sort sessions
- Daily and weekly study goals
- Progress bars for today and this week
- Total sessions, minutes, subjects, and current streak
- Subject breakdown, top subject, average session, and best day insights

## Run Locally

```bash
npm start
```

Open `http://localhost:3000`.

For development with automatic server restarts:

```bash
npm run dev
```

## API

- `GET /api/state` returns sessions and goals
- `POST /api/sessions` creates a session
- `PUT /api/sessions/:id` updates a session
- `DELETE /api/sessions/:id` deletes a session
- `PUT /api/goals` updates daily and weekly goals
