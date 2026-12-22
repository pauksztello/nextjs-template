"use client";

import {
  Delete02Icon,
  Image01Icon,
  PencilEdit02Icon,
  ShapesIcon,
} from "@hugeicons/core-free-icons";
import { useTranslations } from "next-intl";
import { useRef, useState, useTransition } from "react";
import { type Account, AccountAvatar } from "@/components/auth/account-avatar";
import { Icon } from "@/components/icon";
import { GlyphPickerDialog } from "@/components/settings/glyph-picker-dialog";
import { PhotoCropDialog } from "@/components/settings/photo-crop-dialog";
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
import { PHOTO_TYPES } from "@/lib/photo";
import { setAvatar } from "@/server/auth/actions";

/** The largest file the menu opens. Only its crop is sent, so this spares the browser, not the server */
const MAX_FILE_BYTES = 10 * 1024 * 1024;

/**
 * The Profile section's avatar, with a pencil that opens a menu: upload and crop a photo, choose a glyph,
 * or remove the avatar so initials show. On mobile, larger and with a button for the menu under it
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
  const fileInput = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<string>();
  const [cropOpen, setCropOpen] = useState(false);
  const [isRemoving, startRemoving] = useTransition();

  const isMobile = useIsMobile();

  const choosePhoto = (file: File | undefined) => {
    if (!file) return;
    if (!PHOTO_TYPES.includes(file.type)) {
      toast.add({ title: t("photoUnsupported"), type: "error" });
    } else if (file.size > MAX_FILE_BYTES) {
      toast.add({ title: t("photoTooLarge"), type: "error" });
    } else {
      setPhoto(URL.createObjectURL(file));
      setCropOpen(true);
    }
  };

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
        {isMobile ? (
          <div className="flex flex-col items-center gap-3">
            <AccountAvatar
              account={account}
              className="size-24 *:data-[slot=avatar-fallback]:text-4xl"
            />
            <DropdownMenuTrigger
              disabled={isRemoving}
              className="flex h-9 items-center gap-2 rounded-full bg-popover px-4 font-medium text-[0.9375rem] outline-none active:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {isRemoving && <Spinner />}
              {t("editAvatar")}
            </DropdownMenuTrigger>
          </div>
        ) : (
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
        )}
        <DropdownMenuContent
          align={isMobile ? "center" : "end"}
          className="w-auto min-w-48"
        >
          <DropdownMenuItem onClick={() => fileInput.current?.click()}>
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
      <input
        ref={fileInput}
        type="file"
        accept={PHOTO_TYPES.join(",")}
        hidden
        onChange={(event) => {
          choosePhoto(event.target.files?.[0]);
          // So choosing the same file again still fires
          event.target.value = "";
        }}
      />
      <PhotoCropDialog
        src={photo}
        open={cropOpen}
        onOpenChange={setCropOpen}
        onClosed={() => {
          if (photo) URL.revokeObjectURL(photo);
          setPhoto(undefined);
        }}
      />
      <GlyphPickerDialog
        open={pickerOpen}
        onOpenChange={setPickerOpen}
        currentSeed={account.image ? glyphSeedFrom(account.image) : undefined}
        handle={handle}
      />
    </>
  );
}
