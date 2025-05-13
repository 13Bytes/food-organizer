import type { FoodItem } from "@prisma/client";
import { createClient } from 'redis';
import { env } from "~/env";


const createRedisClient = async () =>
  await createClient({ url: process.env.REDIS_URL }).connect();

const globalForRedis = globalThis as unknown as {
  redis: Awaited<ReturnType<typeof createRedisClient>> | undefined;
};

export const redis = await (globalForRedis.redis ?? createRedisClient());

if (env.NODE_ENV !== "production") globalForRedis.redis = redis;


// redis.duplicate().subscribe('getItemsLeftToBuy', (message) => {
//   console.log("new redis data!!!")
//   const json = JSON.parse(message) as { groupId: string, data: FoodItem[] }
//   itemEE.emit('getItemsLeftToBuy', json.groupId, json.data)
// });


//     await redis.set('key', 'value');
// const value = await redis.get('key');