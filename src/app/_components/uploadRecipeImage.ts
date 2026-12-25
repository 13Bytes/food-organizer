import { upload } from "@vercel/blob/client"
import type { useI18n } from "~/i18n/client"

export const recipeImageTypes = ["image/jpeg", "image/png", "image/webp"]

export async function uploadRecipeImage(
  file: File,
  t: ReturnType<typeof useI18n>["t"],
  groupId?: string | null,
) {
  if (!recipeImageTypes.includes(file.type) || file.size > 5 * 1024 * 1024)
    throw new Error(t("Choose a JPEG, PNG, or WebP image up to 5 MB."))
  try {
    const blob = await upload(file.name, file, {
      access: "public",
      handleUploadUrl: "/api/images/upload",
      clientPayload: groupId ?? undefined,
    })
    return blob.url
  } catch {
    throw new Error(t("Could not upload the photo. Please try again."))
  }
}
