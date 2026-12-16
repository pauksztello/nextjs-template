"use client";

import { useConsentDraft } from "c15t/next";
import { useTranslations } from "next-intl";
import { Fragment } from "react";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
} from "@/components/ui/field";
import { Switch } from "@/components/ui/switch";
import { useIsMobile } from "@/hooks/use-mobile";
import { Link } from "@/i18n/navigation";

/** c15t's consent categories this tab has texts for, in the order it shows them */
const categories = ["necessary", "functionality", "measurement"] as const;

/** The Privacy tab: a switch per cookie category, each saved to c15t as it changes */
export function PrivacySettings() {
  const t = useTranslations("PrivacySettings");
  const isMobile = useIsMobile();
  // c15t: what the switches show. Saving confirms all of them, so one change also answers the banner
  const draft = useConsentDraft();

  return (
    <FieldSet variant="settings">
      <FieldLegend>{t("title")}</FieldLegend>
      <FieldDescription className="mb-2">
        {t.rich("intro", {
          policy: (chunks) => <Link href="/legal/privacy">{chunks}</Link>,
        })}
      </FieldDescription>
      <FieldGroup className="gap-3">
        {categories
          // Only the categories the visitor's policy lets them choose
          .filter((category) => draft.displayedCategories.includes(category))
          .map((category, index) => (
            <Fragment key={category}>
              {index > 0 && <FieldSeparator />}
              {/* In the drawer, the switch goes below the text */}
              <Field
                orientation={isMobile ? "vertical" : "horizontal"}
                className="gap-3"
              >
                <FieldContent>
                  <FieldLabel htmlFor={`cookies-${category}`}>
                    {t(`${category}.title`)}
                  </FieldLabel>
                  <FieldDescription>
                    {t(`${category}.description`)}
                  </FieldDescription>
                </FieldContent>
                <Switch
                  id={`cookies-${category}`}
                  className="md:self-center"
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
              </Field>
            </Fragment>
          ))}
      </FieldGroup>
    </FieldSet>
  );
}
