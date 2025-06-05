import type { FoodItem } from "@prisma/client";
import Redis from "ioredis";
import { env } from "~/env";
import { RedisPubSub } from "@13bytes/redis-pubsub";
import { z } from "zod";
import { zId } from "~/types/generalZod";
import { group } from "console";
import type { Prettify } from "~/types/prettify";

const itemsLeftToBuySchema = z.object({
  quantity: z.number(),
  mealId: z.string(),
  meal: z.string(),
  requiredAt: z.date(),
  id: z.string(),
  foodItem: z.object({
    id: z.string(),
    name: z.string(),
    description: z.string().nullable(),
    groupId: z.string(),
    shoppingIgnore: z.boolean(),
    details: z.string().nullable(),
    unit: z.string(),
    multiples: z.number(),
    category: z.object({
      id: z.string(),
      name: z.string(),
      description: z.string().nullable(),
      groupId: z.string()
    }).nullable(),
    categoryId: z.string().nullable(),
  }),
  details: z.string().nullable(),
  foodItemId: z.string(),
  quantityPerServing: z.number()
})
export type ItemsLeftToBuyDynamic = Prettify<z.infer<typeof itemsLeftToBuySchema>>;

const recentlyBoughtItemsSchema = z.object({
  quantity: z.number(),
  id: zId,
  mealId: zId,
  recipeItem: z.object({
    foodItem: z.object({
      id: zId,
      name: z.string(),
      unit: z.string(),
    })
  }),
  meal: z.object({
    id: zId,
    recipe: z.object({
      name: z.string(),
    }),
    datetime: z.date(),
  }),
})
export type RecentlyBoughtDynamic = Prettify<z.infer<typeof recentlyBoughtItemsSchema>>;

const customItemsSchema = z.object({
  name: z.string(),
  id: zId,
  groupId: zId,
  createdAt: z.date(),
  details: z.string().nullable(),
  unit: z.string().nullable(),
  boughtAt: z.date().nullable(),
  quantity: z.number().nullable(),
  foodItemId: zId.nullable(),
   category: z.object({
      id: z.string(),
      name: z.string(),
      description: z.string().nullable(),
      groupId: z.string()
    }).nullable(),
    categoryId: z.string().nullable(),
})
export type CustomItemsDynamic = z.infer<typeof customItemsSchema>;



const createRedisClients = async () => {
  const { createChannel } = RedisPubSub({
    publisher: new Redis(env.REDIS_URL),
    subscriber: new Redis(env.REDIS_URL),
  })

  const redisItemsLeftToBuy = createChannel({
    name: "itemsLeftToBuy",
    schema: z.object({
      groupId: zId,
      data: z.array(itemsLeftToBuySchema)
    })
  });
  const redisRecentlyBought = createChannel({
    name: "recentlyBought",
    schema: z.object({
      groupId: zId,
      data: z.array(recentlyBoughtItemsSchema)
    })
  });
  const redisCustomListItem = createChannel({
    name: "customListItem",
    schema: z.object({
      groupId: zId,
      data: z.array(customItemsSchema)
    })
  });

  return {
    redisItemsLeftToBuy,
    redisRecentlyBought,
    redisCustomListItem
  }
};


const globalForRedis = globalThis as unknown as {
  redis: Awaited<ReturnType<typeof createRedisClients>> | undefined;
};

const redisChannels = await (globalForRedis.redis ?? createRedisClients());

export const redisItemsLeftToBuy = redisChannels.redisItemsLeftToBuy;
export const redisRecentlyBought = redisChannels.redisRecentlyBought;
export const redisCustomListItem = redisChannels.redisCustomListItem;

if (env.NODE_ENV !== "production") globalForRedis.redis = redisChannels;