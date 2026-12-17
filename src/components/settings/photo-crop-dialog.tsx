"use client";

import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import Cropper, { type Area } from "react-easy-crop";
import {
  ResponsiveDialog,
  ResponsiveDialogClose,
  ResponsiveDialogFooter,
} from "@/components/responsive-dialog";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import { PHOTO_SIZE } from "@/lib/photo";
import { uploadPhoto } from "@/server/auth/actions";

const MAX_ZOOM = 4;

/**
 * The part of `src` in `area` as a square WebP at the saved size, kept transparent. Far under a Server Action's 1 MB.
 * Browsers that can't encode WebP give a PNG, which the server takes too
 */
async function cropPhoto(src: string, area: Area) {
  const image = new Image();
  image.src = src;
  await image.decode();

  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = PHOTO_SIZE;
  canvas
    .getContext("2d")
    ?.drawImage(
      image,
      area.x,
      area.y,
      area.width,
      area.height,
      0,
      0,
      PHOTO_SIZE,
      PHOTO_SIZE,
    );
  return new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/webp", 0.92),
  );
}

/** The cropper, zoom and Save. Inside the dialog, so each photo starts centred */
function PhotoCropper({ src, onSaved }: { src: string; onSaved: () => void }) {
  const t = useTranslations("ProfileSettings");
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [area, setArea] = useState<Area>();
  const [isSaving, startSaving] = useTransition();

  const upload = async () => {
    const photo = area && (await cropPhoto(src, area));
    if (!photo) return false;
    const formData = new FormData();
    formData.set("photo", photo);
    return (await uploadPhoto(formData)).ok;
  };

  const save = () =>
    startSaving(async () => {
      if (!(await upload().catch(() => false))) {
        toast.add({ title: t("saveError"), type: "error" });
        return;
      }
      toast.add({ title: t("photoUpdated"), type: "success" });
      onSaved();
    });

  return (
    <div className="flex flex-col gap-4">
      {/* The dialog has padding of its own, the drawer doesn't */}
      <div className="flex flex-col gap-4 max-md:px-4 max-md:pt-4">
        <div className="relative aspect-square w-full overflow-hidden rounded-lg bg-muted">
          <Cropper
            image={src}
            crop={crop}
            zoom={zoom}
            maxZoom={MAX_ZOOM}
            aspect={1}
            cropShape="round"
            showGrid={false}
            // Our corners are squircles by default; rounded-full keeps the crop a circle
            classes={{ cropAreaClassName: "rounded-full" }}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={(_, pixels) => setArea(pixels)}
          />
        </div>
        <Slider
          thumbLabel={t("zoom")}
          value={zoom}
          min={1}
          max={MAX_ZOOM}
          step={0.01}
          onValueChange={setZoom}
        />
      </div>
      <ResponsiveDialogFooter>
        <ResponsiveDialogClose render={<Button variant="outline" />}>
          {t("cancel")}
        </ResponsiveDialogClose>
        <Button type="button" onClick={save} disabled={isSaving || !area}>
          {isSaving && <Spinner data-icon="inline-start" />}
          {t("save")}
        </Button>
      </ResponsiveDialogFooter>
    </div>
  );
}

/** Crops a chosen photo to a circle, with drag and zoom, then saves it as the avatar */
export function PhotoCropDialog({
  src,
  open,
  onOpenChange,
  onClosed,
}: {
  /** The chosen file, as an object URL */
  src: string | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Once the closing animation ends, so `src` can go */
  onClosed: () => void;
}) {
  const t = useTranslations("ProfileSettings");

  return (
    <ResponsiveDialog
      title={t("cropPhoto")}
      description={t("cropPhotoDescription")}
      open={open}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={(open) => !open && onClosed()}
    >
      {src && <PhotoCropper src={src} onSaved={() => onOpenChange(false)} />}
    </ResponsiveDialog>
  );
}
