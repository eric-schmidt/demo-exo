# 5. Nest Experiences by Destination path

Date: 2026-11-11

## Status

Accepted.

## Context

An Experience sometimes needs to include another whole Experience, such as a
landing page that embeds a product's detail page. The `experienceRenderer`
ComponentType carries one content property, `experiencePath`. Its default Data
Assembly binds that property to a Product's `productDetailUrl`, which holds the
absolute Destination path of the Experience to nest, e.g.
`/test/product-display-page`.

Verified against the installed `experiences-react` 0.15.1, `experiences-sdk-core`
and `experiences-client`:

- `resolveData` may be async. It runs once during `resolveExperience`, before
  render, and its result is merged into the component's props.
- `fetchExperience({ spaceId, destinationId, path })` resolves a path, as in
  ADR 0003. Its resolve options also take `metadata`, which reaches every
  `resolveData` as `ctx.experience.metadata`.
- `ServerExperienceRenderer` uses no hooks, so it renders under the RSC tree and
  under `ClientExperienceRenderer` alike.
- `useLivePreview` re-resolves each canvas update in the browser with the
  client-safe `experience-config.tsx`, so `resolveData` runs in the browser too.

## Decision

- `experienceRenderer`'s `resolveData` fetches the nested Experience through the
  Destination by `experiencePath` and returns its plan as an `experience` prop.
  The component renders that plan with `ServerExperienceRenderer`.
- `experiencePath` must be the absolute Destination path, and the app doesn't
  transform it. A value that doesn't match a node logs a warning and renders
  nothing.
- The fetch calls `fetchExperience` directly with the `NEXT_PUBLIC_` values,
  not through `src/lib/client.ts`, because it must run in the browser.
- `src/components/ExperienceRenderer.tsx` exports the component and
  `resolveExperiencePath`, each taking a `Config`. The `defineComponent`
  registration lives in `createExperienceConfig`, not the module-level
  `components` map, so it can hand both the config being built. A nested plan
  therefore resolves and renders with the same registrations and token
  resolver, with no import cycle.
- Each nested fetch adds its path to `metadata.experienceRendererPaths`. A path
  already on that chain is skipped, so an Experience that nests itself doesn't
  recurse forever.

## Consequences

- The nested Experience is always the **published** one. In Draft Mode and in a
  canvas Preview Session (`/experiences/[id]?preview_session_id=…`, ADR 0006),
  the outer Experience shows draft content and the nested section shows
  published content. The cause is the SDK's missing Destinations preview
  support (ADR 0003). The Destinations Delivery API gained preview routes on
  2026-11-19, but `experiences-react` 0.16.2 still throws
  `DestinationPreviewNotSupportedError` (tracked as SPA-6060). **Revisit when
  the SDK supports Destinations preview**: pass `preview` through resolve
  metadata and fetch the nested Experience from the preview host. Until then,
  the only route would be a sitemap lookup plus a by-id preview fetch, as
  `getExperienceByPath` does.
- During live preview, the nested fetch runs from the browser with the delivery
  token, which was already public.
- A nested redirect node renders nothing. The component doesn't follow it.
- Each `experienceRenderer` node costs one more Destination request, at build
  and revalidation time and on every live-preview update.
- A nested Experience's design tokens resolve through the same resolver. On the
  server, that includes the dev-only unknown-token warning (ADR 0002).
