import { createHmac } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { HandleUploadOptions } from "@vercel/blob/client";
import type { createTRPCContext } from "~/server/api/trpc";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(), findUser: vi.fn(), recordUpload: vi.fn(), del: vi.fn(),
  handleUpload: vi.fn(),
}));
vi.mock("@clerk/nextjs/server", () => ({ auth: mocks.auth }));
vi.mock("~/server/db", () => ({ db: { groupMembership:{findUnique:vi.fn().mockResolvedValue(null)},user: { findUnique: mocks.findUser }, uploadedImage: { upsert: mocks.recordUpload } } }));
vi.mock("~/env", () => ({ env: { BLOB_READ_WRITE_TOKEN: "test-signature-secret-not-a-real-token" } }));
vi.mock("@vercel/blob", () => ({ del: mocks.del }));
vi.mock("@vercel/blob/client", async importOriginal => {
  const actual = await importOriginal<typeof import("@vercel/blob/client")>();
  // Token generation is mocked; callbacks exercise the actual SDK's local HMAC
  // verification. Neither branch uploads, fetches, or deletes a real Blob.
  mocks.handleUpload.mockImplementation(async (options: HandleUploadOptions) => {
    if (options.body.type === "blob.generate-client-token") {
      const payload = options.body.payload;
      return options.onBeforeGenerateToken(payload.pathname, payload.clientPayload, payload.multipart);
    }
    return actual.handleUpload(options);
  });
  return { ...actual, handleUpload: mocks.handleUpload };
});

import { POST } from "~/app/api/images/upload/route";
import { imageRouter, IMAGE_CLEANUP_GRACE_MS } from "~/server/api/routers/imageRouter";

const groupId = "caaaaaaaaaaaaaaaaaaaaaaaa";
const otherGroupId = "cbbbbbbbbbbbbbbbbbbbbbbbb";
const imageId = "ciiiiiiiiiiiiiiiiiiiiiiii";
const imageUrl = "https://store.public.blob.vercel-storage.com/pasta-random.png";
const uploadRequest = { type: "blob.generate-client-token", payload: { pathname: "pasta.png", multipart: false, clientPayload: null } };
const callbackBody = { type: "blob.upload-completed", payload: { blob: { url: imageUrl, pathname: "pasta-random.png", downloadUrl: `${imageUrl}?download=1`, contentType: "image/png", contentDisposition: 'inline; filename="pasta.png"', etag: "test-etag" }, tokenPayload: JSON.stringify({ userId: "user_test", groupId }) } };
function request(body: unknown, signature?: string) {
  return new Request("https://food.example/api/images/upload", { method: "POST", headers: { "content-type": "application/json", ...(signature ? { "x-vercel-signature": signature } : {}) }, body: JSON.stringify(body) });
}
function signedRequest(body: unknown) {
  return request(body, createHmac("sha256", "test-signature-secret-not-a-real-token").update(JSON.stringify(body)).digest("hex"));
}
function context(db: Record<string, unknown>) {
  return { db: { user: { findUnique: vi.fn().mockResolvedValue({ groupId, group: { timeZone: "UTC" } }) }, ...db }, auth: { userId: "user_test" }, headers: new Headers() } as unknown as Awaited<ReturnType<typeof createTRPCContext>>;
}
function oldImage() { return { id: imageId, groupId, url: imageUrl, createdAt: new Date(Date.now() - 2 * IMAGE_CLEANUP_GRACE_MS) }; }
function deletionDatabase(recipes: { image: string | null; instructions: string }[] = []) {
  return { uploadedImage: { findUnique: vi.fn().mockResolvedValue(oldImage()), deleteMany: vi.fn().mockResolvedValue({ count: 1 }) }, recipe: { findMany: vi.fn().mockResolvedValue(recipes) } };
}
beforeEach(() => {
  mocks.auth.mockResolvedValue({ userId: "user_test", sessionClaims: { metadata: { groupId: otherGroupId } } });
  mocks.findUser.mockResolvedValue({ groupId });
  mocks.recordUpload.mockResolvedValue({ id: imageId });
  mocks.del.mockResolvedValue(undefined);
});

describe("upload token ownership", () => {
  it("puts current DB membership into token metadata and applies upload limits", async () => {
    const response = await POST(request(uploadRequest));
    expect(response.status).toBe(200);
    const result = await response.json() as { tokenPayload: string; allowedContentTypes: string[]; maximumSizeInBytes: number; addRandomSuffix: boolean; allowOverwrite: boolean };
    expect(JSON.parse(result.tokenPayload)).toEqual({ userId: "user_test", groupId });
    expect(result.maximumSizeInBytes).toBe(5 * 1024 * 1024);
    expect(result.allowedContentTypes).toEqual(["image/jpeg", "image/png", "image/webp"]);
    expect(result.addRandomSuffix).toBe(true);
    expect(result.allowOverwrite).toBe(false);
    expect(mocks.recordUpload).not.toHaveBeenCalled();
  });
  it("rejects missing authentication before any membership access", async () => {
    mocks.auth.mockResolvedValue({ userId: null });
    expect((await POST(request(uploadRequest))).status).toBe(401);
    expect(mocks.findUser).not.toHaveBeenCalled();
  });
  it("rejects an explicit upload target without membership",async()=>{
    expect((await POST(request({...uploadRequest,payload:{...uploadRequest.payload,clientPayload:otherGroupId}}))).status).toBe(403)
  })
  it("rejects a stale household claim when DB membership is absent", async () => {
    mocks.findUser.mockResolvedValue({ groupId: null });
    expect((await POST(request(uploadRequest))).status).toBe(403);
    expect(mocks.recordUpload).not.toHaveBeenCalled();
  });
  it("handles malformed JSON and invalid bodies without leaking exceptions", async () => {
    const malformed = new Request("https://food.example/api/images/upload", { method: "POST", body: "{" });
    expect((await POST(malformed)).status).toBe(400);
    expect((await POST(request({ type: "bogus" }))).status).toBe(400);
    expect(mocks.handleUpload).not.toHaveBeenCalled();
  });
});

describe("verified upload callbacks", () => {
  it.each([undefined, "00"])("never records uploads without a valid provider signature (%s)", async signature => {
    const response = await POST(request(callbackBody, signature));
    expect(response.status).not.toBe(200);
    expect(mocks.recordUpload).not.toHaveBeenCalled();
    expect(mocks.auth).not.toHaveBeenCalled();
  });
  it("records only server-token ownership after actual SDK signature verification", async () => {
    // An extra provider field must survive request validation unchanged for HMAC.
    const body = { ...callbackBody, futureProviderField: "preserve this" };
    const response = await POST(signedRequest(body));
    expect(response.status).toBe(200);
    expect(mocks.recordUpload).toHaveBeenCalledWith({ where: { url: imageUrl, groupId }, create: { url: imageUrl, groupId, userId: "user_test" }, update: {} });
    expect(mocks.auth).not.toHaveBeenCalled();
  });
  it("rejects malformed ownership metadata even in a signed callback", async () => {
    const body = { ...callbackBody, payload: { ...callbackBody.payload, tokenPayload: "{}" } };
    expect((await POST(signedRequest(body))).status).not.toBe(200);
    expect(mocks.recordUpload).not.toHaveBeenCalled();
  });
});

describe("unused image cleanup", () => {
  it("never calls Blob for another household's image", async () => {
    const db = deletionDatabase();
    db.uploadedImage.findUnique.mockResolvedValue(null);
    await expect(imageRouter.createCaller(context(db)).deleteUnusedImage({ id: imageId })).rejects.toMatchObject({ code: "NOT_FOUND" });
    expect(db.uploadedImage.findUnique).toHaveBeenCalledWith({ where: { id: imageId, groupId,pinnedBy:{none:{}} } });
    expect(mocks.del).not.toHaveBeenCalled();
  });
  it("protects uploads less than 24 hours old", async () => {
    const db = deletionDatabase();
    db.uploadedImage.findUnique.mockResolvedValue({ ...oldImage(), createdAt: new Date() });
    await expect(imageRouter.createCaller(context(db)).deleteUnusedImage({ id: imageId })).rejects.toMatchObject({ code: "CONFLICT" });
    expect(mocks.del).not.toHaveBeenCalled();
  });
  it.each([
    { image: imageUrl, instructions: "" },
    { image: null, instructions: JSON.stringify({ blocks: [{ type: "image", data: { file: { url: `${imageUrl}?width=500#detail` } } }] }) },
    { image: null, instructions: "malformed legacy instructions" },
  ])("protects cover images, instruction images, and unreadable recipes", async recipe => {
    const db = deletionDatabase([recipe]);
    await expect(imageRouter.createCaller(context(db)).deleteUnusedImage({ id: imageId })).rejects.toMatchObject({ code: "CONFLICT" });
    expect(mocks.del).not.toHaveBeenCalled();
    expect(db.recipe.findMany).toHaveBeenCalledWith({ where: { groupId }, select: { image: true, instructions: true } });
  });
  it("retains the ownership record if provider deletion fails", async () => {
    const db = deletionDatabase();
    mocks.del.mockRejectedValue(new Error("Provider unavailable"));
    await expect(imageRouter.createCaller(context(db)).deleteUnusedImage({ id: imageId })).rejects.toMatchObject({ code: "INTERNAL_SERVER_ERROR" });
    expect(db.uploadedImage.deleteMany).not.toHaveBeenCalled();
  });
  it("deletes a verified unused old image before removing its ownership record", async () => {
    const db = deletionDatabase();
    await expect(imageRouter.createCaller(context(db)).deleteUnusedImage({ id: imageId })).resolves.toEqual({ deleted: true });
    expect(mocks.del).toHaveBeenCalledWith(imageUrl, { token: "test-signature-secret-not-a-real-token", abortSignal: expect.any(AbortSignal) });
    expect(db.uploadedImage.deleteMany).toHaveBeenCalledWith({ where: { id: imageId, groupId } });
    expect(mocks.del.mock.invocationCallOrder[0]).toBeLessThan(db.uploadedImage.deleteMany.mock.invocationCallOrder[0]!);
  });
  it("lists only old owned uploads that are absent from saved recipes", async () => {
    const images = [{ ...oldImage(), id: imageId }, { ...oldImage(), id: "unused", url: imageUrl.replace("pasta", "soup") }];
    const db = { uploadedImage: { findMany: vi.fn().mockResolvedValue(images) }, recipe: { findMany: vi.fn().mockResolvedValue([{ image: imageUrl, instructions: "" }]) } };
    const result = await imageRouter.createCaller(context(db)).listUnusedImages();
    expect(result.map(image => image.id)).toEqual(["unused"]);
    expect(db.uploadedImage.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: { groupId,pinnedBy:{none:{}}, createdAt: { lte: expect.any(Date) } } }));
    expect(mocks.del).not.toHaveBeenCalled();
  });
});
