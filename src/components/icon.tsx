import { HugeiconsIcon, type HugeiconsIconProps } from "@hugeicons/react";

/** A Hugeicons icon with the project's stroke width, 2 instead of the library's 1.5 */
export function Icon({ strokeWidth = 2, ...props }: HugeiconsIconProps) {
  return <HugeiconsIcon strokeWidth={strokeWidth} {...props} />;
}
