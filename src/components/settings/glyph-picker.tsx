"use client";

import { useTranslations } from "next-intl";
import { type PropsWithChildren, useState, useTransition } from "react";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { toast } from "@/components/ui/toast";
import { useSuccessToast } from "@/hooks/use-success-toast";
import { GLYPHS_CREDIT, glyphUrl, randomGlyphSeed } from "@/lib/glyph";
import { setAvatar } from "@/server/auth/actions";

const TILE_COUNT = 12;

/** `first`, then random seeds up to a full grid */
function tilesStartingWith(first: string) {
  return [
    first,
    ...Array.from({ length: TILE_COUNT - 1 }, () => randomGlyphSeed()),
  ];
}

/** The tiles, the chosen one, and saving it as the avatar */
export function useGlyphPicker({
  firstSeed,
  initialSeed,
  savedSeed,
  onSaved,
}: {
  /** The first tile's */
  firstSeed: string;
  /** The one chosen from the start, if any */
  initialSeed: string | null;
  /** The saved glyph's seed, if the avatar is one. Saving it again would change nothing */
  savedSeed?: string;
  onSaved: () => void;
}) {
  const t = useTranslations("ProfileSettings");
  const successToast = useSuccessToast();
  const [tiles, setTiles] = useState(() => tilesStartingWith(firstSeed));
  const [selected, setSelected] = useState(initialSeed);
  const [isSaving, startSaving] = useTransition();

  const save = () =>
    startSaving(async () => {
      if (!selected) return;
      const result = await setAvatar(selected).catch(() => ({ ok: false }));
      if (!result.ok) {
        toast.add({ title: t("saveError"), type: "error" });
        return;
      }
      successToast(t("avatarUpdated"));
      onSaved();
    });

  // New glyphs everywhere but the chosen one's tile, so it stays where it is
  const shuffle = () =>
    setTiles((tiles) =>
      tiles.map((seed) => (seed === selected ? seed : randomGlyphSeed())),
    );

  const changed = selected !== null && selected !== savedSeed;
  return { tiles, selected, setSelected, shuffle, changed, save, isSaving };
}

export function GlyphGrid({
  tiles,
  selected,
  setSelected,
}: Pick<
  ReturnType<typeof useGlyphPicker>,
  "tiles" | "selected" | "setSelected"
>) {
  const t = useTranslations("ProfileSettings");

  return (
    <RadioGroup<string | null>
      aria-label={t("chooseAvatar")}
      value={selected}
      onValueChange={(seed) => setSelected(seed)}
      className="grid grid-cols-4 gap-2 max-md:gap-3"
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
  );
}

/** Who made the glyphs, as their license asks */
export function GlyphsCredit() {
  const t = useTranslations("ProfileSettings");

  return t.rich("glyphsCredit", {
    ...GLYPHS_CREDIT,
    workLink: (chunks) => (
      <CreditLink href={GLYPHS_CREDIT.source}>{chunks}</CreditLink>
    ),
    licenseLink: (chunks) => (
      <CreditLink href={GLYPHS_CREDIT.licenseUrl}>{chunks}</CreditLink>
    ),
  });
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
