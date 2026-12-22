# Mobile style guide

Below Tailwind's `md`, dialogs and settings look and behave like the newest iPhone's Settings app: its sizes, layouts, controls and logic, in the site's own colors and font. Surfaces are solid: iOS 26's Liquid Glass and transparency are left out on purpose. Larger screens keep their own design.

For a case this guide doesn't cover, ask "how does Settings or Contacts on the iPhone do this?", check [Apple's guidelines](#sources), and add the answer here.

Each rule is marked with where it comes from: **[Apple]** its published guidelines, **[measured]** other developers' measurements of iOS 26, **[ours]** our choice, from how Apple's own apps look or where the web differs.

## Which pattern

| The person is about to… | Use | Component |
| --- | --- | --- |
| Open a group of settings | A row with a chevron, sliding in a screen | `MobileSheet` with a `SettingsButtonRow chevron` as its `trigger` |
| Turn something on or off | A switch in its row, applied at once | `SettingsRow` with `<Switch size="lg">` |
| Pick one of a few | Rows with a check mark, applied at once | `SettingsButtonRow checked` |
| Type a short value | The field in its row, saved on leaving it | `SettingsInputRow` |
| Pick or edit something, then save it | A screen with Done (a check mark) at the top right | `SheetDoneButton`, or `ResponsiveDialogSave` in a dialog shared with desktop |
| Go through steps, such as an emailed code | A screen with one large button under the content | `ResponsiveDialog` with `ResponsiveDialogFooter` |
| Answer one question, such as "Sign out?" | An alert | `ConfirmDialog` |
| Choose between one or two actions | A row for each, on the screen itself | `SettingsButtonRow` |
| Choose between three or more actions on one thing | A menu, with rows at least 44px tall | None yet: add a mobile variant to `ui/dropdown-menu.tsx` |

## The sheet and its screens

- One sheet at a time, 95% tall. Anything opened inside it is a screen that slides in over the last. `MobileSheet` does both by itself. [ours]
- Top left: X on the first screen, a back arrow on the rest. Top right: only Done. [Apple]
- Titles are nouns, the same words as the row that opened the screen: "Delete account". Questions belong to alerts. [ours]
- A main settings screen is a place in `settings-place.ts`, so refresh, links and Back work. Steps inside it, such as changing the email address, aren't.
- Done is disabled until there's something to save. It saves, then goes back. [ours]

## Groups and rows

- Related rows share a group (`SettingsGroup`). Groups sit 28px apart: `flex flex-col gap-7`. [ours]
- Explanations go in the group's `footer`, one or two short sentences. A `header` only where the title doesn't already say it. [ours]
- A chevron means "opens a screen here", and nothing else. A row that acts, or leaves the site, has none. [Apple]
- Colored icon tiles mark rows that open screens, and sign-in methods. Rows that act are text only. [ours]
- The value on the right is the current state, muted. Something that can't change shows it as text ("Always on") in place of a disabled switch. [ours]
- What signs out or deletes is red and in its own group, last on the screen. [ours]

## Text fields

- Every field has a placeholder: what goes in, or "Required" / "Optional" next to a label. A screen's only field has no label, as the title and placeholder say it. [Apple for the hint, ours for the rest]
- A clear button shows while typing. `SettingsInputRow` has it. [Apple]
- The keyboard comes up only when the person taps a field, so `autoFocus` is for larger screens: `autoFocus={!isMobile}`. [ours]
- Set `type`, `autoComplete`, and `autoCapitalize="none"` for handles, so iOS shows the right keyboard and suggestions.
- Errors replace the footer under the field, in red, and what was typed stays to be corrected. [ours]

## Alerts

- For something uncommon that can't be undone: signing out, removing, deleting. What's easily undone just happens. [Apple]
- The title is the whole question. A `description` only for what it doesn't say, such as what's lost. [Apple]
- Two buttons: Cancel on the left, and on the right the title's verb ("Sign out", "Remove"). [Apple]
- `destructive` (red) for what deletes something. [ours]
- Deleting the account and disconnecting Google need an emailed code, so they're screens. See [ADR 0007](adr/0007-a-code-gates-sensitive-settings-actions.md).

## Feedback

- A saved change shows itself: the row has the new value. Success toasts are for larger screens, so call `useSuccessToast`. [ours]
- When the screen can't show the result, as after deleting the account, call `toast.add`. [ours]
- An error that belongs to a field goes under it. Others, such as a dropped connection, are toasts, where Apple would use an alert: the one place we differ on purpose. [ours]
- While something runs, a spinner takes the place of the check mark or sits in the button. [Apple]

## Sizes

In CSS pixels, equal to Apple's points. The shared components have them built in; this is for making new ones.

| What | Size | Source |
| --- | --- | --- |
| Anything to tap | At least 44 × 44. A smaller-looking one extends its area with `after:absolute` | Apple |
| Side margins, and a row's | `--inset`: 16, or 20 on phones 410 and wider | measured |
| Row | At least 52 tall; line inset on both sides, starting at the label | measured |
| Group corners | 26 | measured |
| Sheet's top corners | 38 | ours |
| Row and title text | 17 (`1.0625rem`); titles and group headers semibold | Apple, measured |
| Second line, description | 15 (`0.9375rem`) | Apple |
| Footer, error | 13 (`0.8125rem`) | measured |
| Icon tile | 30, corners 8, icon 20, white on color | ours |
| Switch | 63 × 28 (`size="lg"`) | measured |
| X, back and Done | 44 circles | ours, at the smallest size Apple allows |
| Large button | 52 tall, full width, capsule | ours |
| Alert | 300 wide, corners 34, everything from the left, buttons 48 tall | other developers' design kits, not measured |

Corners in the sheet are plain round (`[corner-shape:round]`), not the site's squircles.

## Checking a new screen

Done when each holds at 375 and 430 wide, in both themes, in English and Polish:

1. Its pattern is the one in the first table.
2. Everything to tap is at least 44 × 44.
3. The sheet's back arrow, the browser's Back and Escape each go where the person expects.
4. Text fits, or ends in "…". Polish is longer.
5. The desktop version still works as before.

## Sources

- Apple's Human Interface Guidelines: [sheets](https://developer.apple.com/design/human-interface-guidelines/sheets), [alerts](https://developer.apple.com/design/human-interface-guidelines/alerts), [menus](https://developer.apple.com/design/human-interface-guidelines/menus), [pull-down buttons](https://developer.apple.com/design/human-interface-guidelines/pull-down-buttons), [lists](https://developer.apple.com/design/human-interface-guidelines/lists-and-tables), [text fields](https://developer.apple.com/design/human-interface-guidelines/text-fields), [toggles](https://developer.apple.com/design/human-interface-guidelines/toggles), [buttons](https://developer.apple.com/design/human-interface-guidelines/buttons), [typography](https://developer.apple.com/design/human-interface-guidelines/typography)
- iOS 26.5's lists and switches, measured: [react-native-platform-components#193](https://github.com/JarX-Concepts/react-native-platform-components/pull/193)
- iOS 26's alert, from third-party kits: [Appetite UI](https://www.appetiteui.com/docs/ios), [facebook/astryx#8104](https://github.com/facebook/astryx/pull/8104)
