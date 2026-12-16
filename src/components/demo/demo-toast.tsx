"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

/** Placeholder to try the toast and the tooltip. Delete when no longer needed */
export function DemoToast() {
  const t = useTranslations("DemoToast");

  return (
    <Tooltip>
      <TooltipTrigger
        render={<Button variant="outline" />}
        onClick={() =>
          toast.add({
            title: t("title"),
            description: t("description"),
            type: "success",
          })
        }
      >
        {t("show")}
      </TooltipTrigger>
      <TooltipContent>{t("tooltip")}</TooltipContent>
    </Tooltip>
  );
}
