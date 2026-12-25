# Backend API and local database

The API uses the local MongoDB Community Server database `teamsync` at `mongodb://127.0.0.1:27017/teamsync`. Remote MongoDB hosts are rejected by the database configuration. Set `JWT_SECRET` in `server/.env` before using protected endpoints.

## Models

- `Developer` is a Mongoose model alias over the same `users` collection used by authentication. This keeps developer and login IDs consistent; password hashes remain excluded from queries and JSON responses.
- `Task.assignedTo` is a nullable `Developer` ObjectId reference and is populated in task responses.
- Tasks also have `requiredSkills` to support skill-aware workload recommendations.

## Endpoints

All endpoints below require `Authorization: Bearer <JWT>`.

| Method | Path | Access |
| --- | --- | --- |
| GET | `/api/developers` | Signed-in users; developers see only their own profile |
| POST | `/api/developers` | Admin or manager |
| PUT | `/api/developers/:id` | Admin or manager; only admins can change roles |
| DELETE | `/api/developers/:id` | Admin; a developer with assigned tasks cannot be deleted |
| GET | `/api/tasks` | Signed-in users; developers see only assigned tasks |
| POST | `/api/tasks` | Admin or manager |
| PUT | `/api/tasks/:id` | Admin/manager; developers may change only their own task status |
| DELETE | `/api/tasks/:id` | Admin or manager |
| GET | `/api/dashboard` | Signed-in users; developer totals are scoped to their own work |
| GET | `/api/workload` | Signed-in users; developer workload is scoped to their own profile |
| GET | `/api/recommendations` | Admin or manager |

Validation errors return `400`, unauthenticated requests `401`, denied roles/ownership `403`, missing resources `404`, and duplicate or in-use records `409`.

## Seed local data

Start MongoDB Community Server, then from `server` run:

```powershell
npm run seed
```

The command upserts five sample developers and ten tasks with developer references. It can be re-run safely and stores records only in the configured local database.

To check the local connection and ensure collections/indexes exist, run:

```powershell
npm run test:db
```

## Postman

Import `postman/TeamSync API.postman_collection.json`. Set the `token` collection variable to an admin JWT and run requests in order; the collection creates a temporary developer and task, checks CRUD and analytics APIs, then deletes those temporary records. The authentication collection can be used to register/login first. To provision a local development admin, update a trusted account in `mongosh`:

```javascript
use teamsync
db.users.updateOne(
  { email: "your-account@example.com" },
  { $set: { role: "admin" } }
)
```

Do not expose this development-only role promotion procedure in a public API.
