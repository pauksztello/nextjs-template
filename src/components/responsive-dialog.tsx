"use client";

import { Cancel01Icon } from "@hugeicons/core-free-icons";
import { useTranslations } from "next-intl";
import { Icon } from "@/components/icon";
import { MobileSheet } from "@/components/mobile-sheet";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { WindowContent, windowTitleClassName } from "@/components/window";
import { useIsMobile } from "@/hooks/use-mobile";

/**
 * Every window in the app but alerts, which are ConfirmDialog's: in the middle of larger screens, and a MobileSheet on
 * mobile, a tall sheet or, opened from inside one, a screen that slides in over it. Both look the same inside
 */
export function ResponsiveDialog(
  props: React.ComponentProps<typeof MobileSheet>,
) {
  const t = useTranslations("Dialog");
  if (useIsMobile()) return <MobileSheet {...props} />;

  const { title, description, trigger, children, ...root } = props;
  return (
    <Dialog {...root}>
      {trigger && <DialogTrigger render={trigger} />}
      <DialogContent>
        <WindowContent
          button={
            <DialogClose
              aria-label={t("close")}
              render={<Button variant="raised" size="icon" />}
            >
              <Icon icon={Cancel01Icon} />
            </DialogClose>
          }
          title={
            <DialogTitle className={windowTitleClassName}>{title}</DialogTitle>
          }
          description={
            description && <DialogDescription>{description}</DialogDescription>
          }
        >
          {children}
        </WindowContent>
      </DialogContent>
    </Dialog>
  );
}
