import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { NextResponse } from 'next/server';
import { auth } from '@clerk/nextjs/server'
import { env } from '~/env';

export async function POST(request: Request): Promise<NextResponse> {
    const body = (await request.json()) as HandleUploadBody;

    try {
        const jsonResponse = await handleUpload({
            body,
            request,
            token: env.BLOB_READ_WRITE_TOKEN,
            onBeforeGenerateToken: async (
                pathname,
            ) => {
                // Generate a client token for the browser to upload the file
                // Make sure to authenticate and authorize users
                const { userId, isAuthenticated } = await auth()
                if (!isAuthenticated || !userId) {
                    throw new Error('User not authenticated');
                }

                return {
                    allowedContentTypes: ['image/jpeg', 'image/png', 'image/webp'],
                    addRandomSuffix: true,
                    tokenPayload: JSON.stringify({
                        // optional, sent to your server on upload completion
                        // you could pass a user id from auth, or a value from clientPayload
                    }),
                    maximumSizeInBytes: 5 * 1024 * 1024, // 5MB
                };
            },
            onUploadCompleted: async ({ blob, tokenPayload }) => {
                // Called by Vercel API on client upload completion
                // Run any logic after the file upload completed
            },
        });

        return NextResponse.json(jsonResponse);
    } catch (error) {
        return NextResponse.json(
            { error: (error as Error).message },
            { status: 400 }, // The webhook will retry 5 times waiting for a 200
        );
    }
}