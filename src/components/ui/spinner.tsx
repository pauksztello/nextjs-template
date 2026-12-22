import { Loading03Icon } from "@hugeicons/core-free-icons";
import { cn } from "cn";
import { useTranslations } from "next-intl";
import type { ComponentProps } from "react";
import { Icon } from "@/components/icon";

function Spinner({
  className,
  ...props
}: Omit<ComponentProps<typeof Icon>, "icon">) {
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
