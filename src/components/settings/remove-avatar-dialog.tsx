"use client";

import { useTranslations } from "next-intl";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { toast } from "@/components/ui/toast";
import { useSuccessToast } from "@/hooks/use-success-toast";
import { setAvatar } from "@/server/auth/actions";

/** Asks before removing the avatar, so initials show. Opened by `trigger`, or from outside with `open` */
export function RemoveAvatarDialog({
  onRemoved,
  ...props
}: Pick<
  React.ComponentProps<typeof ConfirmDialog>,
  "trigger" | "open" | "onOpenChange"
> & { onRemoved?: () => void }) {
  const t = useTranslations("ProfileSettings");
  const successToast = useSuccessToast();

  const remove = async () => {
    const { ok } = await setAvatar(null).catch(() => ({ ok: false }));
    if (!ok) return toast.add({ title: t("saveError"), type: "error" });
    successToast(t("avatarRemoved"));
    onRemoved?.();
  };

  return (
    <ConfirmDialog
      {...props}
      title={t("removeAvatarTitle")}
      description={t("removeAvatarDescription")}
      confirmLabel={t("remove")}
      destructive
      onConfirm={remove}
    />
  );
}
