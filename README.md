# Snippet Vault

A full-stack MERN application where developers save, search and copy reusable terminal commands, Docker scripts and code snippets.

**Problem it solves:** useful commands end up scattered across notes, chat history and old terminals. Snippet Vault keeps them in one private, searchable place with one-click copy.

**Demo video:** [Watch the walkthrough](https://drive.google.com/file/d/1ZV-sIqUjOKhGeeLA_XL_9B7w_bN3-ZKj/view?usp=sharing)

**Author:** Ishrattaj Dharwad

---

## Features

- Register and log in with JWT authentication and bcrypt-hashed passwords
- Create, view, edit and delete snippets (full CRUD)
- Pick a language and add tags to every snippet
- Search by title or tag, and filter by language (search is debounced so typing does not flood the API)
- One-click copy to clipboard
- Every user sees only their own snippets
- Validation and clear error messages on both the client and the server
- Automated API tests (27) covering auth, validation, CRUD, search and ownership

## Screenshots

| Login | Dashboard |
|---|---|
| ![Login](screenshots/login.png) | ![Dashboard](screenshots/dashboard.png) |

| Search and filter | New snippet |
|---|---|
| ![Search](screenshots/search.png) | ![New snippet](screenshots/new-snippet.png) |

| Automated tests | Code0 |
|---|---|
| ![Tests](screenshots/tests.png) | ![Code0](screenshots/code0.png) |

## Tech stack

- **MongoDB** with Mongoose
- **Express.js** and **Node.js** (REST API)
- **React** (Vite), React Router, Axios
- **Auth:** JSON Web Tokens, bcryptjs
- **Testing:** Node's built-in test runner (`node:test`) with Supertest

## Architecture

```
snippet-vault/
├── server/
│   ├── src/
│   │   ├── config/        database connection
│   │   ├── models/        User, Snippet (Mongoose schemas)
│   │   ├── controllers/   request logic
│   │   ├── routes/        URL to controller mapping
│   │   ├── middleware/    auth (protect), error handling
│   │   ├── utils/         asyncHandler
│   │   └── app.js         Express app (does not listen, so it is testable)
│   ├── tests/             API integration tests
│   └── server.js          connects to MongoDB and starts the server
└── client/
    └── src/
        ├── components/    Navbar, SnippetCard, SnippetForm, ProtectedRoute
        ├── context/       AuthContext
        ├── pages/         Login, Register, Dashboard
        └── services/      axios instance with token interceptor
```

**Request flow:** React component, then Axios (the interceptor adds the JWT), then the Vite dev proxy, then Express, then the `protect` middleware, then the controller, then Mongoose, then MongoDB. Any error is passed to one central error handler that returns JSON.

**Key design decisions**

- `app.js` and `server.js` are separate so tests can use the Express app without opening a port.
- Every snippet query includes `user: req.user._id`, so ownership is enforced in the database query itself. Another user's snippet returns 404, the same as a missing one.
- Controllers pick only `title`, `code`, `language` and `tags` from the request body. A `user` field sent by a client is ignored.
- Search input is escaped before it becomes a regular expression, and query values must be strings, which blocks regex and NoSQL injection.
- Updates use `findOne` then `save()` so the schema validators run again.

## API endpoints

| Method | Route | Auth | Description |
|---|---|---|---|
| GET | /api/health | No | Health check |
| POST | /api/auth/register | No | Create an account, returns a token |
| POST | /api/auth/login | No | Log in, returns a token |
| GET | /api/auth/me | Yes | Current user |
| GET | /api/snippets?search=&language= | Yes | List own snippets, newest first |
| POST | /api/snippets | Yes | Create a snippet |
| PUT | /api/snippets/:id | Yes | Update a snippet |
| DELETE | /api/snippets/:id | Yes | Delete a snippet |

Protected routes expect the header `Authorization: Bearer <token>`.

## Setup and installation

**Prerequisites:** Node.js 18 or newer, Git, and MongoDB running locally (or a MongoDB Atlas connection string).

```bash
git clone https://github.com/Ishrattajd/snippet-vault.git
cd snippet-vault

# Backend
cd server
npm install
cp .env.example .env        # on Windows: copy .env.example .env
```

Open `server/.env` and set a long random `JWT_SECRET`. The defaults for `PORT` and `MONGO_URI` work with a local MongoDB.

```bash
# Frontend
cd ../client
npm install
```

## Running the application

Open two terminals.

```bash
# Terminal 1: API on http://localhost:5000
cd server
npm run dev

# Terminal 2: React app on http://localhost:5173
cd client
npm run dev
```

Open http://localhost:5173 and register an account.

## Running the tests

```bash
cd server
npm test
```

The tests use a separate database (`snippet-vault-test`) that is dropped before and after the run, so your real data is never touched. The 27 tests cover:

- registration, login, password hashing, duplicate email, short password and invalid email
- protected routes with no token, a garbage token and a valid token
- snippet create, list, search, language filter, update and delete, with validation errors
- search input containing regex special characters
- ownership: another user cannot list, edit or delete someone else's snippet

I also checked that the tests are meaningful by temporarily removing the `user` filter from `getSnippets` and confirming the ownership tests failed, then restoring it.

## AI development experience (Code0)

I used the Code0 VS Code extension, connected to a free OpenRouter model, as a code reader and reviewer while building the project. I used it mainly to understand and review code I had already written rather than to generate large amounts of new code, because I wanted to be able to explain every part of the application myself. For the security review, Code0's lead agent handed the work to its Security Reviewer specialist and cross-checked the result against the files. In all three activities below, Code0 only read and explained code and did not change any files.

I treated its output as something to check, not something to accept. For each activity I compared its claims with the actual code, and where possible with a running test or a manual check. Code0 was strongest at tracing code across files and at laying out tradeoffs. Its weaknesses were that one answer skipped a path I had to check myself, and that its hardening suggestions were reasonable but not all in scope for this project. I also reached the free-model daily request limit on my OpenRouter account while using it.

### Code0 activities

**1. Understanding the request flow**

- **Asked:** "Explain how a request to `/api/health` flows through `server.js`, `app.js` and the middleware in this project. Then explain what the `errorHandler` does and when it runs."
- **Code0 produced:** a step-by-step trace. `server.js` loads the app and starts listening after the database connects. In `app.js`, `cors()` and `express.json()` run for every request, then the route handler responds. A successful response never reaches `notFound` or `errorHandler`, which only run when an error is passed with `next(err)`.
- **What I verified myself:** I compared the explanation against `server.js`, `app.js` and `errorHandler.js`. The answer was correct for the successful path but did not walk through the main error path, an unknown URL such as `/nothing`. That request matches no route, reaches `notFound`, which sets 404 and calls `next(error)`, and the error handler returns it as JSON. I confirmed this path with an automated test (`unknown route returns 404 JSON`), which passes.
- **Outcome:** I understood the order of middleware and why the error handler must be registered last. The test now guards that behaviour.

**2. Security review of the snippet controller (ownership and search)**

- **Asked:** "Review `snippetController.js` for ownership and search problems."
- **Code0 produced:** the lead agent delegated to the Security Reviewer specialist and cross-checked its own read of the controller, routes, auth middleware and model. Findings: no ownership problem, because every query is scoped by `req.user._id`; no mass assignment, because only four fields are picked from the body; no regex or NoSQL injection, because search input is escaped and query values must be strings. It rated one low-severity hardening item: no cap on search term length, no result limit or pagination, and no rate limiting.
- **What I verified myself:** I did not rely on the review alone. I tested ownership directly with a second user account, and I wrote automated tests for it: another user cannot list, update or delete my snippet and gets 404, a `user` field in the request body is ignored, and a search containing `.*([` returns 200 instead of crashing. I also broke the code on purpose by removing the `user` filter from `getSnippets`, and the ownership tests failed, which showed they catch the real bug.
- **Outcome:** Code0's conclusion matched my test results. I did not apply the hardening suggestion because it only affects availability of a user's own data and was outside the scope of this project. I listed no pagination, no search length cap and no rate limiting under known limitations.

**3. Understanding `AuthContext` and the `localStorage` tradeoff**

- **Asked:** "Explain `AuthContext.jsx` and the `localStorage` tradeoffs."
- **Code0 produced:** an explanation of the provider: it keeps `user` and `loading` state, reads the token on page load and calls `/auth/me` to restore the session, and stores the token on login and register. It also explained why `ProtectedRoute` waits for `loading`, and compared `localStorage`, `sessionStorage`, in-memory tokens and httpOnly cookies. The main risk it named is that any XSS flaw can steal a token kept in `localStorage`. It also pointed out weaknesses in my code: a failed `/auth/me` call removes the token even if the cause was only a network problem, there is no handling of a 401 after the app has loaded, logout does not sync across tabs, and logout only deletes the local copy of a token that stays valid for 7 days.
- **What I verified myself:** I tested the behaviour it described in the browser: after registering, a page refresh keeps me logged in (the token is restored through `/auth/me`); after logout, opening the dashboard URL redirects to the login page; a wrong password shows the server's error message. I also read `AuthContext.jsx` and `api.js` against its explanation.
- **Outcome:** the explanation matched the code. I kept `localStorage` because it is simple and suitable for this project, and documented the tradeoff and the weaknesses Code0 found under known limitations.

## Debugging notes

Real problems I hit and how I solved them:

- **`req.body` was undefined on register.** `express.json()` was missing or registered after the routes. Express runs middleware from top to bottom, so body parsing must come before any route that reads `req.body`.
- **404 on a URL that looked correct.** I sent a POST to `/api/auth/me`, but that route is defined for GET. Express matches on method and path, so a wrong method falls through to the not-found handler.
- **Nodemon crashed with "Cannot find module".** My folders were nested (`server/server/...`), so `server.js` was not next to `package.json`. I flattened the structure and set `"main": "server.js"`.
- **Every test failed under Jest.** First, all 27 tests timed out in setup. A shorter connection timeout turned that into a readable error from the MongoDB driver ("Missing required sub-document 'driver'"). I first suspected a driver and server version mismatch, but the driver was already the latest. A plain Node script connected to the same database without any problem, which showed the failure only happened inside Jest's sandbox. I moved the same tests to Node's built-in test runner and all 27 pass.

## Known limitations

- The JWT is stored in `localStorage`, which is exposed if the site ever has an XSS bug, and it is valid for 7 days with no revocation. A production app would use a short-lived access token with an httpOnly refresh cookie.
- If the token expires while the app is open, requests fail but the UI still looks logged in until the page is reloaded (there is no 401 response interceptor).
- Logging out in one browser tab does not update other open tabs.
- A network error while restoring the session on page load logs the user out.
- No password reset or email verification.
- No pagination: all of a user's snippets load at once.
- Search uses a case-insensitive regular expression with no length cap. A MongoDB text index and a result limit would scale better.
- No rate limiting on login or other routes.
- No automated frontend tests. The UI was tested manually.
- The language list is duplicated in the client and the server and must be kept in sync by hand.
- The Vite proxy is for development only. Deployment would need the API URL and CORS settings configured.

## Future improvements

Pagination and text-index search, httpOnly refresh cookies with a 401 interceptor, rate limiting, snippet sharing, and frontend tests.