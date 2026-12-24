import { randomUUID } from "node:crypto"
import type Redis from "ioredis"
import type { RedisOptions } from "ioredis"
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest"
import SuperJSON from "superjson"

const captured = vi.hoisted(() => ({
  clients: [] as Redis[],
  prefix: `food-redis-test-${Date.now()}`,
}))
// Keep real ioredis connections; attach unique diagnostic names so CLIENT KILL
// can address only this suite's subscriber, never another application's socket.
vi.mock("ioredis", async (importOriginal) => {
  const actual = await importOriginal<typeof import("ioredis")>()
  return {
    ...actual,
    default: new Proxy(actual.default, {
      construct(target, args: [string, RedisOptions]) {
        const client = Reflect.construct(target, [
          args[0],
          {
            ...args[1],
            connectionName: `${captured.prefix}-${captured.clients.length}`,
          },
        ]) as Redis
        captured.clients.push(client)
        return client
      },
    }),
  }
})
vi.mock("~/env", () => ({
  env: { NODE_ENV: "production", REDIS_URL: process.env.TEST_REDIS_URL },
}))

const testUrl = process.env.TEST_REDIS_URL
function validateTestRedis(value: string) {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw new Error("TEST_REDIS_URL must be a valid Redis URL.")
  }
  if (
    url.protocol !== "redis:" ||
    !["localhost", "127.0.0.1", "[::1]", "redis"].includes(url.hostname) ||
    url.pathname !== "/15"
  ) {
    throw new Error(
      "Redis integration tests require loopback (or isolated Compose redis service) and explicit test database /15.",
    )
  }
  if (process.env.REDIS_URL) {
    const application = new URL(process.env.REDIS_URL)
    if (
      application.hostname === url.hostname &&
      (application.port || "6379") === (url.port || "6379")
    ) {
      // Redis Pub/Sub spans database numbers, so /15 alone does not isolate it.
      throw new Error(
        "TEST_REDIS_URL must use a distinct Redis endpoint from the application's REDIS_URL.",
      )
    }
  }
  return value
}

async function within<T>(promise: Promise<T>, timeout = 4000): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("Redis integration operation timed out.")),
          timeout,
        )
      }),
    ])
  } finally {
    clearTimeout(timer)
  }
}

async function until(check: () => Promise<boolean>) {
  const end = Date.now() + 5000
  while (Date.now() < end) {
    if (await check()) return
    await new Promise((resolve) => setTimeout(resolve, 25))
  }
  throw new Error("Redis subscription did not reach the expected state.")
}

type Channel = (typeof import("~/server/redis"))["redisShoppingChanges"]
type Stream = {
  controller: AbortController
  iterator: AsyncGenerator<{ changedAt: number }, void, unknown>
  initial: Promise<IteratorResult<{ changedAt: number }, void>>
  identifier: string
}

describe.skipIf(!testUrl)(
  "Redis integration (explicit isolated TEST_REDIS_URL required)",
  () => {
    let admin: Redis
    let channel: Channel
    const streams: Stream[] = []
    const outstanding: Promise<unknown>[] = []
    const track = <T>(promise: Promise<T>) => {
      outstanding.push(promise)
      void promise.catch(() => undefined)
      return promise
    }
    const subscribers = async (identifier: string) => {
      const response = (await admin.pubsub(
        "NUMSUB",
        `shoppingChanges:${identifier}`,
      )) as [string, number]
      return Number(response[1])
    }
    const open = async (identifier = `test-${randomUUID()}`) => {
      const controller = new AbortController()
      const iterator = channel.subscribe({
        identifier,
        abortSignal: controller.signal,
      })
      const stream = {
        controller,
        iterator,
        initial: track(iterator.next()),
        identifier,
      }
      streams.push(stream)
      await until(async () => (await subscribers(identifier)) === 1)
      return stream
    }
    const read = (stream: Stream) => track(stream.iterator.next())
    const publish = (stream: Stream, changedAt: number) =>
      channel.publish({ identifier: stream.identifier, value: { changedAt } })

    beforeAll(async () => {
      const url = validateTestRedis(testUrl!)
      const actual = await vi.importActual<typeof import("ioredis")>("ioredis")
      admin = new actual.default(url, {
        lazyConnect: true,
        maxRetriesPerRequest: 0,
        connectTimeout: 1000,
        retryStrategy: () => null,
        connectionName: `${captured.prefix}-admin`,
      })
      admin.on("error", () => undefined)
      await admin.connect()
      expect(await admin.ping()).toBe("PONG")
      ;({ redisShoppingChanges: channel } = await import("~/server/redis"))
    })

    afterEach(async () => {
      for (const stream of streams) stream.controller.abort()
      await within(Promise.allSettled(outstanding.splice(0)))
      for (const stream of streams.splice(0)) {
        await within(stream.iterator.return())
        await until(async () => (await subscribers(stream.identifier)) === 0)
      }
    })
    afterAll(() => {
      // Only sockets created by this suite are closed. No Redis keys are modified.
      for (const client of captured.clients) client.disconnect()
      admin?.disconnect()
    })

    it("does not connect merely by importing the application wrapper", () => {
      expect(captured.clients).toHaveLength(2)
      expect(captured.clients.map((client) => client.status)).toEqual([
        "wait",
        "wait",
      ])
    })

    it("isolates household invalidations and strips unexpected payload fields", async () => {
      const a = await open()
      const b = await open()
      await publish(b, 202)
      await publish(a, 101)
      await expect(within(a.initial)).resolves.toEqual({
        done: false,
        value: { changedAt: 101 },
      })
      await expect(within(b.initial)).resolves.toEqual({
        done: false,
        value: { changedAt: 202 },
      })
      const next = read(a)
      await admin.publish(
        `shoppingChanges:${a.identifier}`,
        SuperJSON.stringify({
          changedAt: 303,
          privatePayload: "must not cross the invalidation boundary",
        }),
      )
      await expect(within(next)).resolves.toEqual({
        done: false,
        value: { changedAt: 303 },
      })
    })

    it("aborts an idle invalidation iterator and removes its Redis subscription", async () => {
      const stream = await open()
      stream.controller.abort()
      await expect(within(stream.initial)).resolves.toEqual({
        done: true,
        value: undefined,
      })
      await until(async () => (await subscribers(stream.identifier)) === 0)
      await expect(within(read(stream))).resolves.toEqual({
        done: true,
        value: undefined,
      })
    })

    it("keeps a second household listener alive when the first listener aborts", async () => {
      const first = await open()
      const second = await open(first.identifier)
      first.controller.abort()
      await expect(within(first.initial)).resolves.toEqual({
        done: true,
        value: undefined,
      })
      expect(await subscribers(second.identifier)).toBe(1)
      await publish(second, 404)
      await expect(within(second.initial)).resolves.toEqual({
        done: false,
        value: { changedAt: 404 },
      })
    })

    it("never subscribes an already-aborted request", async () => {
      const controller = new AbortController()
      controller.abort()
      const identifier = `test-${randomUUID()}`
      const iterator = channel.subscribe({
        identifier,
        abortSignal: controller.signal,
      })
      await expect(within(iterator.next())).resolves.toEqual({
        done: true,
        value: undefined,
      })
      expect(await subscribers(identifier)).toBe(0)
    })

    it("resubscribes after its own Redis connection is lost and receives subsequent invalidations", async () => {
      const stream = await open()
      await publish(stream, 501)
      await expect(within(stream.initial)).resolves.toMatchObject({
        value: { changedAt: 501 },
      })
      const next = read(stream)
      const subscriber = captured.clients[1]!
      const clientId = async () => {
        const listing = await admin.client("LIST")
        if (typeof listing !== "string")
          throw new Error("Redis client inventory was not a string.")
        const row = listing
          .split("\n")
          .map((line) =>
            Object.fromEntries(line.split(" ").map((part) => part.split("="))),
          )
          .find((client) => client.name === subscriber.options.connectionName)
        return row?.id
      }
      const originalId = await clientId()
      expect(originalId).toMatch(/^\d+$/)
      // Kill only this test wrapper's named connection, not all subscriber clients.
      expect(await admin.client("KILL", "ID", originalId!)).toBe(1)
      await until(async () => {
        const reconnectedId = await clientId()
        return (
          !!reconnectedId &&
          reconnectedId !== originalId &&
          subscriber.status === "ready" &&
          (await subscribers(stream.identifier)) === 1
        )
      })
      await publish(stream, 502)
      await expect(within(next)).resolves.toEqual({
        done: false,
        value: { changedAt: 502 },
      })
    })
  },
)
