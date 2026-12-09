# JWT authentication plan (spike #124)

The Sprint 3 requirements say any registration or login **must** use JSON Web Tokens (JWT). This note records what the app does today, the approach we chose, and how the work splits across #129, #132 and #133.

## What we have today

| Piece | Current behaviour |
|---|---|
| `back-end/data/users.js` | Users and sessions live **in memory** (`users` array, `sessions` Map). They are lost on every server restart. |
| `back-end/routes/auth.js` | `signup` and `login` return a random hex token from `users.createSession`. `logout` deletes it from the Map. |
| `back-end/middleware/requireAuth.js` | Reads `Authorization: Bearer <token>` and looks the token up in the sessions Map. Only `/api/profile` uses it. |
| `back-end/models/User.js` | A Mongoose `User` model already exists, but the auth routes do not use it yet. |
| Item and wear routes in `app.js` | Not protected. `POST /api/items/new` always acts as the demo user. |
| `front-end/src/services/authService.js` | Already saves the token in `localStorage` (`worn-token`) and has `authHeaders()`. Only `profileService.js` sends it. |
| `front-end/src/App.jsx` | No route guard. Logged-out users can open `/closet`, `/dashboard`, etc. |

The response shape (`{ user, token }`) and the `Bearer` header are already what a JWT setup uses, so the front-end needs very few changes.

## Decision

- **Library:** [`jsonwebtoken`](https://www.npmjs.com/package/jsonwebtoken) (v9). It is small and does everything we need. We do not need `passport` / `passport-jwt`: one middleware function is simpler than a Passport strategy for a single auth method.
- **Algorithm:** HS256, signed with `process.env.JWT_SECRET` (added to `.env.example` in #123). Always pass `{ algorithms: ['HS256'] }` to `jwt.verify`.
- **Payload:** `{ sub: user._id }` only. No email, name or password hash: the payload is readable by anyone who has the token (it is signed, not encrypted).
- **Lifetime:** `expiresIn: '7d'`. Long enough for a class demo; on expiry the user logs in again.
- **Storage on the client:** keep `localStorage` (already implemented). httpOnly cookies are safer against XSS but need CSRF handling and proxy/cookie config; not worth it for this project.
- **Logout:** JWTs are stateless, so the server cannot "delete" one. Logout clears the token on the client. The server route can stay and simply return 204.
- **Users move to MongoDB:** signup/login should read and write the `User` model instead of the in-memory array. Otherwise every token becomes useless after a server restart.

## What we verified

Tested `jsonwebtoken@9.0.3` with a 64-character secret:

| Case | Result |
|---|---|
| Sign `{ sub }` with `expiresIn: '7d'`, then verify | Returns the payload; `exp - iat` is 7 days |
| Token with a changed signature | `JsonWebTokenError: invalid signature` |
| Verified with the wrong secret | `JsonWebTokenError: invalid signature` |
| Expired token | `TokenExpiredError: jwt expired` |
| Unsigned token (`alg: none`) | `JsonWebTokenError: jwt signature is required` |

So `requireAuth` can treat any thrown error as "not logged in" and return 401.

## Implementation sketch

**Back-end (#129)**

```js
// back-end/auth/tokens.js
const jwt = require('jsonwebtoken')
const secret = () => process.env.JWT_SECRET

const signToken = user => jwt.sign({ sub: user._id.toString() }, secret(), { expiresIn: '7d' })
const verifyToken = token => jwt.verify(token, secret(), { algorithms: ['HS256'] })

module.exports = { signToken, verifyToken }
```

```js
// back-end/middleware/requireAuth.js
const User = require('../models/User')
const { verifyToken } = require('../auth/tokens')

async function requireAuth(req, res, next) {
  const [scheme, token] = (req.get('Authorization') ?? '').split(' ')
  try {
    if (scheme !== 'Bearer' || !token) throw new Error('missing token')
    const { sub } = verifyToken(token)
    const user = await User.findById(sub)
    if (!user) throw new Error('user not found')
    req.user = user
    next()
  } catch {
    res.status(401).json({ message: 'Please log in again.' })
  }
}
```

- `signup` / `login` use the `User` model and return `{ user, token: signToken(user) }`.
- Apply `requireAuth` to the item and wear routes, and replace the demo-user lookup with `req.user._id`. Item queries should filter by `userId: req.user._id` so users only see their own closet.
- Fail at startup if `JWT_SECRET` is missing, like `MONGODB_URI`.
- Tests: add a helper that creates a user in `worn_test` and returns `signToken(user)`, then send it as `Authorization: Bearer ...`.

**Front-end API helper (#132)**

- In `apiRequest`, add `authHeaders()` to every request automatically, so services stop passing it by hand.
- On a 401 response, call `clearToken()` so a stale or expired token is not reused.

**Protected screens (#133)**

- Add a `RequireAuth` wrapper around the `<AppLayout />` route in `App.jsx`: if `getToken()` is empty, `<Navigate to="/login" replace state={{ from: location }} />`.
- After login, send the user back to `state.from` (or `/closet`).
- A 401 from the API (cleared token in #132) should also land the user on `/login`.

## Order of work

1. **#129** back-end (largest; changes the auth routes and the tests).
2. **#132** front-end helper (small; needs #129 merged to test end to end).
3. **#133** route guard (small; needs #132).

## Team actions

- Agree on one shared `JWT_SECRET` value and put it in everyone's `back-end/.env` (generate with `openssl rand -hex 32`). Share it the same way as the MongoDB credentials, never in git.
