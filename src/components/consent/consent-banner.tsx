"use client";

import {
  ConsentBanner as C15tBanner,
  useTranslations as useC15t,
} from "c15t/next";
import { useTranslations } from "next-intl";
import { openPrivacySettings } from "@/components/consent/open-privacy-settings";
import { Button } from "@/components/ui/button";

const actionParts = {
  accept: C15tBanner.AcceptButton,
  reject: C15tBanner.RejectButton,
  customize: C15tBanner.CustomizeButton,
  dismiss: C15tBanner.DismissButton,
};

/** Accept and Reject look the same, so neither is the easier choice, as consent rules ask */
const buttonVariants = {
  accept: "secondary",
  reject: "secondary",
  customize: "ghost",
  dismiss: "default",
} as const;

/**
 * Asks for consent to cookies, looking like the iPhone's alerts and our settings on it, on every screen size.
 * c15t's parts decide when it shows and with which buttons, by the visitor's country, and save the choice. Its own
 * styles are off, so all of the look is here. https://c15t.com/docs/frameworks/next/compose
 */
export function ConsentBanner() {
  const t = useTranslations("Consent");
  const { common } = useC15t();
  const labels = {
    // Shorter than c15t's own labels, which don't fit in Polish
    accept: t("accept"),
    reject: t("reject"),
    customize: common.customize,
    dismiss: common.acknowledge,
  };

  return (
    <C15tBanner.Root
      noStyle
      className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 transition-[translate,opacity] duration-400 ease-apple motion-reduce:transition-none sm:right-auto sm:w-96 starting:translate-y-8 starting:opacity-0"
    >
      <C15tBanner.Card className="flex flex-col gap-4 rounded-(--radius-window) bg-popover p-3.5 text-popover-foreground shadow-2xl outline-none dark:ring-1 dark:ring-foreground/10">
        <C15tBanner.Header className="flex flex-col gap-1.5 px-2 pt-2">
          <C15tBanner.Title className="font-semibold text-base" />
          <C15tBanner.Description
            legalLinks={["privacyPolicy"]}
            className="text-pretty text-muted-foreground text-sm [&_a]:underline [&_a]:underline-offset-4"
          >
            {t("description")}
          </C15tBanner.Description>
        </C15tBanner.Header>
        {/* Each of c15t's groups of buttons is a row */}
        <div className="*:flex *:flex-col *:gap-2 [&>*>*]:flex [&>*>*]:gap-2">
          <C15tBanner.PolicyActions
            renderAction={(action, { key, isPrimary, ...props }) => {
              // Only c15t's preferences dialog has it
              if (action === "save") return null;
              const Action = actionParts[action];
              return (
                <Action
                  key={key}
                  {...props}
                  asChild
                  onClick={
                    action === "customize" ? openPrivacySettings : undefined
                  }
                >
                  <Button
                    variant={buttonVariants[action]}
                    size="lg"
                    className="min-w-0 flex-1"
                  >
                    {labels[action]}
                  </Button>
                </Action>
              );
            }}
          />
        </div>
      </C15tBanner.Card>
    </C15tBanner.Root>
  );
}
