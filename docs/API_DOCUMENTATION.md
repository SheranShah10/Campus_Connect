# CampusConnect REST API & Real-Time Events Documentation

Base URL: `/api` (OpenAPI 3.0 JSON served live at `GET /api/docs`)

All responses use a standardized JSON envelope:
```json
{ "success": true, "data": { ... } }
```
Errors return:
```json
{ "success": false, "error": { "code": "ERROR_CODE", "message": "Human readable message" } }
```

## Authentication (`/api/auth`)
- `GET /api/auth/domains` — List approved university domains
- `POST /api/auth/register` — Register student account with university email verification token
- `POST /api/auth/login` — Authenticate and set `HttpOnly` JWT cookie
- `POST /api/auth/logout` — Clear auth cookie
- `GET /api/auth/me` — Get current authenticated user
- `POST /api/auth/verify-email` — Verify university email token
- `POST /api/auth/resend-verification` — Dispatch new verification link
- `POST /api/auth/change-password` — Update password (requires current password)

## Users & Profiles (`/api/users`)
- `PATCH /api/users/profile` — Update profile, privacy toggles, and default anonymous mode
- `GET /api/users/my-posts` — Retrieve all user-authored Lost & Found, Academic Requests, Resources, and Posts
- `GET /api/users/:id` — Public student profile respecting privacy preferences

## File Uploads (`/api/uploads`)
- `POST /api/uploads/image` — Upload JPG/PNG/WEBP (validated via magic-byte & signature scan)
- `POST /api/uploads/document` — Upload PDF/DOCX/PPTX/Image (validated via magic-byte & signature scan)

## Lost & Found (`/api/lost-found`)
- `GET /api/lost-found` — Filter by `type`, `category`, `status`, `location`, `dateFrom`, `dateTo`, `search`
- `GET /api/lost-found/:id` — Item detail with sensitive text redaction & authorized claim visibility
- `POST /api/lost-found` — Create Lost or Found report + trigger smart Lost ↔ Found match detection
- `PATCH /api/lost-found/:id` — Edit report or update status (`Lost`, `Found`, `Claimed`, `Returned`)
- `DELETE /api/lost-found/:id` — Delete report
- `POST /api/lost-found/:id/claim` — Submit ownership verification claim
- `PATCH /api/lost-found/:id/claims/:claimId` — Approve or reject claim

## Academic Help (`/api/academic-requests`) & Resources (`/api/resources`)
- `GET /api/academic-requests` — Filter by `resourceType`, `status`, `department`, `courseCode`, `semester`, `search`
- `POST /api/academic-requests` — Create academic help request
- `POST /api/academic-requests/:id/responses` — Respond with notes/files (auto-archives to Resource Library)
- `POST /api/academic-requests/:id/responses/:responseId/helpful` — Toggle helpful upvote
- `POST /api/academic-requests/:id/responses/:responseId/rate` — 1–5 star rating or accept answer (`Fulfilled`)
- `GET /api/resources` — Searchable resource library (`sort=popular|newest`)
- `POST /api/resources` — Upload resource with academic integrity confirmation
- `POST /api/resources/:id/download` — Increment download counter

## Community, Messaging, Notifications, Search & Moderation
- `GET/POST /api/community`, `POST /api/community/:id/like`, `POST /api/community/:id/comments`, `POST /api/community/:id/comments/:commentId/replies`
- `GET/POST /api/messages/conversations`, `GET/POST /api/messages/conversations/:id/messages`
- `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `POST /api/notifications/read-all`
- `GET /api/search` — Global cross-module search (`q`, `scope`, `department`, `courseCode`, `semester`, `category`, `status`, `dateFrom`)
- `POST /api/reports` — Report inappropriate content or abuse

## Admin (`/api/admin`) — Requires `role === 'admin'`
- `GET /api/admin/analytics` — Platform stats & top categories
- `GET/PATCH /api/admin/users` — Account management & manual verification
- `GET/POST/PATCH/DELETE /api/admin/domains` — Approved university domains
- `GET/PATCH /api/admin/reports` — Review reports & remove violating content
- `POST /api/admin/moderation/reveal-author` — Audited identity disclosure (writes `AuditLog`)
- `GET/DELETE /api/admin/resources` — Resource moderation
- `GET /api/admin/audit-logs` — Immutable administrative audit trail

## Socket.IO Events
- Server → Client: `notification:new`, `message:new`, `conversation:typing`
- Client → Server: `conversation:join`, `conversation:typing`
