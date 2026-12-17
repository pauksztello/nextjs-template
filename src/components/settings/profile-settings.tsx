import { HelpCircleIcon } from "@hugeicons/core-free-icons";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { type Account, AccountAvatar } from "@/components/auth/account-avatar";
import { Icon } from "@/components/icon";
import { HandleField } from "@/components/settings/handle-field";
import { NameField } from "@/components/settings/name-field";
import {
  Field,
  FieldContent,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  FieldTitle,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

/** The Account tab's Profile section: photo, first and last name, handle and email. Names and handle save; the photo and email don't yet */
export function ProfileSettings({
  account,
  lastName,
  handle,
}: {
  /** `name` is the first name */
  account: Account;
  lastName: string;
  /** Better Auth's `username`, shown after an @ */
  handle: string;
}) {
  const t = useTranslations("ProfileSettings");
  const id = useId();

  return (
    <FieldSet variant="settings">
      <FieldLegend>{t("title")}</FieldLegend>
      <Field variant="settings">
        <FieldContent>
          <FieldTitle>
            {t("photo")}
            <Tooltip>
              <TooltipTrigger
                aria-label={t("photoHelp")}
                className="flex rounded-full text-muted-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <Icon icon={HelpCircleIcon} className="size-4" />
              </TooltipTrigger>
              <TooltipContent>{t("photoHelp")}</TooltipContent>
            </Tooltip>
          </FieldTitle>
        </FieldContent>
        <AccountAvatar
          account={account}
          className="size-12 *:data-[slot=avatar-fallback]:text-lg"
        />
      </Field>
      <FieldSeparator />
      <NameField
        id={`${id}-first-name`}
        field="name"
        initialValue={account.name}
      />
      <FieldSeparator />
      <NameField
        id={`${id}-last-name`}
        field="lastName"
        initialValue={lastName}
      />
      <FieldSeparator />
      <HandleField id={`${id}-handle`} initialValue={handle} />
      <FieldSeparator />
      <Field variant="settings">
        <FieldContent>
          <FieldLabel htmlFor={`${id}-email`}>{t("email")}</FieldLabel>
        </FieldContent>
        <Input
          id={`${id}-email`}
          type="email"
          defaultValue={account.email}
          autoComplete="email"
        />
      </Field>
    </FieldSet>
  );
}
