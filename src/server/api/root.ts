import { createCallerFactory, createTRPCRouter } from "~/server/api/trpc";
import { categoryRouter } from "./routers/categoryRouter";
import { foodItemRouter } from "./routers/foodItemRouter";
import { imageRouter } from "./routers/imageRouter";
import { groupRouter } from "./routers/groupRouter";
import { listRouter } from "./routers/listRouter";
import { mealRouter } from "./routers/mealRouter";
import { recipesRouter } from "./routers/recipeRouter";
import { userRouter } from "./routers/userRouter";

/**
 * This is the primary router for your server.
 *
 * All routers added in /api/routers should be manually added here.
 */
export const appRouter = createTRPCRouter({
  categories: categoryRouter,
  foodItems: foodItemRouter,
  groups: groupRouter,
  images: imageRouter,
  list: listRouter,
  meals: mealRouter,
  recipes: recipesRouter,
  users: userRouter,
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
