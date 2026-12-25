# TeamSync authentication

## Authentication flow

1. A person registers with their name, email, and password. TeamSync checks the email and password, stores a bcrypt hash (not the original password), and starts the account as a developer.
2. The person logs in with that email and password. TeamSync compares the password with the saved hash and returns a signed JWT (a short text pass that proves the person logged in).
3. For a protected request, send that token in the `Authorization` header as `Bearer <token>`. The server checks its signature and expiry, then loads the current user. A missing or invalid token gets `401 Unauthorized`.
4. The server checks the user's role and, for team/task access, whether that user manages or belongs to the team or owns the assigned task. A valid login without permission gets `403 Forbidden`.
5. `GET /api/auth/me` returns the current user's public profile. `PATCH /api/auth/profile` changes allowed profile fields. Password changes require both the current and new password. Role and team changes are not allowed through this self-service endpoint.

Passwords are never included in API responses. Public registration cannot choose a role; new accounts are developers. A trusted administrator must provision the first admin account directly in MongoDB. The role and team/task middleware in `src/middleware/authMiddleware.js` can be applied to the corresponding business routes as those routes are added.

## Roles

| Role | Intended access |
| --- | --- |
| `admin` | Application-wide administration and user management |
| `manager` | Create teams, add developers, create/assign tasks, and view workload in teams they manage |
| `developer` | View assigned tasks, update their own task status, and view their workload |

Use `authorizeRoles('admin')` (or the appropriate roles) after `authenticateToken` for role-only access. Use `requireTeamMembership` on a route with a `:teamId` parameter and `requireTaskAccess` on a route with a `:taskId` parameter to enforce team membership and task ownership. On a developer task-status route, also use `allowDeveloperStatusUpdate` after `requireTaskAccess`; it rejects changes to any field other than `status`. Managers are limited to teams they manage; developers can access only tasks assigned to them; admins can access all existing teams/tasks.

## Configure and run

1. Copy `.env.example` to `.env` in the server directory.
2. Set `MONGO_URI` and replace `JWT_SECRET` with a randomly generated secret of at least 32 characters. Do not commit `.env`.
3. Install server dependencies if needed, then run `npm run dev` from the server directory. The API listens on `http://localhost:5000` by default.

## Test with Postman

Import `postman/TeamSync Auth.postman_collection.json` into Postman and run its requests in order. Set the collection variable `baseUrl` if the server uses a different address. The registration request saves the returned token for the authenticated requests; the duplicate, invalid-password, and missing-token requests verify error responses.

| Request | Expected status |
| --- | ---: |
| Register | 201 |
| Register same email again | 409 |
| Register with short password | 400 |
| Login | 200 |
| Login with wrong password | 401 |
| Get current user with token | 200 |
| Get current user without token | 401 |
| Update profile with token | 200 |
