import Redis from "ioredis"
import { RedisPubSub } from "@13bytes/redis-pubsub"
import { z } from "zod"
import { env } from "~/env"
import type { readShoppingList } from "~/server/services/shopping"

// Compatibility types; actual realtime messages contain invalidations only.
export type RecentlyBoughtDynamic = Awaited<
  ReturnType<typeof readShoppingList>
>["recentlyBought"][number]
export type ItemsLeftToBuyDynamic = Awaited<
  ReturnType<typeof readShoppingList>
>["itemsToBuy"][number]
export type CustomItemsDynamic = Awaited<
  ReturnType<typeof readShoppingList>
>["customItems"][number]

function createRedisChannels() {
  const options = {
    lazyConnect: true,
    enableOfflineQueue: false,
    maxRetriesPerRequest: 1,
    connectTimeout: 1000,
  }
  const publisher = new Redis(env.REDIS_URL, options)
  const subscriber = new Redis(env.REDIS_URL, options)
  publisher.on("error", () => console.error("Realtime publisher unavailable."))
  subscriber.on("error", () =>
    console.error("Realtime subscriber unavailable."),
  )
  const { createChannel } = RedisPubSub({ publisher, subscriber })
  const schema = z.object({ changedAt: z.number() })
  type Change = z.infer<typeof schema>
  // redis-pubsub 4 types its schema with Zod 3's generic parameter order.
  // Its runtime uses only parseAsync. Keep that compatibility boundary here
  // and derive all channel values from the same Zod 4 schema.
  const createChangeChannel = createChannel as unknown as (options: {
    name: string
    schema: typeof schema
  }) => ReturnType<typeof createChannel<Change, Change, Change>>
  const channel = createChangeChannel({ name: "shoppingChanges:", schema })
  return {
    shoppingChanges: {
      async publish(value: { identifier: string; value: Change }) {
        await waitForReady(publisher)
        return channel.publish(value)
      },
      async *subscribe(args: {
        identifier: string
        abortSignal?: AbortSignal
      }) {
        if (args.abortSignal?.aborted) return
        await waitForReady(subscriber)
        if (!args.abortSignal?.aborted) yield* channel.subscribe(args)
      },
    },
  }
}

/** Importing an API route during builds or a normal query never opens Redis sockets. */
function waitForReady(client: Redis): Promise<unknown> {
  if (client.status === "ready") return Promise.resolve()
  if (client.status === "wait") return client.connect()
  return new Promise<void>((resolve, reject) => {
    const finish = (error?: Error) => {
      clearTimeout(timer)
      client.off("ready", ready)
      client.off("error", failed)
      if (error) reject(error)
      else resolve()
    }
    const ready = () => finish()
    const failed = (error: Error) => finish(error)
    const timer = setTimeout(
      () => finish(new Error("Realtime connection timeout")),
      1000,
    )
    client.once("ready", ready)
    client.once("error", failed)
  })
}

const globalForRedis = globalThis as unknown as {
  shoppingRedis?: ReturnType<typeof createRedisChannels>
}
const channels = globalForRedis.shoppingRedis ?? createRedisChannels()
if (env.NODE_ENV !== "production") globalForRedis.shoppingRedis = channels
export const redisShoppingChanges = channels.shoppingChanges
