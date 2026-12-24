# Recipe image storage and cleanup

Recipe image uploads use public Vercel Blob URLs. Anyone who receives a URL can
view that file; household API authorization does not make the URL private. The
application continues to use this existing product behavior.

The upload endpoint verifies current database household membership before issuing
a client token, permits JPEG/PNG/WebP files up to 5 MB, disables overwrites, and
adds a random filename suffix. Server-generated token metadata carries the
uploader and household IDs. Ownership is recorded only in the completion callback
after the Blob SDK verifies the provider signature. Callback retries do not reset
the upload date or transfer ownership.

New uploads are protected from cleanup for 24 hours. Household settings lists old,
tracked uploads that are absent from saved recipe cover images and parsed image
blocks, including archived recipes. A malformed instruction document blocks
cleanup until it is repaired. Deletion rechecks household ownership, upload age,
and saved recipe references before calling Blob. The ownership record is retained
if provider deletion fails so a later attempt can retry.

Cleanup requires explicit confirmation. It cannot see unsaved browser editor
content; finish or close open editing sessions first. Saved references are checked
immediately before deletion, but Blob and MySQL do not support an atomic combined
transaction. Coordinate cleanup with other household members who may be editing.

Only uploads recorded by the new verified callback are offered for deletion.
Existing files are not imported by guessing their owners. A failed or unreachable
callback can leave an untracked file; verify the callback route is reachable in a
configured preview before releasing. No automatic deletion job is installed.

The migration adds UploadedImage independently of the earlier data-preservation
migration. Its URL index uses binary collation because Blob paths are case
sensitive. Apply all migrations and regenerate Prisma before deployment.
