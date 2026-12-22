"use client";

import { useTranslations } from "next-intl";
import { ListGroup } from "@/components/list-group";
import { DeviceRow } from "@/components/settings/device-row";
import { SettingsScreen } from "@/components/settings/settings-screen";
import { settingsTiles } from "@/components/settings/settings-tiles";
import { SignOutOtherDevicesRow } from "@/components/settings/sign-out-rows";
import type { ListedSession } from "@/server/auth/sessions";

/** Where the account is signed in: a row for each session, which opens it */
export function DevicesScreen({ sessions }: { sessions: ListedSession[] }) {
  const t = useTranslations("SettingsDialog");

  return (
    <SettingsScreen
      place="devices"
      title={t("devices")}
      value={sessions.length}
      {...settingsTiles.devices}
    >
      <ListGroup>
        {sessions.map((session) => (
          <DeviceRow key={session.id} session={session} />
        ))}
      </ListGroup>
      {sessions.length > 1 && (
        <ListGroup>
          <SignOutOtherDevicesRow />
        </ListGroup>
      )}
    </SettingsScreen>
  );
}
