# Style guide

The whole app looks and behaves like Apple's own apps, in the site's own colors and font. One design in two sizes: the iPhone's below Tailwind's `md`, and from `md` up the same parts, more compact, as on the Mac and iPad. Surfaces are solid: iOS 26's Liquid Glass and transparency are left out on purpose.

For a case this guide doesn't cover, ask "how does Settings or Contacts on the iPhone do this?", check [Apple's guidelines](#sources), and add the answer here.

Each rule is marked with where it comes from: **[Apple]** its published guidelines, **[measured]** other developers' measurements of iOS 26, **[ours]** our choice, from how Apple's own apps look or where the web differs.

## Building a new screen

1. Pick the pattern from [Which pattern](#which-pattern).
2. Build it from the shared components as they come. Their defaults are the app's look, so a call site's `className` is for layout: width, position, gaps.
3. Take colors, sizes, corners and text from [the scale](#the-scale).
4. When a part is missing, add it to the shared component, as a variant or a component of its own, and to this guide.
5. Go through [Checking a new screen](#checking-a-new-screen).

Write each screen once for both sizes: the parts resize themselves. Only the outer pieces know the screen: `ResponsiveDialog` (sheet, or window), `SettingsScreen`, `SettingsDialog`, `AccountSections` and `useSuccessToast`. One thing differs inside: the devices are a table on a wide screen. Ask the user before adding a second. [ours]

## The scale

`src/app/globals.css` has the values, and switches them at `md`.

| For                  | Use                                                                                                                                                                                                                                       |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Surfaces             | `bg-background` for pages. `bg-grouped` (grey) under groups: windows, and any page or card made of groups. `bg-popover` for what's on top: groups, menus, alerts                                                                          |
| Fills on any surface | `bg-foreground/8`, a tint of the text: buttons `/8`, a hovered row `/4`, a pressed or highlighted one `/8`, the selected one in a sidebar `/10`                                                                                           |
| Edges                | Different surfaces, not borders. Lines (`border-b`, `Separator`) go between rows only. What floats has a shadow and `ring-1 ring-foreground/10`                                                                                           |
| Text                 | `text-base` for rows, titles and large buttons, `text-sm` for second lines, descriptions and buttons, `text-xs` for footers and errors, `text-lg` for a section's title, `text-3xl` for a page's. They're already a step larger on mobile |
| Weight               | `font-semibold` for titles and headers, `font-medium` for buttons                                                                                                                                                                         |
| Heights              | `--row`, `--control` (buttons, fields, menu rows), `--control-lg` (a window's main button)                                                                                                                                                |
| Margins              | `px-page` for pages. `--inset` in windows: from their sides to the groups, and from a group's sides to its text. Text straight on the grey gets it too, so it lines up                                                                    |
| Corners              | `--radius-window`, `--radius-group`, `rounded-2xl` for menus, `rounded-lg` for fields and menu rows, `rounded-full` for buttons. Something inside a rounded box: the box's radius minus the gap, so the corners run in parallel           |
| Motion               | `ease-apple`, 200ms for what appears in place, 400ms and up for what slides. Pressing dims                                                                                                                                                |
| Focus                | `focus-visible:ring-2 focus-visible:ring-ring`                                                                                                                                                                                            |

Colored icon tiles and the avatars are the only colors besides red for deleting. The main action is dark on light, or light on dark. [ours]

## Which pattern

| The person is about to…                               | Use                                                      | Component                                                                                             |
| ----------------------------------------------------- | -------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| Do something from a page                              | A button                                                 | `Button`                                                                                              |
| Fill in or read a list of things that belong together | A group of rows                                          | `ListGroup` and its rows                                                                              |
| Do a short task without leaving the page              | A window, a tall sheet on mobile                         | `ResponsiveDialog`                                                                                    |
| Answer one question, such as "Sign out?"              | An alert                                                 | `ConfirmDialog`                                                                                       |
| Choose what to do with one thing, on a larger screen  | A menu                                                   | `DropdownMenu`                                                                                        |
| The same on mobile                                    | A row for each action, on the sheet itself               | `ListButtonRow`                                                                                       |
| Move between a few views of one thing                 | A segmented control                                      | `TabsList`                                                                                            |
| Move between the parts of a large window              | A sidebar, or a list of screens on mobile                | `TabsList variant="sidebar"`, with `IconTile`                                                         |
| Open a group of settings                              | A row with a chevron, sliding in a screen                | `SettingsScreen`, or `ResponsiveDialog` for a step inside one, with a `ListButtonRow chevron` trigger |
| Turn something on or off                              | A switch in its row, applied at once                     | `ListSwitchRow`                                                                                       |
| Pick one of a few                                     | Rows with a check mark, applied at once                  | `ListButtonRow checked`                                                                               |
| Type a value                                          | The field in its row. In settings it saves on leaving it | `ListInputRow`                                                                                        |
| Search, or type in a field with no form around it     | A grey field on its own                                  | `Input`                                                                                               |
| Pick or edit something, then save it                  | A window with Done (a check mark) at the top right       | `DoneButton`                                                                                          |
| Go through steps, such as an emailed code             | A window with one large button under the content         | `Button size="lg"`, and `CodeField` for the code                                                      |

## Buttons

- One `default` button on a screen, for its main action. The rest are `secondary`, or `ghost` where even that is too much. [Apple]
- On a window's grey a button is `raised`: white, like the groups beside it. [ours]
- `destructive` for the button that deletes, once the person is about to. [Apple]
- In a window and on the sign-in page the main button is `size="lg"` and full width, with the others under it, `flex flex-col gap-2`. [ours]
- Labels are verbs, in sentence case: "Send code". A button with only an icon has an `aria-label`. [Apple]
- A link that looks like a button takes `buttonVariants`.

## Navbar and pages

- The navbar has the site's name at the left, a link home, and plain (`ghost`) buttons and the avatar at the right. On mobile only the avatar stays, opening settings. [ours]
- A page is a `main` with `px-page` and one `h1`, `font-semibold text-3xl tracking-tight`. [ours]
- A form on a page looks like a window without the X: a `bg-grouped` card with `--radius-window` corners. The sign-in page is the example. [ours]

## Windows and sheets

- `ResponsiveDialog` for every window but alerts. Top left: X, or a back arrow on a screen inside a sheet. Top right: only Done. The title is in the middle. [Apple]
- What's inside is groups and full-width buttons, `flex flex-col` with `gap-5` in a form and `gap-7` between groups. The X is the way to cancel, so there's no Cancel button. [ours]
- On mobile there's one sheet at a time, 95% tall. Anything opened inside it is a screen that slides in over the last. `MobileSheet`, which `ResponsiveDialog` uses, does both by itself. [ours]
- Titles are nouns, the same words as the row that opened it: "Delete account". Questions belong to alerts. [ours]
- Done is disabled until there's something to save. It saves, then closes. [ours]
- A large window with a sidebar, such as settings, lays itself out from `DialogContent` and `WindowBar`. [ours]
- A main settings screen is a place in `settings-place.ts`, so refresh, links and Back work. Steps inside it, such as changing the email address, aren't.
- Settings opened from outside the settings list, such as Privacy from the consent banner, are a sheet of their own: X closes it, and there's no list to go back to. It's a separate place, like `consent`. [ours]

## Groups and rows

- Related rows share a group (`ListGroup`), on grey. [Apple]
- Explanations go in the group's `footer`, one or two short sentences. A `header` only where the title doesn't already say it. [ours]
- A chevron means "opens a screen or window here", and nothing else. A row that acts, or leaves the site, has none. [Apple]
- Colored icon tiles mark rows that open screens, and sign-in methods. Rows that act are text only. [ours]
- The value on the right is the current state, muted. Something that can't change shows it as text ("Always on") in place of a disabled switch. [ours]
- What signs out or deletes is red and in its own group, last on the screen. [ours]

## Text fields

- A field in a form or in settings is a `ListInputRow`, which lights up on desktop on hover and while typing, as it has no border. [ours]
- Every field has a placeholder: what goes in, or "Required" / "Optional" next to a label. A screen's only field has no label, as the title and placeholder say it. [Apple for the hint, ours for the rest]
- A clear button shows while typing. `ListInputRow` has it. [Apple]
- The keyboard comes up only when the person taps a field, so `autoFocus` is for larger screens: `autoFocus={!isMobile}`. [ours]
- Set `type`, `autoComplete`, and `autoCapitalize="none"` for handles, so iOS shows the right keyboard and suggestions.
- Errors replace the footer under the field, in red, and what was typed stays to be corrected. [ours]

## Menus

- Dropdown menus and selects share their look, in `ui/menu-styles.ts`. Any new floating list takes it from there. [ours]
- Each item has an icon, or none does. The one that deletes is red, last, after a separator. [Apple]

## Alerts

- For something uncommon that can't be undone: signing out, removing, deleting. What's easily undone just happens. [Apple]
- The title is the whole question. A `description` only for what it doesn't say, such as what's lost. [Apple]
- Two buttons: Cancel on the left, and on the right the title's verb ("Sign out", "Remove"). [Apple]
- `destructive` (red) for what deletes something. [ours]
- The consent banner has an alert's look on every screen size, but leaves the page usable. Reject and Accept look the same, so neither is the easier choice. [ours]
- Deleting the account and disconnecting Google need an emailed code, so they're windows. See [ADR 0007](adr/0007-a-code-gates-sensitive-settings-actions.md).

## Feedback

- A saved change shows itself: the row has the new value. Success toasts are for larger screens, so call `useSuccessToast`. [ours]
- When the screen can't show the result, as after deleting the account, call `toast.add`. [ours]
- An error that belongs to a field goes under it. Others, such as a dropped connection, are toasts, where Apple would use an alert: the one place we differ on purpose. [ours]
- While something runs, a spinner takes the place of the check mark or sits in the button. [Apple]

## Where the sizes come from

In CSS pixels, equal to Apple's points. Desktop sizes are ours.

| What                      | Mobile                                                                         | Desktop    | Source                                      |
| ------------------------- | ------------------------------------------------------------------------------ | ---------- | ------------------------------------------- |
| Anything to tap           | At least 44 × 44. A smaller-looking one extends its area with `after:absolute` | 36 tall    | Apple                                       |
| `--inset`                 | 16, or 20 on phones 410 and wider                                              | 16         | measured                                    |
| `--row`                   | 52                                                                             | 44         | measured                                    |
| `--radius-group`          | 26                                                                             | 18         | measured                                    |
| `--radius-window`         | 38                                                                             | 30         | ours                                        |
| `text-base`, `-sm`, `-xs` | 17, 15, 13                                                                     | 16, 14, 13 | Apple's Body, Subheadline and Footnote      |
| Switch                    | 63 × 28                                                                        | 48 × 24    | measured                                    |
| Alert                     | 300 wide, everything from the left                                             | Same       | other developers' design kits, not measured |

## Checking a new screen

Done when each holds at 375, 430 and 1100 wide, in both themes, in English and Polish:

1. Its pattern is the one in the table.
2. No color, text size, height or radius is written out at a call site.
3. On mobile, everything to tap is at least 44 × 44.
4. The back arrow, the browser's Back and Escape each go where the person expects.
5. Text fits, or ends in "…". Polish is longer.
6. It's one component for both sizes.

## Sources

- Apple's Human Interface Guidelines: [sheets](https://developer.apple.com/design/human-interface-guidelines/sheets), [alerts](https://developer.apple.com/design/human-interface-guidelines/alerts), [menus](https://developer.apple.com/design/human-interface-guidelines/menus), [pull-down buttons](https://developer.apple.com/design/human-interface-guidelines/pull-down-buttons), [lists](https://developer.apple.com/design/human-interface-guidelines/lists-and-tables), [text fields](https://developer.apple.com/design/human-interface-guidelines/text-fields), [toggles](https://developer.apple.com/design/human-interface-guidelines/toggles), [buttons](https://developer.apple.com/design/human-interface-guidelines/buttons), [typography](https://developer.apple.com/design/human-interface-guidelines/typography)
- iOS 26.5's lists and switches, measured: [react-native-platform-components#193](https://github.com/JarX-Concepts/react-native-platform-components/pull/193)
- iOS 26's alert, from third-party kits: [Appetite UI](https://www.appetiteui.com/docs/ios), [facebook/astryx#8104](https://github.com/facebook/astryx/pull/8104)
