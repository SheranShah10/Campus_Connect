# CampusConnect — System Architecture & Database Schema

## 1. High-Level Architecture

```
+-----------------------------------------------------------------------+
|                    Next.js 15 App Router (Port 3000)                  |
|  - Responsive SaaS UI (Tailwind CSS + TypeScript + Lucide Icons)      |
|  - Same-origin proxy (/api/* & /uploads/* -> Express Backend)         |
|  - Socket.IO Client (Live Notifications & Anonymous-Safe Messaging)   |
+----------------------------------+------------------------------------+
                                   |
                                   v
+-----------------------------------------------------------------------+
|               Express + Socket.IO API Server (Port 5000)              |
|  - Security: Helmet, CORS, Rate Limiting, Zod Validation, Magic-Byte  |
|  - Anonymity Layer: sanitizeAuthor() & redactSensitiveText()          |
|  - Smart Lost <-> Found Match Engine                                  |
|  - Pluggable Storage: Local Disk (/uploads) or Cloudinary             |
+----------------------------------+------------------------------------+
                                   |
                                   v
+-----------------------------------------------------------------------+
|                         MongoDB (Mongoose ODM)                        |
|  Users | UniversityDomains | LostFoundItems | AcademicRequests        |
|  Resources | CommunityPosts | Conversations | Messages                |
|  Notifications | Reports | AuditLogs                                  |
+-----------------------------------------------------------------------+
```

## 2. Database Models

| Collection | Key Fields & Purpose |
|---|---|
| `users` | `name`, `email` (unique), `passwordHash` (select: false), `university`, `department`, `degreeProgram`, `semester`, `role` (`student` \| `admin`), `status` (`active` \| `suspended` \| `banned`), `isEmailVerified`, `defaultAnonymousMode`, `privacy`, `notificationPrefs`, `stats` |
| `universitydomains` | `domain`, `universityName`, `isActive`, `addedBy` |
| `lostfounditems` | `type` (`lost` \| `found`), `title`, `category`, `description`, `location`, `dateOccurred`, `imageUrl`, `status` (`Lost` \| `Found` \| `Claimed` \| `Returned`), `isAnonymous`, `author`, `verificationQuestions[]`, `claims[]` |
| `academicrequests` | `title`, `courseName`, `courseCode`, `department`, `semester`, `resourceType`, `description`, `deadline`, `attachments[]`, `status` (`Open` \| `In Progress` \| `Fulfilled` \| `Closed`), `isAnonymous`, `author`, `responses[]` |
| `resources` | `title`, `description`, `courseName`, `courseCode`, `department`, `semester`, `resourceType`, `fileUrl`, `originalName`, `mimeType`, `sizeBytes`, `tags[]`, `downloadsCount`, `helpfulVoters[]`, `integrityConfirmed` |
| `communityposts` | `title`, `content`, `category`, `tags[]`, `isAnonymous`, `author`, `likes[]`, `comments[]` (with nested `replies[]`) |
| `conversations` | `participants[]` (`user`, `isAnonymous`, `alias`, `unreadCount`), `contextType`, `contextId`, `contextTitle`, `lastMessageText`, `lastMessageAt` |
| `messages` | `conversation`, `sender`, `senderIsAnonymous`, `senderAlias`, `body`, `readBy[]` |
| `notifications` | `recipient`, `type`, `title`, `body`, `link`, `isRead`, `metadata` |
| `reports` | `reporter`, `targetType`, `targetId`, `reason`, `details`, `status`, `reviewedBy`, `resolutionNotes` |
| `auditlogs` | `actor`, `action`, `targetType`, `targetId`, `reason`, `metadata`, `createdAt` |

## 3. Anonymity & Privacy Guarantees

- All content documents retain `author` internally for ownership checks (`Edit` / `Delete`), moderation, and notifications.
- Every public/student API serializer calls `sanitizeAuthor(doc.author, doc.isAnonymous)` which replaces the author object with `{ _id: null, name: 'Anonymous Student', isAnonymous: true, avatarUrl: null, ... }` whenever `isAnonymous` is `true`.
- Private messaging threads assign opaque aliases (`Anonymous Student #XXXX`) and never include the anonymous peer's `_id`, `name`, or profile metadata.
- Only administrators executing `/api/admin/moderation/reveal-author` with a documented `reason` can inspect an anonymous poster's account, and every disclosure writes an immutable `AuditLog` record.
