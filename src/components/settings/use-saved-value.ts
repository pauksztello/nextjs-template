import { useState } from "react";

/**
 * A profile field's saved value and the draft in its input. `revertOnEscape` puts the saved value back,
 * and only then keeps the key from the settings dialog, so an unchanged field's Escape still closes it
 */
export function useSavedValue(initialValue: string) {
  const [saved, setSaved] = useState(initialValue);
  const [value, setValue] = useState(initialValue);
  const changed = value !== saved;

  const revertOnEscape = (event: React.KeyboardEvent) => {
    if (event.key !== "Escape" || !changed) return;
    event.preventDefault();
    event.stopPropagation();
    setValue(saved);
  };

  return { saved, setSaved, value, setValue, changed, revertOnEscape };
}
