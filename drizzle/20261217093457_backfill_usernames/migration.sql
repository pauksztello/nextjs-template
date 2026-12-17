-- Custom SQL migration file, put your code below! --
-- Gives every account from before usernames one, as generateUsername (src/server/auth/username.ts) does at sign-up:
-- adjective_noun_1234, drawn again while taken or longer than the 20 characters a handle may have. The word lists are copied here, so this stays as it ran
DO $$
DECLARE
  adjectives text[] := ARRAY['able', 'agile', 'amber', 'ample', 'bold', 'brave', 'breezy', 'bright', 'brisk', 'calm', 'candid', 'careful', 'cheerful', 'clever', 'cosy', 'curious', 'daring', 'dawn', 'deft', 'eager', 'early', 'earnest', 'fair', 'faithful', 'fearless', 'fond', 'free', 'fresh', 'friendly', 'gentle', 'genuine', 'giving', 'glad', 'golden', 'good', 'graceful', 'grateful', 'happy', 'hardy', 'helpful', 'honest', 'hopeful', 'humble', 'jolly', 'joyful', 'just', 'keen', 'kind', 'lively', 'loyal', 'lucky', 'merry', 'mild', 'modest', 'noble', 'patient', 'peaceful', 'playful', 'polite', 'proud', 'quick', 'quiet', 'radiant', 'ready', 'serene', 'sincere', 'smart', 'snowy', 'spirited', 'steady', 'sterling', 'still', 'stout', 'sunny', 'sure', 'swift', 'tender', 'thankful', 'thrifty', 'tidy', 'tranquil', 'true', 'trusty', 'upbeat', 'valiant', 'vivid', 'warm', 'watchful', 'wise', 'witty', 'wondrous', 'worthy', 'zealous', 'zesty'];
  nouns text[] := ARRAY['acorn', 'alder', 'aspen', 'badger', 'beaver', 'birch', 'bison', 'bluebird', 'brook', 'canary', 'cedar', 'clover', 'comet', 'condor', 'cougar', 'crane', 'cricket', 'daisy', 'dolphin', 'dove', 'eagle', 'elk', 'falcon', 'fawn', 'fern', 'finch', 'fox', 'gazelle', 'gull', 'harbor', 'hare', 'hawk', 'hazel', 'heron', 'hedgehog', 'ibis', 'iris', 'jay', 'kestrel', 'koala', 'lamb', 'lark', 'laurel', 'lily', 'linden', 'lion', 'lynx', 'magpie', 'maple', 'marten', 'meadow', 'moose', 'nightjar', 'oak', 'orchid', 'osprey', 'otter', 'owl', 'panda', 'pelican', 'penguin', 'pine', 'plover', 'poppy', 'puffin', 'quail', 'rabbit', 'raven', 'reed', 'river', 'robin', 'rowan', 'sparrow', 'spruce', 'squirrel', 'stag', 'starling', 'stork', 'swallow', 'swan', 'thrush', 'tiger', 'tulip', 'turtle', 'violet', 'walrus', 'warbler', 'whale', 'willow', 'wolf', 'wren', 'yak', 'zebra'];
  account record;
  candidate text;
BEGIN
  FOR account IN SELECT id FROM users WHERE username IS NULL LOOP
    LOOP
      candidate := adjectives[1 + floor(random() * array_length(adjectives, 1))::int]
        || '_' || nouns[1 + floor(random() * array_length(nouns, 1))::int]
        || '_' || (1000 + floor(random() * 9000))::int;
      EXIT WHEN length(candidate) <= 20 AND NOT EXISTS (SELECT 1 FROM users WHERE username = candidate);
    END LOOP;
    UPDATE users SET username = candidate WHERE id = account.id;
  END LOOP;
END $$;
