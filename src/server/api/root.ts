import { createCallerFactory, createTRPCRouter } from "~/server/api/trpc";
import { foodItemRouter } from "./routers/foodItemRouter";
import { mealRouter } from "./routers/mealRouter";
import { recipesRouter } from "./routers/recipeRouter";
import { userRouter } from "./routers/userRouter";
import { listRouter } from "./routers/listRouter";
import { groupRouter } from "./routers/groupRouter";
import { group } from "console";

/**
 * This is the primary router for your server.
 *
 * All routers added in /api/routers should be manually added here.
 */
export const appRouter = createTRPCRouter({
  recipes: recipesRouter,
  foodItems: foodItemRouter,
  users: userRouter,
  meals: mealRouter,
  list: listRouter,
  groups: groupRouter,
});

// export type definition of API
export type AppRouter = typeof appRouter;

/**
 * Create a server-side caller for the tRPC API.
 * @example
 * const trpc = createCaller(createContext);
 * const res = await trpc.post.all();
 *       ^? Post[]
 */
export const createCaller = createCallerFactory(appRouter);
