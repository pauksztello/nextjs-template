import { type Account, AccountAvatar } from "@/components/auth/account-avatar";
import { ListButtonRow } from "@/components/list-group";

/** The first row in the list of settings on mobile, larger than the rest: the account, or signing in to one */
export function AccountRow({
  account,
  name,
  ...props
}: Pick<React.ComponentProps<typeof ListButtonRow>, "detail" | "onClick"> & {
  account?: Account;
  name: string;
}) {
  return (
    <ListButtonRow
      media={<AccountAvatar account={account} size="lg" className="my-3.5" />}
      label={<span className="block truncate font-medium text-lg">{name}</span>}
      chevron
      {...props}
    />
  );
}
