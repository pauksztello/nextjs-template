import { Loading03Icon } from "@hugeicons/core-free-icons";
import type { HugeiconsIconProps } from "@hugeicons/react";
import { cn } from "cn";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/icon";

function Spinner({ className, ...props }: Omit<HugeiconsIconProps, "icon">) {
  const t = useTranslations("Spinner");

  return (
    <Icon
      icon={Loading03Icon}
      data-slot="spinner"
      role="status"
      aria-label={t("label")}
      className={cn("size-4 animate-spin", className)}
      {...props}
    />
  );
}

export { Spinner };
