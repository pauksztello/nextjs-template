import {
  Key01Icon,
  LanguageCircleIcon,
  PaintBoardIcon,
  SecurityLockIcon,
  SmartPhone01Icon,
  UserIcon,
} from "@hugeicons/core-free-icons";

/** Each place's icon on its color, the same in the list on mobile and in the window's sidebar */
export const settingsTiles = {
  account: { icon: UserIcon, tile: "bg-neutral-500" },
  signInMethods: { icon: Key01Icon, tile: "bg-zinc-500" },
  devices: { icon: SmartPhone01Icon, tile: "bg-green-600" },
  appearance: { icon: PaintBoardIcon, tile: "bg-indigo-500" },
  language: { icon: LanguageCircleIcon, tile: "bg-sky-600" },
  privacy: { icon: SecurityLockIcon, tile: "bg-blue-600" },
};
