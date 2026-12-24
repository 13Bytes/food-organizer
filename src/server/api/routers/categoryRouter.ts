import { Prisma } from "@prisma/client"
import { TRPCError } from "@trpc/server"
import { z } from "zod"
import { createTRPCRouter, protectedProcedure } from "~/server/api/trpc"
import { notifyShoppingChanged } from "~/server/services/shopping"
import { zId } from "~/types/generalZod"
import { createCategory } from "~/types/validators"

function categoryError(error: unknown): never {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  )
    throw new TRPCError({
      code: "CONFLICT",
      message: "A category with this name already exists.",
    })
  throw error
}
const addCategory = protectedProcedure
  .input(createCategory)
  .mutation(async ({ ctx, input }) => {
    try {
      const category = await ctx.db.category.create({
        data: { ...input, groupId: ctx.groupId },
      })
      await notifyShoppingChanged(ctx.groupId)
      return category
    } catch (error) {
      return categoryError(error)
    }
  })

export const categoryRouter = createTRPCRouter({
  getAll: protectedProcedure.query(({ ctx }) =>
    ctx.db.category.findMany({
      where: { groupId: ctx.groupId },
      orderBy: { name: "asc" },
    }),
  ),
  addCategory,
  // Keep the original route for clients still running an earlier bundle.
  addCategroy: addCategory,
  updateCategory: protectedProcedure
    .input(createCategory.extend({ id: zId }))
    .mutation(async ({ ctx, input }) => {
      try {
        const { id, ...data } = input
        const category = await ctx.db.category.update({
          where: { id, groupId: ctx.groupId },
          data,
        })
        await notifyShoppingChanged(ctx.groupId)
        return category
      } catch (error) {
        return categoryError(error)
      }
    }),
  deleteCategory: protectedProcedure
    .input(z.object({ categoryId: zId }))
    .mutation(async ({ ctx, input }) => {
      // Foreign keys use SET NULL: removing a label preserves its ingredients and list items.
      const category = await ctx.db.category.delete({
        where: { id: input.categoryId, groupId: ctx.groupId },
      })
      await notifyShoppingChanged(ctx.groupId)
      return category
    }),
  link: protectedProcedure
    .input(z.object({ foodItemId: zId, categoryId: zId.nullable() }))
    .mutation(async ({ ctx, input }) => {
      const item = await ctx.db.foodItem.update({
        where: { id: input.foodItemId, groupId: ctx.groupId },
        data: {
          category: input.categoryId
            ? { connect: { id: input.categoryId, groupId: ctx.groupId } }
            : { disconnect: true },
        },
      })
      await notifyShoppingChanged(ctx.groupId)
      return item
    }),
})
