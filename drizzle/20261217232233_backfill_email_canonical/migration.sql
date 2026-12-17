-- Custom SQL migration file, put your code below! --
-- Gives every account from before email_canonical one, as canonicalEmail (src/lib/canonical-email.ts) does at sign-up:
-- lowercased, and for gmail.com and googlemail.com without dots or a +tag, on gmail.com.
-- Two existing accounts that reach one Gmail mailbox break the unique constraint, and this fails: merge or rename one first
UPDATE users SET email_canonical = CASE
  WHEN split_part(lower(email), '@', 2) IN ('gmail.com', 'googlemail.com')
    THEN replace(split_part(split_part(lower(email), '@', 1), '+', 1), '.', '') || '@gmail.com'
  ELSE lower(email)
END
WHERE email_canonical IS NULL;
