import { randomInt } from "node:crypto";
import { eq } from "drizzle-orm";
import { HANDLE_MAX_LENGTH } from "@/lib/handle-rules";
import { isAllowedHandle } from "@/server/auth/handle-check";
import { db } from "@/server/db";
import { users } from "@/server/db/auth-schema";

// Kind words only, in the username plugin's letters, digits, `_` and `.`.
// A handle is at most 20 characters (`maxUsernameLength` in ./index.ts), so `draw` skips pairs too long for it
const adjectives = `
  able agile amber ample bold brave breezy bright brisk calm candid careful
  cheerful clever cosy curious daring dawn deft eager early earnest fair
  faithful fearless fond free fresh friendly gentle genuine giving glad golden
  good graceful grateful happy hardy helpful honest hopeful humble jolly
  joyful just keen kind lively loyal lucky merry mild modest noble patient
  peaceful playful polite proud quick quiet radiant ready serene sincere smart
  snowy spirited steady sterling still stout sunny sure swift tender thankful
  thrifty tidy tranquil true trusty upbeat valiant vivid warm watchful wise
  witty wondrous worthy zealous zesty
`
  .trim()
  .split(/\s+/);

const nouns = `
  acorn alder aspen badger beaver birch bison bluebird brook canary cedar
  clover comet condor cougar crane cricket daisy dolphin dove eagle elk falcon
  fawn fern finch fox gazelle gull harbor hare hawk hazel heron hedgehog ibis
  iris jay kestrel koala lamb lark laurel lily linden lion lynx magpie maple
  marten meadow moose nightjar oak orchid osprey otter owl panda pelican
  penguin pine plover poppy puffin quail rabbit raven reed river robin rowan
  sparrow spruce squirrel stag starling stork swallow swan thrush tiger tulip
  turtle violet walrus warbler whale willow wolf wren yak zebra
`
  .trim()
  .split(/\s+/);

const pick = (words: string[]) => words[randomInt(words.length)];

/** e.g. `gentle_otter_4821`. About 76 million fit in a handle's length, so a draw is rarely taken */
function draw() {
  for (;;) {
    const username = `${pick(adjectives)}_${pick(nouns)}_${randomInt(1000, 10000)}`;
    // Most pairs fit, so this rarely goes round more than once. The words are kind, but a pair is checked like any handle
    if (username.length <= HANDLE_MAX_LENGTH && isAllowedHandle(username))
      return username;
  }
}

/** A random handle no one has yet, for a new account */
export async function generateUsername() {
  let username = draw();
  while (await db.$count(users, eq(users.username, username))) {
    username = draw();
  }
  return username;
}
