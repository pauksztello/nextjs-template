import {
  LanguageCircleIcon,
  PaintBoardIcon,
  SecurityLockIcon,
  UserIcon,
} from "@hugeicons/core-free-icons";

/** Each place's icon on its color, the same in the list on mobile and in the window's sidebar */
export const settingsTiles = {
  account: { icon: UserIcon, tile: "bg-neutral-500" },
  appearance: { icon: PaintBoardIcon, tile: "bg-indigo-500" },
  language: { icon: LanguageCircleIcon, tile: "bg-sky-600" },
  privacy: { icon: SecurityLockIcon, tile: "bg-blue-600" },
};
