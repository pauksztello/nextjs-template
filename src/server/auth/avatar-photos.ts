import { del, list, put } from "@vercel/blob";
import sharp from "sharp";
import { PHOTO_SIZE, PHOTO_TYPES } from "@/lib/photo";

// Photos live in Vercel Blob for now, and only this file knows it (docs/adr/0004-store-photos-in-vercel-blob-for-now.md).
// Credentials come from the environment: on Vercel BLOB_STORE_ID with its OIDC token, locally the dev store's BLOB_READ_WRITE_TOKEN

const folderOf = (userId: string) => `avatars/${userId}/`;

/**
 * Re-encodes a photo as a square WebP, which drops its metadata (GPS, camera), and stores it in the user's folder.
 * Throws if it isn't a JPEG, PNG or WebP. Returns its public URL, for the user's `image`
 */
export async function savePhoto(userId: string, photo: Blob) {
  const image = sharp(await photo.arrayBuffer());
  const { format } = await image.metadata();
  if (!PHOTO_TYPES.includes(`image/${format}`)) {
    throw new Error(`Not a photo: ${format}`);
  }

  const webp = await image
    .resize(PHOTO_SIZE, PHOTO_SIZE, { fit: "cover" })
    .webp({ quality: 85 })
    .toBuffer();
  const { url } = await put(`${folderOf(userId)}photo.webp`, webp, {
    access: "public",
    contentType: "image/webp",
    // A new URL per photo, so it can be cached for good
    addRandomSuffix: true,
    cacheControlMaxAge: 60 * 60 * 24 * 365,
  });
  return url;
}

/**
 * Deletes a photo of the user's, by its URL: the avatar a change just replaced. Does nothing for a glyph, no avatar,
 * or a URL outside their folder. Only this one file: clearing the folder here could delete the photo a save from
 * another tab stored a moment ago. Never throws: a file left behind is only logged, and goes with the account
 */
export async function deletePhoto(
  userId: string,
  url: string | null | undefined,
) {
  if (!url?.includes(`/${folderOf(userId)}`)) return;
  try {
    await del(url);
  } catch (error) {
    console.error("Couldn't delete the old photo", userId, error);
  }
}

/**
 * Deletes every photo in the user's folder, when their account is deleted. That also catches photos a failed or
 * overlapping save left behind. Never throws: a file left behind is only logged
 */
export async function deletePhotos(userId: string) {
  try {
    const { blobs } = await list({ prefix: folderOf(userId) });
    if (blobs.length) await del(blobs.map((blob) => blob.url));
  } catch (error) {
    console.error("Couldn't delete photos", userId, error);
  }
}
