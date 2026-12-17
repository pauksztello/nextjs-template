/**
 * The mailbox an email address reaches, for telling whether two addresses belong to one person. Only for comparing:
 * we store, show and mail the address with its dots and `+tag` (docs/adr/0006-gmail-addresses-compared-canonically.md).
 *
 * Lowercased for every address. Gmail alone documents more: dots and a `+tag` in the part before the @
 * don't change the mailbox, and googlemail.com is gmail.com (docs/research/email-normalization.md, section 2).
 * Other domains keep dots and `+`, as on Google Workspace, where `j.doe@` and `jdoe@` can be two people
 */
export function canonicalEmail(email: string) {
  const address = email.toLowerCase();
  const [local = "", domain] = address.split("@");
  if (domain !== "gmail.com" && domain !== "googlemail.com") return address;
  return `${local.replace(/\+.*/, "").replaceAll(".", "")}@gmail.com`;
}

/**
 * The error code Better Auth answers with when signing up with an address whose mailbox already has an account,
 * spelled another way. From an email code it comes back as the error's `code`, from Google as `?error=`
 */
export const EMAIL_SPELLING_TAKEN = "email_spelling_taken";
