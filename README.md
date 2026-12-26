# Leeward

Helps a truck driver pick the safest route, based on weather, load weight and travel time.

## Setup

1. Get a free TomTom key at https://developer.tomtom.com (no card needed).
2. Copy `.env.example` to `.env` and fill it in.

| Setting | What it is |
|---|---|
| `TOMTOM_API_KEY` | Your TomTom key, used for places and routes |
| `DJANGO_SECRET_KEY` | Any long random string |
| `DJANGO_DEBUG` | `true` on your own computer, `false` when hosted |

## Run

    cd backend && uv run manage.py runserver 8010
    cd frontend && npm install && npm run dev

Open the address that the second command prints.

## Tests

    cd backend && uv run manage.py test
    cd frontend && npm test

## Host it for free

[Render](https://render.com) runs the whole app as one free web service, described in `render.yaml`.

1. Sign in to Render with GitHub and give it access to this repository.
2. Choose **New > Blueprint** and connect the repository.
3. Paste your TomTom key when asked, then choose **Deploy Blueprint**.

Render makes the secret key itself and deploys again after each push to `main`.
A free app sleeps after 15 quiet minutes, so the next visit takes about a minute to open.
