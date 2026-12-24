import { serializable } from "~/server/services/transactions";
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc";
import { notifyShoppingChanged } from "~/server/services/shopping";
import { zId } from "~/types/generalZod";
import { zFoodItem } from "~/types/validators";

export const foodItemRouter = createTRPCRouter({
  getAllFoodItems: protectedProcedure.query(({ ctx }) => ctx.db.foodItem.findMany({ where: { groupId: ctx.groupId }, include: { category: true }, orderBy: { name: "asc" } })),
  getFoodItem: protectedProcedure.input(z.object({ id: zId })).query(({ ctx, input }) => ctx.db.foodItem.findUniqueOrThrow({ where: { id: input.id, groupId: ctx.groupId }, include: { category: true } })),
  createFoodItem: protectedProcedure.input(zFoodItem).mutation(async ({ ctx, input }) => {
    if (input.categoryId) await ctx.db.category.findUniqueOrThrow({ where: { id: input.categoryId, groupId: ctx.groupId } });
    const { id, ...data } = input;
    const item = id ? await ctx.db.foodItem.update({ where: { id, groupId: ctx.groupId }, data }) : await ctx.db.foodItem.create({ data: { ...data, groupId: ctx.groupId } });
    await notifyShoppingChanged(ctx.groupId);
    return item;
  }),
  deleteFoodItem: protectedProcedure.input(z.object({ id: zId })).mutation(async ({ ctx, input }) => {
    const item = await serializable(ctx.db, async tx => {
      const existing = await tx.foodItem.findUniqueOrThrow({ where: { id: input.id, groupId: ctx.groupId }, include: { _count: { select: { recipeItems: true } } } });
      if (existing._count.recipeItems > 0) throw new TRPCError({ code: "CONFLICT", message: "This ingredient is used by a recipe. Remove it from those recipes before deleting it." });
      return tx.foodItem.delete({ where: { id: input.id, groupId: ctx.groupId } });
    });
    await notifyShoppingChanged(ctx.groupId);
    return item;
  }),
});
