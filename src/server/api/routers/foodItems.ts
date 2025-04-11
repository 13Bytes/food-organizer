import { z } from "zod";

import {
  createTRPCRouter,
  protectedProcedure,
  publicProcedure,
} from "~/server/api/trpc";
import { zId } from "~/types/generalZod";
import { zFoodItem } from "~/types/validators";

export const foodItemRouter = createTRPCRouter({
  getAllFoodItems: protectedProcedure
    .query(async ({ ctx }) => {
      return ctx.db.foodItem.findMany({
        where: {
          groupId: ctx.session.user.groupId
        },
        orderBy: {
          name: 'asc'
        }
      })
    }),

  getFoodItem: protectedProcedure
    .input(z.object({
      id: zId
    }))
    .query(async ({ ctx, input }) => {
      return ctx.db.foodItem.findUniqueOrThrow({
        where: {
          groupId: ctx.session.user.groupId,
          id: input.id
        }
      })
    }),

  createFoodItem: protectedProcedure
    .input(zFoodItem)
    .mutation(async ({ ctx, input }) => {
      if (input.id !== undefined) {
        // If id is provided, update the food item
        return ctx.db.foodItem.update({
          where: {
            id: input.id,
            groupId: ctx.session.user.groupId
          },
          data: {
            ...input,
          }
        })
      }
      else {
        // If id is not provided, create a new food item
        return ctx.db.foodItem.create({
          data: {
            ...input,
            group: { connect: { id: ctx.session.user.groupId } }
          }
        });
      }
    }
    ),

    deleteFoodItem: protectedProcedure
    .input(z.object({
      id: zId
    }))
    .mutation(async ({ ctx, input }) => {
      return ctx.db.foodItem.delete({
        where: {
          groupId: ctx.session.user.groupId,
          id: input.id
        }
      })
    }),
});
