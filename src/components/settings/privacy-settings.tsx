"use client";

import { useConsentDraft } from "c15t/next";
import { useTranslations } from "next-intl";
import { Fragment, useId } from "react";
import {
  SettingsGroup,
  SettingsRow,
} from "@/components/settings/settings-group";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
} from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { useIsMobile } from "@/hooks/use-mobile";
import { Link } from "@/i18n/navigation";

/** c15t's consent categories this tab has texts for, in the order it shows them */
const categories = ["necessary", "measurement"] as const;

/** The Privacy tab: a switch per cookie category, each saved to c15t as it changes */
export function PrivacySettings() {
  const t = useTranslations("PrivacySettings");
  // c15t: what the switches show. Saving confirms all of them, so one change also answers the banner
  const draft = useConsentDraft();
  const id = useId();

  const isMobile = useIsMobile();

  const intro = t.rich("intro", {
    policy: (chunks) => <Link href="/legal/privacy">{chunks}</Link>,
  });
  // Only the categories the visitor's policy lets them choose
  const shown = categories.filter((category) =>
    draft.displayedCategories.includes(category),
  );
  const switchFor = (category: (typeof categories)[number]) => (
    <Switch
      id={`${id}-${category}`}
      size={isMobile ? "lg" : "default"}
      // Base UI: a native button, as the label beside it points at it by id
      nativeButton
      render={<button type="button" />}
      checked={draft.values[category]}
      onCheckedChange={(checked) => {
        draft.set(category, checked);
        draft.save();
      }}
      // The site can't work without necessary cookies, so they stay on
      disabled={category === "necessary"}
    />
  );

  if (isMobile) {
    return (
      <div className="flex flex-col gap-7">
        {shown.map((category) => (
          <SettingsGroup key={category} footer={t(`${category}.description`)}>
            {category === "necessary" ? (
              <SettingsRow
                label={t("necessary.title")}
                value={t("necessary.alwaysOn")}
              />
            ) : (
              <SettingsRow
                label={
                  <label htmlFor={`${id}-${category}`}>
                    {t(`${category}.title`)}
                  </label>
                }
              >
                <span className="ml-auto flex">{switchFor(category)}</span>
              </SettingsRow>
            )}
          </SettingsGroup>
        ))}
        <p className="px-(--inset) text-[0.8125rem] text-muted-foreground leading-snug [&_a]:underline [&_a]:underline-offset-4">
          {intro}
        </p>
      </div>
    );
  }

  return (
    <FieldSet variant="settings">
      <FieldLegend>{t("title")}</FieldLegend>
      <FieldDescription>{intro}</FieldDescription>
      {shown.map((category, index) => (
        <Fragment key={category}>
          {index > 0 && <FieldSeparator />}
          <Field variant="settings">
            <FieldContent>
              <FieldLabel htmlFor={`${id}-${category}`}>
                {t(`${category}.title`)}
              </FieldLabel>
              <FieldDescription>
                {t(`${category}.description`)}
                {category === "necessary" && ` ${t("necessary.alwaysOn")}.`}
              </FieldDescription>
            </FieldContent>
            {switchFor(category)}
          </Field>
        </Fragment>
      ))}
    </FieldSet>
  );
}
