"use client";

import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { PhotoCropDialog } from "@/components/settings/photo-crop-dialog";
import { toast } from "@/components/ui/toast";
import { PHOTO_TYPES } from "@/lib/photo";

/** The largest file it opens. Only its crop is sent, so this spares the browser, not the server */
const MAX_FILE_BYTES = 10 * 1024 * 1024;

/** `choosePhoto` asks for a photo, then opens the dialog that crops and saves it. Render `photoUpload` for both to work */
export function usePhotoUpload(onSaved?: () => void) {
  const t = useTranslations("ProfileSettings");
  const fileInput = useRef<HTMLInputElement>(null);
  const [photo, setPhoto] = useState<string>();
  const [cropOpen, setCropOpen] = useState(false);

  const openPhoto = (file: File | undefined) => {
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

  const photoUpload = (
    <>
      <input
        ref={fileInput}
        type="file"
        accept={PHOTO_TYPES.join(",")}
        hidden
        onChange={(event) => {
          openPhoto(event.target.files?.[0]);
          // So choosing the same file again still fires
          event.target.value = "";
        }}
      />
      <PhotoCropDialog
        src={photo}
        open={cropOpen}
        onOpenChange={setCropOpen}
        onSaved={() => {
          setCropOpen(false);
          onSaved?.();
        }}
        onClosed={() => {
          if (photo) URL.revokeObjectURL(photo);
          setPhoto(undefined);
        }}
      />
    </>
  );

  return { choosePhoto: () => fileInput.current?.click(), photoUpload };
}
