"use client";

import { ShuffleIcon } from "@hugeicons/core-free-icons";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/icon";
import {
  ResponsiveDialog,
  ResponsiveDialogBody,
  ResponsiveDialogSave,
} from "@/components/responsive-dialog";
import {
  GlyphGrid,
  GlyphsCredit,
  useGlyphPicker,
} from "@/components/settings/glyph-picker";
import { Button } from "@/components/ui/button";
import { glyphSeedForHandle } from "@/lib/glyph";

/** The grid, Shuffle and Save. Inside the dialog, so each opening starts with fresh tiles */
function GlyphPicker({
  initialSeed,
  savedSeed,
  onSaved,
}: {
  initialSeed: string;
  savedSeed?: string;
  onSaved: () => void;
}) {
  const t = useTranslations("ProfileSettings");
  const { shuffle, changed, save, isSaving, ...grid } = useGlyphPicker({
    firstSeed: initialSeed,
    initialSeed,
    savedSeed,
    onSaved,
  });

  return (
    <>
      <ResponsiveDialogBody>
        <GlyphGrid {...grid} />
        <div className="flex items-center justify-between gap-2">
          <p className="text-muted-foreground text-xs">
            <GlyphsCredit />
          </p>
          <Button type="button" variant="outline" size="sm" onClick={shuffle}>
            <Icon icon={ShuffleIcon} data-icon="inline-start" />
            {t("shuffle")}
          </Button>
        </div>
      </ResponsiveDialogBody>
      <ResponsiveDialogSave
        label={t("save")}
        pending={isSaving}
        disabled={!changed}
        onClick={save}
      />
    </>
  );
}

/**
 * The glyph picker, opened from the avatar's menu. Starts on the current glyph, or one made from the handle.
 * Saving sets the avatar and renders the page again. On mobile, AvatarScreen has the glyphs instead
 */
export function GlyphPickerDialog({
  open,
  onOpenChange,
  currentSeed,
  handle,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The saved glyph's seed, if the avatar is one */
  currentSeed?: string;
  handle: string;
}) {
  const t = useTranslations("ProfileSettings");

  return (
    <ResponsiveDialog
      title={t("chooseAvatar")}
      description={t("chooseAvatarDescription")}
      open={open}
      onOpenChange={onOpenChange}
    >
      <GlyphPicker
        initialSeed={currentSeed ?? glyphSeedForHandle(handle)}
        savedSeed={currentSeed}
        onSaved={() => onOpenChange(false)}
      />
    </ResponsiveDialog>
  );
}
