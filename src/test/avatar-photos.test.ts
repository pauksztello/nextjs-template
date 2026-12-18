import { afterEach, expect, mock, test } from "bun:test";
import sharp from "sharp";

// Server Actions read the request from Next, and there's none here: `browser` stands in for its headers
let browser = new Headers();
mock.module("next/headers", () => ({
  headers: async () => browser,
  cookies: async () => ({ set: () => {} }),
}));

// `refresh()` and `updateTag()` need a request Next is serving too
const nextCache = await import("next/cache");
mock.module("next/cache", () => ({
  ...nextCache,
  refresh: () => {},
  updateTag: () => {},
}));

// Imported after the fakes, so they see them. Vercel Blob is faked for every test (src/test/preload.ts)
const { list } = await import("@vercel/blob");
const { auth } = await import("@/server/auth");
const { setAvatar, uploadPhoto } = await import("@/server/auth/actions");
const { deletePhoto, savePhoto } = await import("@/server/auth/avatar-photos");
const { signIn } = await import("@/test/sign-in");
const { deleteUsers } = await import("@/test/users");

// Each test signs in as its own account, deleted afterwards with everything that hangs off it
const emails: string[] = [];
function newEmail() {
  const email = `avatar-photos-test-${crypto.randomUUID()}@example.com`;
  emails.push(email);
  return email;
}
afterEach(() => {
  browser = new Headers();
  return deleteUsers(emails.splice(0));
});

const currentUser = async () => {
  const session = await auth.api.getSession({ headers: browser });
  if (!session) throw new Error("Not signed in");
  return session.user;
};

const aPhoto = async () =>
  new Blob([
    new Uint8Array(
      await sharp({
        create: { width: 8, height: 8, channels: 3, background: "red" },
      })
        .png()
        .toBuffer(),
    ),
  ]);

/** Uploads a photo as the avatar menu does, and returns the URL it's saved under */
async function upload() {
  const formData = new FormData();
  formData.set("photo", await aPhoto());
  expect(await uploadPhoto(formData)).toEqual({ ok: true });
  // Deleting the photo it replaced runs in the background
  await Bun.sleep(1);
  const { image } = await currentUser();
  if (!image) throw new Error("No photo was saved");
  return image;
}

/** The URLs of the photos stored for a user */
const storedFor = async (userId: string) =>
  (await list({ prefix: `avatars/${userId}/` })).blobs.map((blob) => blob.url);

test("a new photo replaces the last one, which is deleted", async () => {
  browser = await signIn(newEmail());
  const { id } = await currentUser();

  const first = await upload();
  expect(await storedFor(id)).toEqual([first]);

  const second = await upload();
  expect(await storedFor(id)).toEqual([second]);
});

test("picking a glyph, or removing the avatar, deletes the photo it replaces", async () => {
  browser = await signIn(newEmail());
  const { id } = await currentUser();

  await upload();
  expect(await setAvatar("abc")).toEqual({ ok: true });
  await Bun.sleep(1);
  expect(await storedFor(id)).toEqual([]);

  await upload();
  expect(await setAvatar(null)).toEqual({ ok: true });
  await Bun.sleep(1);
  expect(await storedFor(id)).toEqual([]);
});

test("a save's cleanup leaves alone the photo another save stored meanwhile", async () => {
  browser = await signIn(newEmail());
  const { id } = await currentUser();
  const old = await upload();

  // Two saves at once, from two tabs: both stored their photo before either cleaned up
  const first = await savePhoto(id, await aPhoto());
  const second = await savePhoto(id, await aPhoto());
  // The first save's cleanup: it replaced `old`
  await deletePhoto(id, old);

  expect(await storedFor(id)).toEqual([first, second]);
});

test("only a photo in the user's own folder is deleted", async () => {
  browser = await signIn(newEmail());
  const mine = await currentUser();
  const myPhoto = await upload();
  browser = await signIn(newEmail());
  const theirs = await currentUser();

  await deletePhoto(theirs.id, myPhoto);
  await deletePhoto(theirs.id, "/avatars/glyphs/abc.svg");
  await deletePhoto(theirs.id, null);

  expect(await storedFor(mine.id)).toEqual([myPhoto]);
});

test("deleting the account deletes every photo of its own, left behind or not", async () => {
  browser = await signIn(newEmail());
  const { id } = await currentUser();
  await upload();
  await savePhoto(id, await aPhoto());

  await auth.api.deleteUser({ body: {}, headers: browser });
  await Bun.sleep(1);

  expect(await storedFor(id)).toEqual([]);
});
