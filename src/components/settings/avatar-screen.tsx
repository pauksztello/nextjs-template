"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { type Account, AccountAvatar } from "@/components/auth/account-avatar";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { MobileSheet, SheetDoneButton } from "@/components/mobile-sheet";
import {
  GlyphGrid,
  GlyphsCredit,
  useGlyphPicker,
} from "@/components/settings/glyph-picker";
import {
  SettingsButtonRow,
  SettingsGroup,
} from "@/components/settings/settings-group";
import { usePhotoUpload } from "@/components/settings/use-photo-upload";
import { toast } from "@/components/ui/toast";
import { glyphSeedForHandle, glyphSeedFrom, glyphUrl } from "@/lib/glyph";
import { setAvatar } from "@/server/auth/actions";

type Props = { account: Account; handle: string };

/** On mobile, the avatar with a button under it, which opens a screen with every way to change it, as in the iPhone's Contacts */
export function AvatarScreen(props: Props) {
  const t = useTranslations("ProfileSettings");
  const [open, setOpen] = useState(false);

  return (
    <div className="flex flex-col items-center gap-3">
      <AccountAvatar account={props.account} className={avatarClassName} />
      <MobileSheet
        title={t("avatar")}
        open={open}
        onOpenChange={setOpen}
        trigger={
          <button
            type="button"
            // The area to tap is 44 tall, the smallest Apple allows
            className="relative flex h-9 items-center rounded-full bg-popover px-4 font-medium text-[0.9375rem] outline-none after:absolute after:-inset-y-1 after:inset-x-0 active:bg-accent focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {t("editAvatar")}
          </button>
        }
      >
        <AvatarChoices {...props} onDone={() => setOpen(false)} />
      </MobileSheet>
    </div>
  );
}

const avatarClassName = "size-24 *:data-[slot=avatar-fallback]:text-4xl";

/** Inside the screen, so each opening starts with fresh glyphs. Done saves the chosen one; the rest works at once */
function AvatarChoices({
  account,
  handle,
  onDone,
}: Props & { onDone: () => void }) {
  const t = useTranslations("ProfileSettings");
  const savedSeed = account.image ? glyphSeedFrom(account.image) : undefined;
  const { shuffle, changed, save, isSaving, ...grid } = useGlyphPicker({
    firstSeed: savedSeed ?? glyphSeedForHandle(handle),
    initialSeed: savedSeed ?? null,
    savedSeed,
    onSaved: onDone,
  });
  const { choosePhoto, photoUpload } = usePhotoUpload(onDone);

  const remove = async () => {
    const { ok } = await setAvatar(null).catch(() => ({ ok: false }));
    if (ok) onDone();
    else toast.add({ title: t("saveError"), type: "error" });
  };

  return (
    <div className="flex flex-col gap-7">
      <SheetDoneButton
        label={t("save")}
        pending={isSaving}
        disabled={!changed}
        onClick={save}
      />
      <div className="flex justify-center">
        <AccountAvatar
          account={
            changed && grid.selected
              ? { ...account, image: glyphUrl(grid.selected) }
              : account
          }
          className={avatarClassName}
        />
      </div>
      <SettingsGroup>
        <SettingsButtonRow label={t("uploadPhoto")} onClick={choosePhoto} />
      </SettingsGroup>
      <SettingsGroup
        header={t("chooseAvatar")}
        footer={
          <p>
            <GlyphsCredit />
          </p>
        }
      >
        <div className="mx-(--inset) border-b py-4">
          <GlyphGrid {...grid} />
        </div>
        <SettingsButtonRow label={t("shuffle")} onClick={shuffle} />
      </SettingsGroup>
      {account.image && (
        <SettingsGroup>
          <ConfirmDialog
            title={t("removeAvatarTitle")}
            description={t("removeAvatarDescription")}
            confirmLabel={t("remove")}
            destructive
            onConfirm={remove}
            trigger={
              <SettingsButtonRow label={t("removeAvatar")} destructive />
            }
          />
        </SettingsGroup>
      )}
      {photoUpload}
    </div>
  );
}
