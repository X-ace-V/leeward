# Leeward

Helps a truck driver pick the safest route, based on weather, load weight and travel time.

## Setup

1. Get a free TomTom key at https://developer.tomtom.com (no card needed).
2. Copy `.env.example` to `.env` and fill it in.

## Run

    cd backend && uv run manage.py runserver 8010
    cd frontend && npm install && npm run dev

Open the address that the second command prints.

## Tests

    cd backend && uv run manage.py test
    cd frontend && npm test
