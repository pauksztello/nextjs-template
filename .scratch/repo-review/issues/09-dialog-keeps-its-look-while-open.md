# A dialog keeps the look it opened with until it closes

Status: wontfix

Report: B9, S7. Spec: `../spec.md`, "Settings dialog".

## Problem

`src/components/responsive-dialog.tsx` returns `<Drawer>` or `<Dialog>` depending on `useIsMobile()`. Crossing 768px, which rotating most phones does, makes React unmount one tree and mount the other: trigger-opened dialogs close, and a half-entered code, an unsaved name or a half-done email change start over.

## Change

`ResponsiveDialog` remembers which look it had when it opened and keeps it until it has closed. For trigger-opened (uncontrolled) dialogs it must also wrap `onOpenChange` to know whether it is open. Expect about 12 to 15 lines.

In the same file, `ResponsiveDialogFooter` picks between `DrawerClose` and `DialogClose`, which are the same Base UI component: use `DialogClose` for both, with a short comment saying so.

Follow AGENTS.md for `src/components/ui/`: this file is not in that folder, and `drawer.tsx` itself is not to be trimmed.

## Done when

Checked in a browser:

- Open Settings, Delete account, Send code; resize across 768px: the confirm dialog stays open with its code field.
- A typed but unsaved name survives the resize.
- A dialog opened after the resize has the look for the new width.
- `bun run test`, `bun lint` and `bun run build` pass.

## Comments

Resolved on `settings-code-send-limit` in d3c5475.

Reverted afterwards at the user's request: the look follows the width again, live, as it did before. Switching while open closes a dialog opened from a button and clears unsaved text inside, which they accept over a dialog that looks wrong after a resize.
