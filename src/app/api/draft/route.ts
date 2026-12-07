import { cookies, draftMode } from "next/headers";
import { redirect } from "next/navigation";

/**
 * Entry point for Contentful's "All Experience entities" preview URL:
 * `/api/draft?secret=…&id={entity.sys.id}`. Checks the secret, turns on Draft
 * Mode, and redirects to `/experiences/:id`, forwarding the
 * `preview_session_id` the canvas appends. With a session, the session decides
 * what renders; without one, the saved Experience does. See docs/adr/0006-*.md.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const secret = searchParams.get("secret");
  const id = searchParams.get("id");
  const sessionId = searchParams.get("preview_session_id");

  if (secret !== process.env.CONTENTFUL_PREVIEW_SECRET) {
    return new Response("Invalid token", { status: 401 });
  }

  if (!id) {
    return new Response(
      "Missing id. Set the preview URL to /api/draft?secret=…&id={entity.sys.id}.",
      { status: 400 },
    );
  }

  const draft = await draftMode();
  draft.enable();

  // Next.js sets __prerender_bypass with SameSite=Lax by default, which the
  // browser drops when the app is loaded in a cross-site iframe (the ExO
  // preview pane). Re-set the same value with SameSite=None; Secure so it
  // flows in the iframe, and Partitioned (CHIPS) so browsers that block
  // unpartitioned third-party cookies still keep it. Without it a session
  // preview 404s inside the canvas.
  // https://www.contentful.com/developers/docs/tutorials/preview/live-preview/#my-page-has-an-authorization-cookie-for-logging-in
  const store = await cookies();
  const bypass = store.get("__prerender_bypass")!;
  store.set("__prerender_bypass", bypass.value, {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    partitioned: true,
    path: "/",
  });

  const target = `/experiences/${encodeURIComponent(id)}`;
  redirect(
    sessionId
      ? `${target}?preview_session_id=${encodeURIComponent(sessionId)}`
      : target,
  );
}
