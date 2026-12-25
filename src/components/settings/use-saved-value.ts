import { useState } from "react";

/**
 * The input of a profile field: `saved`, from the server, until something is typed, then the draft, until `reset`.
 * Its `onKeyDown` leaves the input on Enter, which saves, and puts the saved value back on Escape. Only then does it
 * keep the key from the settings dialog, so an unchanged field's Escape still closes it
 */
export function useSavedValue(saved: string) {
  const [draft, setDraft] = useState<string | null>(null);
  const value = draft ?? saved;
  const changed = value !== saved;
  const reset = () => setDraft(null);

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") event.currentTarget.blur();
    if (event.key !== "Escape" || !changed) return;
    event.preventDefault();
    event.stopPropagation();
    reset();
  };

  return { value, setValue: setDraft, reset, changed, onKeyDown };
}
