# 6. Preview Sessions through `/experiences/[id]`

Date: 2026-12-07

## Status

Accepted. Supersedes the route layout in ADR 0004: its `/preview` route and
the deletion of `/experiences/[id]`. ADR 0004's session flow, live updates, and
config split stand. Restores the ADR 0003 consequence that a never-published
node can be previewed at `/experiences/[id]`.

## Context

ADR 0004 moved preview onto ExO Preview Sessions. Reviewing it against the
installed `experiences-react` 0.15.1 and the upstream example showed that only
part of it was required:

- **Required:** `/api/draft` must forward `preview_session_id` and must stop
  rejecting the new platform's parameters, and some server route must render
  the session with `fetchPreviewSession`.
- **Not required:** a separate `/preview` route. `fetchPreviewSession` is a
  plain server-side fetch, and its plan renders anywhere. The upstream example
  ([`examples/nextjs/app/experiences/[id]/page.tsx`][upstream-page] in
  `contentful/experiences`) branches on `preview_session_id` inside its existing
  `/experiences/[id]` route.
- **Not required, but kept:** the client component. Without `useLivePreview`
  the canvas gets no live/static status, waits about three seconds, and reloads
  the iframe after each save, so unsaved edits never show. That works, but it
  gives up what sessions are for. Ours mirrors the upstream
  [`components/LivePreviewExperience.tsx`][upstream-live].

Deleting `/experiences/[id]` also removed the only way to preview a
never-published Destination node outside the canvas (ADR 0003). Deleting
`/experience_fragments/[id]` was right on its own terms: it had no Draft Mode
check, so it served unpublished Fragment content to anyone with an id.

## Decision

- `/experiences/[id]` renders either way:
  - With `preview_session_id`: 404 unless Draft Mode is on, then fetch the
    session server-side and hand the plan to `LivePreviewExperience`, which runs
    `useLivePreview` → `ClientExperienceRenderer`. The path id is not read; the
    session decides what renders, for experiences, fragments, components, and
    templates alike.
  - Without it: the Experience by id, saved draft in Draft Mode, as before ADR 0004.
- `/api/draft` requires `secret` and `id`, enables Draft Mode, and redirects to
  `/experiences/:id`, forwarding `preview_session_id` when present. The preview
  URL becomes `/api/draft?secret=…&id={entity.sys.id}`.
- `/preview` is deleted. The client component moves to
  `src/components/LivePreviewExperience.tsx`, the upstream name.
- `/experience_fragments/[id]` and `getFragment` stay deleted.

## Consequences

- **The Contentful preview URL must add `&id={entity.sys.id}`.** Without it,
  `/api/draft` returns 400.
- A session URL names an id that may be a fragment, component, or template, not
  an Experience. That's harmless because the id isn't read on the session
  branch, but `/experiences/<fragment-id>` without a session 404s.
- A never-published Destination node can be previewed again by opening
  `/api/draft?secret=…&id=<experience-id>` with no session: saved draft
  content, no live updates.
- The client-safe `experience-config.tsx` / `experience-config.server.ts` split
  from ADR 0004 is still needed, because `LivePreviewExperience` re-resolves
  each update in the browser.
- The route is the same shape as upstream's, so changes to the example map onto
  this app file for file.

[upstream-page]: https://github.com/contentful/experiences/blob/main/examples/nextjs/app/experiences/%5Bid%5D/page.tsx
[upstream-live]: https://github.com/contentful/experiences/blob/main/examples/nextjs/components/LivePreviewExperience.tsx
