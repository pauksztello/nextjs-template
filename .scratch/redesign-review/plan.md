# Redesign review: findings and plan

Status: resolved

Reviews everything since `83d91f4`. Each finding was checked in the running app (375, 430, 800 and 1100 wide, both themes, both languages), in the installed packages' source, or in their docs.

## Findings

### Bugs a visitor meets

1. The devices table is wider than the settings window (746px in 608 at 1100 wide, worse at 800 and in Polish), so "Last active" and each row's menu, the only way to sign that device out, are cut off.
2. The theme previews overlap each other in the settings window at 800 wide.
3. A link to a screen on mobile (`?settings=profile`) leaves the focus on the page under the screen. After the back arrow it's lost to `<body>`.
4. On larger screens, closing "Change your email address" sends the focus to the account menu behind settings, not to the row that opened it.
5. An error toast is cut off in Polish on a phone ("Nie udało się zapisać. Spróbuj pono…").
6. Settings opened by a link and swiped away while a name is being typed lose the name where the browser doesn't blur the field itself (Chromium; Base UI does it in WebKit).
7. Reduced motion is ignored by the sheet, windows, alerts, menus and toasts. Only screens and the banner follow it.
8. The keyboard's focus on a row is an 8% tint, about 1.2:1. WCAG 1.4.11 asks for 3:1.
9. A field's placeholder is 2.9:1 to 3.7:1, and it's the only visible label where a screen has one field.
10. On mobile a text field is 32px of its 52px row, and the site's name in the header 25px, under the 44 the guide asks for.
11. The sign-in window on larger screens starts on its X, the email window in its field. The guide asks for the field.
12. "Devices" is followed at once by the header "Where you're signed in", which the guide rules out.

### Structure

- `MobileSheet`'s screens keep a list of open ids, a second context for "is my parent open", and three states per screen, to know what's covered and what closes together. Nesting each screen in the page it was opened from gives both for free, with CSS.
- The devices exist twice: rows with a screen each on mobile, a table with menus and badges on larger screens. The table is the only use of `table`, `badge` and of `open` on `ConfirmDialog`.
- Appearance, language and privacy are put together twice, for mobile and for the window.
- The alert's card is written out twice, in `alert-dialog` and the consent banner.
- Repeated at call sites: `flex flex-col gap-5/gap-7` around every window's content, text on the grey, the red error in place of a footer, link underlines, a button's spinner, "is this button's own transition running" in three code forms, avatar sizes, `autoFocus={!isMobile}`.
- `EmailField` remounts its dialog with a counter as `key`, to start over. The content of any other window already starts over, as it unmounts.
- Unused: the files `empty`, `input`, `input-group`, `label`, `select`, `textarea`, `tooltip` (only its provider, in the layout); most of `field`, `drawer` (other directions, snap points, nesting, handle), `dropdown-menu` (submenus, checkboxes, radios, labels, shortcuts), `toast` (the default look, close, action, description, four of six types), `avatar`; the segmented `tabs`, `Button`'s `link` and `icon-sm`, `Switch`'s `sm`, vertical `Slider`; the colors `card`, `secondary`, `muted` (as a surface); the font `heading`; the text `ProfileSettings.chooseAvatarDescription`.

### Guidelines

Tested on a "Notifications" settings screen and an installed `checkbox`. Guesses it left:

- which files a new settings place goes through, and where its texts go;
- the gap between groups (`gap-5` or `gap-7`), and who sets it;
- which of our classes replace shadcn's (`bg-muted`, `h-9`, `rounded-md`, `ring-3 ring-ring/50`, `border-input`…), and what disabled, invalid and hover look like;
- what to do with parts of the installed file nothing uses;
- whether `Input`, segmented tabs and selects, which the guide offers, are real: nothing used them.

The guide also says things twice, pads its tables to unreadable widths, and explains what the code already does by itself.

## Decisions

**Screens stay our own code.** The obvious replacement is a nested Base UI `Dialog` or `Drawer` per screen, and it was compared in the 1.10 source:

- any nested dialog turns off the sheet's `VirtualKeyboardProvider` (it stops at `nestedOpenDialogCount > 0`), so fields on a screen would end up under the iPhone's keyboard;
- a nested drawer has its own, but switches off swiping the sheet down from a screen, which visitors can do now.

So `MobileSheet` keeps one dialog and slides pages inside it, with less code: each screen renders into the page that opened it.

**One devices list.** Rows that open a window with the details, on every size, as in macOS settings. Everything the table showed is still there, "Signed in" one click further. It fixes finding 1 by removing the second design instead of squeezing it.

**The window spaces its own content.** One gap, `gap-6`, set by `WindowContent`; forms are `contents`, so their parts are spaced by it too. The settings window does the same between its sections.

**Reduced motion is one rule** in `globals.css`, not a class on each component.

**What the guide repeats becomes a prop or a default**: `ListGroup error`, `Button pending`, `WindowText`, avatar sizes, the first field focused by `ResponsiveDialog`, links in a `<p>` underlined.

## Shared parts afterwards

| Part               | Does                                                             |
| ------------------ | ---------------------------------------------------------------- |
| `ResponsiveDialog` | The only window: sheet, screen or dialog by where it is          |
| `mobile-sheet`     | Its mobile half, used by nothing else                            |
| `window`           | What's inside a window: bar, content, `WindowText`, `DoneButton` |
| `list-group`       | Groups and rows                                                  |
| `ConfirmDialog`    | Alerts, always from a trigger                                    |
| `SettingsScreen`   | A place in settings: row and screen, or a section                |
| `ui/*`             | Base parts with the app's look, only what's used                 |

Merged: `sign-out-confirm-dialog` + `sign-out-row` + `sign-out-other-sessions-row`; `delete-account-dialog` into `delete-account-settings`; `settings-menu-item` into `account-menu-items`; `menu-styles` into `dropdown-menu`; `appearance-settings` + `site-settings` share one screen per place.

## Build order

1. Delete what's unused, trim `ui/`, one reduced-motion rule, colors.
2. Shared parts: button, window, list group, alert look, toast, avatar.
3. `MobileSheet`, and `ResponsiveDialog` as the only window.
4. Settings: places, devices, email, sign-out, saving on leave. Code forms.
5. AGENTS.md and the guide.

## Challenge

- _A `Form` component for the code forms?_ No. They share a field, a submit button and a resend button; their steps differ, and a form that covers all three would be harder to read than three.
- _A hook for "save, or say it failed"?_ No. Four short uses, each with its own way back.
- _Separate `useConnectGoogle`, `useGlyphPicker`?_ Fine as they are, local to one feature.
- _Rename things for symmetry?_ No gain.
- _A `size` on list rows for the account's row?_ No: a local `AccountRow` in settings, its only place.
- _A sheet test suite?_ There's no browser test setup here, and adding one wasn't asked for.
- _Keep `accent`?_ Yes, the one surface for a white button under the mouse. The other overlapping colors go.
- _Could `useIsMobile` branches go too?_ `AccountSections` and `SettingsDialog` differ in structure, not in size, so they stay.

## Comments

Built on `redesign-cleanup`: `a5ad04f`, `27e495c`, `8f35a77`, `045c010`, `c1d258b`.
