"use client";

import {
  Delete02Icon,
  PencilEdit02Icon,
  ShapesIcon,
} from "@hugeicons/core-free-icons";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { type Account, AccountAvatar } from "@/components/auth/account-avatar";
import { Icon } from "@/components/icon";
import { GlyphPickerDialog } from "@/components/settings/glyph-picker-dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { glyphSeedFrom } from "@/lib/glyph";
import { setAvatar } from "@/server/auth/actions";

/**
 * The Profile section's avatar, with a pencil that opens a menu: choose a glyph, or remove the avatar so initials show.
 * "Upload photo" joins them once photos can be stored (docs/adr/0002-store-photos-in-tigris.md)
 */
export function AvatarField({
  account,
  handle,
}: {
  account: Account;
  handle: string;
}) {
  const t = useTranslations("ProfileSettings");
  const [pickerOpen, setPickerOpen] = useState(false);
  const [isRemoving, startRemoving] = useTransition();

  const remove = () =>
    startRemoving(async () => {
      const result = await setAvatar(null).catch(
        () => ({ ok: false }) as const,
      );
      toast.add(
        result.ok
          ? { title: t("avatarRemoved"), type: "success" }
          : { title: t("saveError"), type: "error" },
      );
    });

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={t("editAvatar")}
          disabled={isRemoving}
          className="group relative flex rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <AccountAvatar
            account={account}
            className="size-12 *:data-[slot=avatar-fallback]:text-lg"
          />
          <span className="absolute -right-1 -bottom-1 flex size-6 items-center justify-center rounded-full border bg-background text-muted-foreground shadow-xs transition-colors group-hover:text-foreground">
            {isRemoving ? (
              <Spinner className="size-3.5" />
            ) : (
              <Icon icon={PencilEdit02Icon} className="size-3.5" />
            )}
          </span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto min-w-48">
          <DropdownMenuItem onClick={() => setPickerOpen(true)}>
            <Icon icon={ShapesIcon} />
            {t("chooseAvatar")}
          </DropdownMenuItem>
          {account.image && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={remove}>
                <Icon icon={Delete02Icon} />
                {t("removeAvatar")}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
      <GlyphPickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        currentSeed={account.image ? glyphSeedFrom(account.image) : undefined}
        handle={handle}
      />
    </>
  );
}
