import { useState } from "react";

/**
 * A profile field's saved value and the draft in its input. Its `onKeyDown` leaves the input on Enter, which saves,
 * and puts the saved value back on Escape. Only then does it keep the key from the settings dialog, so an unchanged
 * field's Escape still closes it
 */
export function useSavedValue(initialValue: string) {
  const [saved, setSaved] = useState(initialValue);
  const [value, setValue] = useState(initialValue);
  const changed = value !== saved;

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") event.currentTarget.blur();
    if (event.key !== "Escape" || !changed) return;
    event.preventDefault();
    event.stopPropagation();
    setValue(saved);
  };

  return { saved, setSaved, value, setValue, changed, onKeyDown };
}
