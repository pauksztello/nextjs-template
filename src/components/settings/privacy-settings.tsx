"use client";

import { useConsentDraft } from "c15t/next";
import { useTranslations } from "next-intl";
import { ListGroup, ListRow, ListSwitchRow } from "@/components/list-group";
import { Link } from "@/i18n/navigation";

/** The privacy settings: a switch per cookie category, saved to c15t as it changes */
export function PrivacySettings() {
  const t = useTranslations("PrivacySettings");
  // c15t: what the switches show. Saving confirms all of them, so one change also answers the banner
  const draft = useConsentDraft();

  return (
    <div className="flex flex-col gap-7">
      {/* The site can't work without these, so there's nothing to switch */}
      <ListGroup footer={t("necessary.description")}>
        <ListRow label={t("necessary.title")} value={t("necessary.alwaysOn")} />
      </ListGroup>
      {/* Only when the visitor's policy lets them choose */}
      {draft.displayedCategories.includes("measurement") && (
        <ListGroup footer={t("measurement.description")}>
          <ListSwitchRow
            label={t("measurement.title")}
            checked={draft.values.measurement}
            onCheckedChange={(checked) => {
              draft.set("measurement", checked);
              draft.save();
            }}
          />
        </ListGroup>
      )}
      <p className="px-(--inset) text-muted-foreground text-xs [&_a]:underline [&_a]:underline-offset-4">
        {t.rich("intro", {
          policy: (chunks) => <Link href="/legal/privacy">{chunks}</Link>,
        })}
      </p>
    </div>
  );
}
