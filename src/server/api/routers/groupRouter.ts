import { TRPCError } from "@trpc/server";
import { z } from "zod";
import {
  createTRPCRouter,
  protectedProcedure,
  publicProcedure,
} from "~/server/api/trpc";
import { zId } from "~/types/generalZod";
import { zJoinGroup, zUpsertGroup } from "~/types/validators";

export const groupRouter = createTRPCRouter({
  getMyGroup: protectedProcedure
    .query(async ({ ctx, input }) => {
      return ctx.db.group.findUniqueOrThrow({
        where: {
          id: ctx.session.user.groupId
        },
        include: {
          users: { select: { id: true, name: true } },
          groupInviteCodes: {
            where: {
              expiresAt: {
                gte: new Date()
              }
            }
          }
        }
      })
    }),

  get: protectedProcedure
    .input(zId)
    .query(async ({ ctx, input }) => {
      return ctx.db.group.findUniqueOrThrow({
        where: {
          id: input
        }
      })
    }),

  joinGroup: protectedProcedure
    .input(zJoinGroup)
    .mutation(async ({ ctx, input }) => {
      return ctx.db.$transaction(async (tx) => {
        const group = await tx.groupInviteCode.findUniqueOrThrow({
          where: {
            code: input.groupCode,
          },
          include: {
            group: true
          }
        })
        if (group.expiresAt < new Date()) {
          throw new TRPCError({
            code: "FORBIDDEN",
            message: "This group invite code has expired",
          })
        }
        await tx.groupInviteCode.delete({
          where: {
            code: input.groupCode,
          }
        })
        return await tx.user.update({
          where: {
            id: ctx.session.user.id,
          },
          data: {
            group: { connect: { id: group.groupId } },
          },
        })
      })
    }),

  upsertGroup: protectedProcedure
    .input(zUpsertGroup)
    .mutation(async ({ ctx, input }) => {
      // Check if the recipe belongs to the user's group
      if (input.id) {
        return ctx.db.group.update({
          where: {
            id: input.id,
          },
          data: {
            ...input
          }
        })
      }
      if (!!ctx.session.user.groupId) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "You are already in a group",
        })
      }
      return ctx.db.group.create({
        data: {
          id: input.id!,
          name: input.name,
          description: input.description ?? "",
          users: {
            connect: {
              id: ctx.session.user.id,
            }
          }
        }
      })
    }),

  createCode: protectedProcedure
    .mutation(async ({ ctx }) => {
      const uuid = crypto.randomUUID();
      return await ctx.db.groupInviteCode.create({
        data: {
          groupId: ctx.session.user.groupId,
          expiresAt: new Date(new Date().setDate(new Date().getDate() + 31)),
          code: uuid,
        }
      })
    }),
})
