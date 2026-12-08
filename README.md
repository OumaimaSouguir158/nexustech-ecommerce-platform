# NexusTech E-Commerce Platform (Independent Reconstruction)

**This is an independent reconstruction and modernization, not the original internship code.**
The original project's source was lost. Features are rebuilt from the author's description and
are labelled as new engineering decisions where they go beyond that description.

## Status
- Backend API: written, NOT yet executed.
- Frontend (Angular): not yet written. The API is designed for it.
- Tests: written, NOT yet executed. See `docs/TEST_STATUS.md`.

## Stack
Node.js 20 LTS, Express 4, Mongoose 8, MongoDB 6+ (replica set required for transactions),
JWT (HS256, new decision), bcryptjs, Zod, Helmet, express-rate-limit, Jest, Supertest.

## Setup
1. `cp .env.example .env` and set `JWT_SECRET` (32+ characters).
2. Start MongoDB as a replica set (for example `docker compose up -d`).
3. `npm install`
4. `npm run seed`
5. `npm start`

## Tests
`npm test`. Record the results in `docs/TEST_STATUS.md`.

## Known limitations
- Google ID-token verification is not implemented (see `docs/ASSUMPTIONS.md`, A2).
- Email is mocked. No payment integration.
- Cart, product and order routes have no pagination on cart; product list is paginated.
- Refresh tokens and revocation are not implemented.