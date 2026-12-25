import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { z } from "zod";
import { env } from "~/env";
import { db } from "~/server/db";

const ownership = z.object({ userId: z.string().min(1), groupId: z.string().cuid() });
const uploadBody = z.discriminatedUnion("type", [
  z.object({ type: z.literal("blob.generate-client-token"), payload: z.object({ pathname: z.string().min(1), multipart: z.boolean(), clientPayload: z.string().nullable() }) }),
  z.object({ type: z.literal("blob.upload-completed"), payload: z.object({ blob: z.object({ url: z.string().url().max(768), pathname: z.string(), downloadUrl: z.string(), contentType: z.string(), contentDisposition: z.string(), etag: z.string() }), tokenPayload: z.string().nullish() }) }),
]);
class UploadRequestError extends Error {
  constructor(message: string, readonly status: number) { super(message); }
}

export async function POST(request: Request): Promise<NextResponse> {
  let callback = false;
  try {
    const body: unknown = await request.json();
    if (!uploadBody.safeParse(body).success) throw new UploadRequestError("Invalid upload request.", 400);
    // Pass the original object unchanged: the SDK verifies the callback signature
    // against JSON.stringify(body), including any extra provider fields.
    const typedBody = body as HandleUploadBody;
    callback = typedBody.type === "blob.upload-completed";
    const result = await handleUpload({
      body: typedBody, request, token: env.BLOB_READ_WRITE_TOKEN,
      onBeforeGenerateToken: async (pathname,requested) => {
        const { userId } = await auth();
        if (!userId) throw new UploadRequestError("Sign in to upload an image.", 401);
        const membership = requested ? await db.groupMembership.findUnique({where:{userId_groupId:{userId,groupId:requested}},select:{groupId:true}}): await db.user.findUnique({ where: { id: userId }, select: { groupId: true } });
        if (!membership?.groupId) throw new UploadRequestError("Join a household before uploading images.", 403);
        if (encodeURIComponent(pathname).length > 600) throw new UploadRequestError("Use a shorter image filename.", 400);
        return {
          allowedContentTypes: ["image/jpeg", "image/png", "image/webp"],
          maximumSizeInBytes: 5 * 1024 * 1024,
          addRandomSuffix: true, allowOverwrite: false,
          tokenPayload: JSON.stringify({ userId, groupId: membership.groupId }),
        };
      },
      onUploadCompleted: async ({ blob, tokenPayload }) => {
        // handleUpload calls this only after authenticating the provider signature.
        const owner = ownership.parse(JSON.parse(tokenPayload ?? "null") as unknown);
        const url = z.string().url().max(768).refine(value => value.startsWith("https://")).parse(blob.url);
        await db.uploadedImage.upsert({
          where: { url, groupId: owner.groupId },
          create: { url, groupId: owner.groupId, userId: owner.userId },
          update: {},
        });
      },
    });
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof UploadRequestError) return NextResponse.json({ error: error.message }, { status: error.status });
    // Provider and configuration failures (e.g. a missing Blob token) are only visible here.
    console.error("Image upload failed:", error);
    return NextResponse.json({ error: callback ? "Image upload confirmation could not be processed." : "Image upload could not be started. Please try again." }, { status: callback ? 500 : 400 });
  }
}
