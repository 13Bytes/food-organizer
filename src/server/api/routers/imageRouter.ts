import { del } from "@vercel/blob";
import { TRPCError } from "@trpc/server";
import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";
import { zObjId } from "~/types/generalZod";
import { parseInstructions } from "~/types/instructions";

export const IMAGE_CLEANUP_GRACE_MS = 24 * 60 * 60 * 1000;

function imageKey(value: string) {
  try { const url = new URL(value); url.search = ""; url.hash = ""; return url.href; }
  catch { return value; }
}

export function referencedImages(recipes: { image: string | null; instructions: string }[]) {
  const references = new Set<string>();
  for (const recipe of recipes) {
    if (recipe.image) references.add(imageKey(recipe.image));
    const instructions = parseInstructions(recipe.instructions);
    if (!instructions) throw new TRPCError({ code: "CONFLICT", message: "Some recipe instructions could not be read. Open and save those recipes before cleaning up images." });
    for (const block of instructions.blocks) if (block.type === "image") references.add(imageKey(block.data.file.url));
  }
  return references;
}

export const imageRouter = createTRPCRouter({
  listUnusedImages: protectedProcedure.query(async ({ ctx }) => {
    const [images, recipes] = await Promise.all([
      ctx.db.uploadedImage.findMany({ where: { groupId: ctx.groupId,pinnedBy:{none:{}}, createdAt: { lte: new Date(Date.now() - IMAGE_CLEANUP_GRACE_MS) } }, select: { id: true, url: true, createdAt: true }, orderBy: { createdAt: "asc" } }),
      ctx.db.recipe.findMany({ where: { groupId: ctx.groupId }, select: { image: true, instructions: true } }),
    ]);
    const references = referencedImages(recipes);
    return images.filter(image => !references.has(imageKey(image.url)));
  }),
  deleteUnusedImage: protectedProcedure.input(zObjId).mutation(async ({ ctx, input }) => {
    const image = await ctx.db.uploadedImage.findUnique({ where: { id: input.id, groupId: ctx.groupId,pinnedBy:{none:{}} } });
    if (!image) throw new TRPCError({ code: "NOT_FOUND", message: "Image not found in your household." });
    if (image.createdAt.getTime() > Date.now() - IMAGE_CLEANUP_GRACE_MS) throw new TRPCError({ code: "CONFLICT", message: "New uploads are protected for 24 hours while recipes are being edited." });
    const recipes = await ctx.db.recipe.findMany({ where: { groupId: ctx.groupId }, select: { image: true, instructions: true } });
    if (referencedImages(recipes).has(imageKey(image.url))) throw new TRPCError({ code: "CONFLICT", message: "This image is used by a recipe. Remove it from that recipe before deleting it." });
    try {
      const { env } = await import("~/env");
      await del(image.url, { token: env.BLOB_READ_WRITE_TOKEN, abortSignal: AbortSignal.timeout(10_000) });
    } catch {
      throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Image deletion could not be confirmed. Refresh the list and try again." });
    }
    // Keep the ownership record on provider failure so cleanup remains retryable.
    await ctx.db.uploadedImage.deleteMany({ where: { id: image.id, groupId: ctx.groupId } });
    return { deleted: true };
  }),
});
