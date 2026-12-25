import { type Account, AccountAvatar } from "@/components/auth/account-avatar";

/** The avatar with a title and a line under it, for a row in the avatar's menu or the sidebar of settings. Without `account`, it's for signing in */
export function AccountSummary({
  account,
  title,
  detail,
}: {
  account?: Account;
  title: string;
  detail?: string;
}) {
  return (
    <>
      <AccountAvatar account={account} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{title}</span>
        {detail && (
          <span className="block truncate text-muted-foreground text-xs">
            {detail}
          </span>
        )}
      </span>
    </>
  );
}
