import { UserIcon } from "@hugeicons/core-free-icons";
import { Icon } from "@/components/icon";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

/** What the browser gets of the signed-in user */
export type Account = { name: string; email: string; image?: string | null };

/** The signed-in user cut down to an `Account`: only these fields reach the browser */
export function toAccount({ name, email, image }: Account): Account {
  return { name, email, image };
}

/** Up to two initials from the name, or the email's first letter */
function initials({ name, email }: Account) {
  const letters = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]);
  return (letters.length ? letters.join("") : email[0]).toUpperCase();
}

/** The account's photo or initials, or a person icon when signed out */
export function AccountAvatar({
  account,
  ...props
}: Pick<React.ComponentProps<typeof Avatar>, "size" | "className"> & {
  account?: Account | null;
}) {
  return (
    <Avatar {...props}>
      {account?.image && <AvatarImage src={account.image} alt="" />}
      <AvatarFallback>
        {account ? (
          initials(account)
        ) : (
          <Icon icon={UserIcon} className="size-5/9" />
        )}
      </AvatarFallback>
    </Avatar>
  );
}
