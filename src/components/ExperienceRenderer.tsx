import {
  type Config,
  fetchExperience,
  NotFoundError,
  type PortableRenderPlan,
  type ResolveContext,
  ServerExperienceRenderer,
} from "@contentful/experiences-react";

export type ExperienceRendererProps = {
  experiencePath?: string;
  experience?: PortableRenderPlan | null;
};

/**
 * Client-safe on purpose: live preview re-resolves every canvas update in the
 * browser, so `resolveExperiencePath` runs there too and can't go through
 * `src/lib/client.ts`, which pulls in the filesystem. These are `NEXT_PUBLIC_`
 * values the browser already has.
 */
const spaceId = process.env.NEXT_PUBLIC_CONTENTFUL_SPACE_ID!;
const deliveryToken = process.env.NEXT_PUBLIC_CONTENTFUL_DELIVERY_KEY!;

const destinationId = () => {
  const id = process.env.NEXT_PUBLIC_CONTENTFUL_DESTINATION_ID;
  if (!id) throw new Error("NEXT_PUBLIC_CONTENTFUL_DESTINATION_ID is not set");
  return id;
};

/** Metadata key holding the paths already being nested, outermost first. */
const CHAIN_KEY = "experienceRendererPaths";

/**
 * `resolveData` for `experienceRenderer`: fetches the Experience at
 * `experiencePath` through the Destination, resolved with the same `config`.
 *
 * The nested Experience is always the published one, even in Draft Mode and
 * live preview: the Destinations Delivery API has no preview host yet. Revisit
 * when it does. See docs/adr/0005-*.md.
 */
export const resolveExperiencePath = async (
  { content, experience: ctx }: ResolveContext,
  config: Config,
): Promise<Partial<ExperienceRendererProps>> => {
  // Destination paths are absolute and must match exactly, so the value is
  // used as entered.
  const path = content.experiencePath;
  if (typeof path !== "string" || !path) return { experience: null };

  // An Experience that nests itself, directly or not, would recurse forever.
  const chain = (ctx.metadata[CHAIN_KEY] as string[] | undefined) ?? [];
  if (chain.includes(path)) {
    console.warn(
      `[experienceRenderer] Skipping ${path}: already nested (${chain.join(" → ")}).`,
    );
    return { experience: null };
  }

  try {
    const result = await fetchExperience(
      { spaceId, destinationId: destinationId(), path },
      { accessToken: deliveryToken },
      {
        config,
        metadata: { ...ctx.metadata, [CHAIN_KEY]: [...chain, path] },
        debug: ctx.debug,
      },
    );

    if ("redirect" in result) {
      console.warn(
        `[experienceRenderer] ${path} is a redirect to ${result.redirect.path}; not following it.`,
      );
      return { experience: null };
    }

    return { experience: result };
  } catch (err) {
    if (err instanceof NotFoundError) {
      console.warn(`[experienceRenderer] No Destination node claims ${path}.`);
      return { experience: null };
    }
    throw err;
  }
};

/**
 * Renders the nested plan `resolveExperiencePath` fetched. `ServerExperienceRenderer`
 * has no hooks, so it works under the RSC tree and under
 * `ClientExperienceRenderer` alike.
 */
export const ExperienceRenderer = ({
  experience,
  config,
}: ExperienceRendererProps & { config: Config }) => (
  <ServerExperienceRenderer experience={experience} config={config} />
);
