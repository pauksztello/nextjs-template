"use client";

import { ShuffleIcon } from "@hugeicons/core-free-icons";
import { useTranslations } from "next-intl";
import { type PropsWithChildren, useState, useTransition } from "react";
import { Icon } from "@/components/icon";
import {
  ResponsiveDialog,
  ResponsiveDialogClose,
  ResponsiveDialogFooter,
} from "@/components/responsive-dialog";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import {
  GLYPHS_CREDIT,
  glyphSeedForHandle,
  glyphUrl,
  randomGlyphSeed,
} from "@/lib/glyph";
import { setAvatar } from "@/server/auth/actions";

const TILE_COUNT = 12;

/** `first`, then random seeds up to a full grid */
function tilesStartingWith(first: string) {
  return [
    first,
    ...Array.from({ length: TILE_COUNT - 1 }, () => randomGlyphSeed()),
  ];
}

/** A credit line's link, opening in a new tab */
function CreditLink({ href, children }: PropsWithChildren<{ href: string }>) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="whitespace-nowrap underline underline-offset-2 hover:text-foreground"
    >
      {children}
    </a>
  );
}

/** The grid, Shuffle and Save. Inside the dialog, so each opening starts with fresh tiles */
function GlyphPicker({
  initialSeed,
  savedSeed,
  onSaved,
}: {
  initialSeed: string;
  /** The saved glyph's seed, if the avatar is one. Saving it again would change nothing */
  savedSeed?: string;
  onSaved: () => void;
}) {
  const t = useTranslations("ProfileSettings");
  const [tiles, setTiles] = useState(() => tilesStartingWith(initialSeed));
  const [selected, setSelected] = useState(initialSeed);
  const [isSaving, startSaving] = useTransition();

  const save = () =>
    startSaving(async () => {
      const result = await setAvatar(selected).catch(
        () => ({ ok: false }) as const,
      );
      if (!result.ok) {
        toast.add({ title: t("saveError"), type: "error" });
        return;
      }
      toast.add({ title: t("avatarUpdated"), type: "success" });
      onSaved();
    });

  return (
    <div className="flex flex-col gap-4">
      {/* The dialog has padding of its own, the drawer doesn't */}
      <div className="flex flex-col gap-3 max-md:px-4 max-md:pt-4">
        <RadioGroup
          aria-label={t("chooseAvatar")}
          value={selected}
          onValueChange={(seed) => setSelected(seed)}
          className="grid grid-cols-4 gap-2"
        >
          {tiles.map((seed, index) => (
            <RadioGroupItem
              // By place: Shuffle changes the glyphs, not the tiles
              key={index}
              variant="tile"
              value={seed}
              aria-label={t("glyphLabel", { number: index + 1 })}
            >
              <img src={glyphUrl(seed)} alt="" className="size-full" />
            </RadioGroupItem>
          ))}
        </RadioGroup>
        <div className="flex items-center justify-between gap-2">
          <p className="text-muted-foreground text-xs">
            {t.rich("glyphsCredit", {
              ...GLYPHS_CREDIT,
              workLink: (chunks) => (
                <CreditLink href={GLYPHS_CREDIT.source}>{chunks}</CreditLink>
              ),
              licenseLink: (chunks) => (
                <CreditLink href={GLYPHS_CREDIT.licenseUrl}>
                  {chunks}
                </CreditLink>
              ),
            })}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            // New glyphs everywhere but the chosen one's tile, so it stays where it is
            onClick={() =>
              setTiles((tiles) =>
                tiles.map((seed) =>
                  seed === selected ? seed : randomGlyphSeed(),
                ),
              )
            }
          >
            <Icon icon={ShuffleIcon} data-icon="inline-start" />
            {t("shuffle")}
          </Button>
        </div>
      </div>
      <ResponsiveDialogFooter>
        <ResponsiveDialogClose render={<Button variant="outline" />}>
          {t("cancel")}
        </ResponsiveDialogClose>
        <Button
          type="button"
          onClick={save}
          disabled={isSaving || selected === savedSeed}
        >
          {isSaving && <Spinner data-icon="inline-start" />}
          {t("save")}
        </Button>
      </ResponsiveDialogFooter>
    </div>
  );
}

/**
 * The glyph picker, opened from the avatar's menu. Starts on the current glyph, or one made from the handle.
 * Saving sets the avatar and renders the page again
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
