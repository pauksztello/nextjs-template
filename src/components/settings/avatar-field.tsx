"use client";

import {
  Delete02Icon,
  Image01Icon,
  PencilEdit02Icon,
  ShapesIcon,
} from "@hugeicons/core-free-icons";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { type Account, AccountAvatar } from "@/components/auth/account-avatar";
import { Icon } from "@/components/icon";
import { AvatarScreen } from "@/components/settings/avatar-screen";
import { GlyphPickerDialog } from "@/components/settings/glyph-picker-dialog";
import { usePhotoUpload } from "@/components/settings/use-photo-upload";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { useIsMobile } from "@/hooks/use-mobile";
import { glyphSeedFrom } from "@/lib/glyph";
import { setAvatar } from "@/server/auth/actions";

type Props = { account: Account; handle: string };

/**
 * The Profile section's avatar, with a pencil that opens a menu: upload and crop a photo, choose a glyph,
 * or remove the avatar so initials show. On mobile, AvatarScreen instead
 */
export function AvatarField(props: Props) {
  return useIsMobile() ? (
    <AvatarScreen {...props} />
  ) : (
    <AvatarMenu {...props} />
  );
}

function AvatarMenu({ account, handle }: Props) {
  const t = useTranslations("ProfileSettings");
  const [pickerOpen, setPickerOpen] = useState(false);
  const { choosePhoto, photoUpload } = usePhotoUpload();
  const [isRemoving, startRemoving] = useTransition();

  const remove = () =>
    startRemoving(async () => {
      const result = await setAvatar(null).catch(() => ({ ok: false }));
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
          className="group relative flex w-fit rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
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
          <DropdownMenuItem onClick={choosePhoto}>
            <Icon icon={Image01Icon} />
            {t("uploadPhoto")}
          </DropdownMenuItem>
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
      {photoUpload}
      <GlyphPickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        currentSeed={account.image ? glyphSeedFrom(account.image) : undefined}
        handle={handle}
      />
    </>
  );
}
