import { z } from "zod";

import {
  createTRPCRouter,
  protectedProcedure,
  publicProcedure,
} from "~/server/api/trpc";
import { zId } from "~/types/generalZod";
import { createCategory } from "~/types/validators";

export const categoryRouter = createTRPCRouter({
  getAll: protectedProcedure
    .query(async ({ ctx }) => {
      return await ctx.db.category.findMany({
        where: {
          groupId: ctx.groupId
        }
      })
    }),

  addCategroy: protectedProcedure
    .input(createCategory)
    .mutation(async ({ ctx, input }) => {
      const categoryName = input.name.toString();
      return await ctx.db.$transaction(async (tx) => {
        const existingCategories = await tx.category.findFirst({
          where: {
            name: { equals: categoryName },
            groupId: ctx.groupId
          }
        })
        if (existingCategories) {
          throw new Error("Category already exists");
        }
        return await tx.category.create({
          data: {
            name: categoryName,
            groupId: ctx.groupId!
          }
        })
      })
    }),

  deleteCategory: protectedProcedure
    .input(z.object({
      categoryId: zId,
    }))
    .mutation(async ({ ctx, input }) => {
      return await ctx.db.category.delete({
        where: {
          id: input.categoryId,
        },
      });
    }),

    link: protectedProcedure
    .input(z.object({
      foodItemId: zId,
      categoryId: zId,
    }))
    .mutation(async ({ ctx, input }) => {
      // check if user has access to category
      await ctx.db.category.findUniqueOrThrow({
        where: {
          id: input.categoryId,
          groupId: ctx.groupId,
        },
      })
      return await ctx.db.foodItem.update({
        where: {
          id: input.foodItemId,
          groupId: ctx.groupId,
        },
        data: {
          category: {
            connect: {
              id: input.categoryId,
            },
          },
        },
      });
    }),

});
