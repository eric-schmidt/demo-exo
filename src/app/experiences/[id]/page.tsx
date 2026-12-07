import { draftMode } from "next/headers";
import { notFound } from "next/navigation";
import {
  NotFoundError,
  ServerExperienceRenderer,
} from "@contentful/experiences-react";

import { LivePreviewExperience } from "@/components/LivePreviewExperience";
import {
  getExperience,
  getPreviewSession,
  previewSessionOptions,
} from "@/lib/client";
import { experienceConfig } from "@/lib/experience-config.server";

/**
 * Renders one entity by its sys id, two ways:
 *
 * - With `preview_session_id` (the ExO canvas): whatever the canvas is
 *   editing, saved or not, for an experience, fragment, component, or template
 *   alike. The session decides what renders; the id in the path is not read.
 *   Kept live in the browser by `LivePreviewExperience`.
 * - Without it: the Experience by id, published, or saved draft in Draft Mode.
 *   This is how a Destination node that was never published is previewed
 *   outside the canvas (ADR 0003).
 *
 * Same shape as `app/experiences/[id]/page.tsx` in the upstream
 * `contentful/experiences` Next.js example. See docs/adr/0006-*.md.
 */
export default async function ExperiencePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ preview_session_id?: string | string[] }>;
}) {
  const [{ id }, { preview_session_id: sessionId }, { isEnabled: preview }] =
    await Promise.all([params, searchParams, draftMode()]);

  if (sessionId !== undefined) {
    // A session is unsaved editor state, so it's only shown behind the preview
    // secret (Draft Mode, set by /api/draft). 404 rather than fall back to the
    // saved Experience: a Draft Mode cookie lost in the canvas iframe should
    // be visible, not look like stale content.
    if (!preview || typeof sessionId !== "string") notFound();

    // Only the fetch belongs in the try — JSX returned from inside one looks
    // guarded but isn't, since React renders it after the block has exited.
    let initialPlan;
    try {
      initialPlan = await getPreviewSession(sessionId);
    } catch (err) {
      if (err instanceof NotFoundError) notFound();
      throw err;
    }

    return (
      <LivePreviewExperience
        initialPlan={initialPlan}
        previewSessionOptions={previewSessionOptions(sessionId)}
      />
    );
  }

  let experience;
  try {
    experience = await getExperience({ experienceId: id, preview });
  } catch (err) {
    if (err instanceof NotFoundError) notFound();
    throw err;
  }

  return (
    <ServerExperienceRenderer experience={experience} config={experienceConfig} />
  );
}
