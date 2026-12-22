"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { type Account, AccountAvatar } from "@/components/auth/account-avatar";
import { ListButtonRow, ListGroup } from "@/components/list-group";
import { ResponsiveDialog } from "@/components/responsive-dialog";
import {
  GlyphGrid,
  GlyphsCredit,
  useGlyphPicker,
} from "@/components/settings/glyph-picker";
import { RemoveAvatarDialog } from "@/components/settings/remove-avatar-dialog";
import { usePhotoUpload } from "@/components/settings/use-photo-upload";
import { Button } from "@/components/ui/button";
import { DoneButton } from "@/components/window";
import { glyphSeedForHandle, glyphSeedFrom, glyphUrl } from "@/lib/glyph";

type Props = { account: Account; handle: string };

/** The avatar with a button under it, which opens a window with every way to change it, as in Apple's Contacts */
export function AvatarField(props: Props) {
  const t = useTranslations("ProfileSettings");
  const [open, setOpen] = useState(false);

  return (
    <div className="flex flex-col items-center gap-3">
      <AccountAvatar account={props.account} className={avatarClassName} />
      <ResponsiveDialog
        title={t("avatar")}
        open={open}
        onOpenChange={setOpen}
        trigger={
          <Button variant="raised" size="sm">
            {t("editAvatar")}
          </Button>
        }
      >
        <AvatarChoices {...props} onDone={() => setOpen(false)} />
      </ResponsiveDialog>
    </div>
  );
}

const avatarClassName = "size-24 *:data-[slot=avatar-fallback]:text-4xl";

/** Inside the window, so each opening starts with fresh glyphs. Done saves the chosen one; the rest works at once */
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

  return (
    <div className="flex flex-col gap-7">
      <DoneButton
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
      <ListGroup>
        <ListButtonRow label={t("uploadPhoto")} onClick={choosePhoto} />
      </ListGroup>
      <ListGroup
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
        <ListButtonRow label={t("shuffle")} onClick={shuffle} />
      </ListGroup>
      {account.image && (
        <ListGroup>
          <RemoveAvatarDialog
            onRemoved={onDone}
            trigger={<ListButtonRow label={t("removeAvatar")} destructive />}
          />
        </ListGroup>
      )}
      {photoUpload}
    </div>
  );
}
