# Style guide

The app looks and behaves like Apple's own apps, in the site's own colors and font. It's one design in two sizes: the iPhone's below Tailwind's `md`, and a more compact one from `md` up, as on the Mac. Surfaces are solid, without iOS 26's Liquid Glass. Only the page behind a window is blurred.

For a case this guide doesn't cover, find out how Settings or Contacts on the iPhone does it, check [Apple's guidelines](#sources), and add the answer here.

## Building a screen

1. Pick the pattern from [the table](#which-pattern).
2. Build it once for both sizes, from the shared components as they come. Their defaults are the app's look and spacing, so a `className` at a call site is only for layout: width, position, alignment.
3. When a part is missing, add it to the shared component and to this guide.
4. Go through [the checklist](#checklist).

A window with a group, a form and its button. The form is a component of its own, so its state starts over with each opening:

```tsx
<ResponsiveDialog
  title={t("title")}
  trigger={<ListButtonRow label={t("title")} chevron />}
>
  <CityForm />
</ResponsiveDialog>;

function CityForm() {
  const t = useTranslations("City");
  const [error, formAction, isPending] = useActionState(saveCity, undefined);

  return (
    <form action={formAction} className="contents">
      <ListGroup footer={t("description")} error={error}>
        <ListInputRow name="city" placeholder={t("city")} required />
      </ListGroup>
      <SubmitButton disabled={isPending}>{t("save")}</SubmitButton>
    </form>
  );
}
```

A new place in settings:

1. Add it to `settingsPlaces` in `settings-place.ts`, in kebab-case as in the URL, and its icon to `settings-tiles.ts`, in camelCase as its title's message.
2. Write its screen with `SettingsScreen`: on mobile it's a row that opens a screen, on larger screens a tab or a section of one.
3. Render it on both sizes. One of the account's goes in `SignedInSettings`, in both of its layouts: on larger screens it's a tab. One of the site's goes in `SiteSettings`, for mobile, and in `siteTabs` in `settings-window.tsx`. A place that shares another's tab, as the language does, goes in `tabOf` there too.

Its title goes in the `SettingsDialog` messages, the rest in a namespace of its own.

## Which pattern

| To                                              | Use                                                                  |
| ----------------------------------------------- | -------------------------------------------------------------------- |
| Do something from a page                        | `Button`                                                             |
| Show or edit things that belong together        | `ListGroup`, with rows in it                                         |
| Do a short task without leaving the page        | `ResponsiveDialog`                                                   |
| Answer one question, such as "Sign out?"        | `ConfirmDialog`                                                      |
| Offer a few actions from a button in the navbar | `DropdownMenu`                                                       |
| Offer actions on one thing in a list            | A row that opens it, with a `ListButtonRow` for each action          |
| Show a fact                                     | `ListRow` with `value`                                               |
| Turn something on or off, at once               | `ListSwitchRow`                                                      |
| Pick one of a few, at once                      | `ListButtonRow checked` for each, or `RadioGroup` for pictures       |
| Type a value                                    | `ListInputRow`                                                       |
| Pick or edit, then save                         | `ResponsiveDialog` with a `DoneButton`                               |
| Submit a form, or go through steps              | `SubmitButton` under the groups, and `CodeField` for an emailed code |
| Add a place to settings                         | `SettingsScreen`                                                     |
| Move between the parts of a large window        | `Tabs`, its sidebar                                                  |

## The scale

The values are in `globals.css`, which switches them at `md`. Sizes are mobile / larger screens, in pixels.

| For                                                                       | Use                                                                                                     |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| A page                                                                    | `bg-background`                                                                                         |
| Under groups: windows, or a card on a page                                | `bg-grouped`                                                                                            |
| On top: groups, menus, alerts                                             | `bg-popover`                                                                                            |
| A fill on any surface                                                     | `bg-foreground/8`                                                                                       |
| Text                                                                      | `text-foreground`, or `text-muted-foreground` for what's secondary, placeholders too                    |
| Deleting, and errors                                                      | `text-destructive`                                                                                      |
| Rows, window titles, large buttons                                        | `text-base` (17 / 16)                                                                                   |
| Second lines, descriptions, buttons                                       | `text-sm` (15 / 14)                                                                                     |
| A group's footer and its errors                                           | `text-xs` (13)                                                                                          |
| A section's title, a page's title                                         | `text-lg`, `text-3xl` (`text-2xl` in a card)                                                            |
| Titles, buttons                                                           | `font-semibold`, `font-medium`                                                                          |
| A row's height                                                            | `--row` (52 / 44)                                                                                       |
| Buttons and menu rows, a window's main button                             | `--control` (44 / 36), `--control-lg` (52 / 44)                                                         |
| From a window's sides to its groups, and from a group's sides to its text | `--inset` (16, or 20 on large phones / 16)                                                              |
| A page's sides                                                            | `px-page`                                                                                               |
| Corners of windows, alerts and cards                                      | `--radius-window` (38 / 30)                                                                             |
| Corners of groups                                                         | `--radius-group` (26 / 18)                                                                              |
| Corners of menus, their rows and code boxes, small things                 | `rounded-2xl`, `rounded-lg`, `rounded-md`                                                               |
| Buttons, switches, avatars                                                | `rounded-full`                                                                                          |
| A box in a rounded box                                                    | The outer radius minus the gap, so the corners run in parallel                                          |
| Edges                                                                     | A different surface. Lines go only between rows. What floats has `shadow-2xl ring-1 ring-foreground/10` |

Color is for icon tiles, avatars and deleting. The main action is dark on light, or light on dark.

States are the same everywhere:

| State                             | Look                                                                                                                                                              |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Mouse on it                       | A row `bg-foreground/4`, a filled button a step stronger                                                                                                          |
| Pressed                           | A row `bg-foreground/8`, a button `opacity-70`                                                                                                                    |
| Highlighted or selected in a list | `bg-foreground/8`, or a check mark                                                                                                                                |
| Focus                             | `focus-visible:ring-2 focus-visible:ring-ring`, with `ring-inset` on a row. A code's box has it whenever it's focused, and so has a text field's row from `md` up |
| Checked                           | `bg-primary text-primary-foreground`                                                                                                                              |
| Invalid                           | The message in red under it. A box of its own has `ring-2 ring-destructive`                                                                                       |
| Disabled                          | `opacity-50`. A row only loses its hover and pressed look, as the current language's is one                                                                       |

Motion is a CSS transition with `ease-apple`: 200ms for what appears in place, 400ms or a little more for what slides. Only `translate`, `scale`, `opacity`, `filter` and colors move. Reduced motion is one rule in `globals.css`, so components do nothing for it.

## Buttons

- One `default` button on a screen, for its main action. The rest are `secondary`, or `ghost` where even that is too much. On a window's grey, `raised`.
- `destructive` only for the button that finally deletes.
- In a window the buttons are `lg` and full width, the main one first, in a `flex flex-col gap-2`.
- Labels are verbs: "Send code". A button with only an icon has an `aria-label`.
- `pending` while what it started runs.
- An icon goes before the text. The button itself puts it 8px from the text, with 2px less padding on its side.
- A link that looks like a button takes `buttonVariants`.

## Pages

- A `main` with `px-page` and one `h1`, `font-semibold text-3xl tracking-tight`.
- A form on a page is in a `bg-grouped` card that looks like a window without its X. Its `h1` is `text-2xl`. The sign-in page is the example.
- The navbar has the site's name at the left, and plain buttons and the avatar at the right. On mobile only the avatar stays, and opens settings.
- The sign-in page has only what signing in needs: the site's name and the language, on mobile too, with no avatar or settings. It's in the `(auth)` layout, every other page in `(site)`.
- A page that fails becomes an `ErrorPage`: `(site)/error.tsx` under the header, and `global-error.tsx` when a layout or the sign-in page fails. Features don't get error boundaries of their own.

## Windows

- The X or back arrow is the way to cancel, so there's no Cancel button.
- On mobile there's one sheet at a time. A window opened inside it becomes a screen that slides in.
- The title is the same words as the row that opened it. Questions belong to alerts.
- Content is groups, full-width buttons and `WindowText`. The window spaces them, so a wrapper around several, such as a `form`, is `className="contents"`.
- The keyboard comes up only once a field is tapped. With a mouse, a window starts in its first field by itself. Don't set `autoFocus`.
- Each opening starts over: keep a window's state in a component inside it.
- `DoneButton` is disabled until there's something to save. It saves, then closes.
- A place in settings is in the URL, so links and Back work. Steps inside it, such as changing the email address, aren't.
- On larger screens the account is at the top of the settings' sidebar, by its avatar and name. Signed out, a row there opens sign-in, and settings open at the first of the site's tabs.
- Settings opened from elsewhere, such as Privacy from the cookie banner, are a place of their own, `consent`: on mobile a sheet with an X. The sign-in page has no settings, so there it's a window on larger screens too.

## Groups and rows

- Explanations go in the `footer`, one or two short sentences. A `header` only where the title doesn't already say it.
- A chevron means "opens a screen or window here". A row that acts, or leaves the site, has none.
- Icon tiles mark rows that open places in settings, and sign-in methods. Rows that act are only text.
- The value on the right is the current state. What can't change says so ("Always on"), in place of a disabled switch.
- What signs out or deletes is `destructive`, in a group of its own, last on the screen.

## Text fields

- A placeholder says what goes in, or "Required" or "Optional" next to a label. A screen's only field has no label.
- An error takes the footer's place, through `error`, and what was typed stays.
- In settings, a field saves when it's left or on Enter, and Escape puts the saved value back: `useSavedValue`.
- Set `type` and `autoComplete`, and `autoCapitalize="none"` for handles.

## Menus and alerts

- Each menu item has an icon, or none does.
- An item with a keyboard shortcut shows it at the right in one `Kbd`, written as on its platform: `⇧ ⌘ ,` on a Mac, `Ctrl+Shift+,` elsewhere. It also has it in `aria-keyshortcuts`. Both come from the same constant `useHotkey` gets, such as `settingsHotkey`.
- An alert is for something uncommon that can't be undone. What's easily undone just happens.
- Its title is the whole question. A `description` only for what that doesn't say, such as what's lost.
- Its button repeats the title's verb: "Sign out". `destructive` if it deletes something.
- The cookie banner has an alert's look, but leaves the page usable: what it covers can be scrolled clear of it. Accept and Reject look the same.
- What needs an emailed code is a window: [ADR 0007](adr/0007-a-code-gates-sensitive-settings-actions.md).

## Feedback

- On mobile the screen itself shows that a change was saved. Larger screens add a toast: `useSuccessToast`.
- For what the screen can't show, and for errors that don't belong to a field, `toast.add`.

## Checklist

At 375, 430, 800 and 1100 wide, in both themes, in English and Polish:

1. No color, text size, height or radius is written out at a call site.
2. On mobile, everything to tap is at least 44 × 44. What looks smaller extends its area with `after:absolute`.
3. The back arrow, the browser's Back and Escape go one step back, and the focus returns to what opened the screen.
4. Text fits, or ends in "…". Nothing scrolls sideways.

## Sources

- Apple's Human Interface Guidelines: [sheets](https://developer.apple.com/design/human-interface-guidelines/sheets), [alerts](https://developer.apple.com/design/human-interface-guidelines/alerts), [menus](https://developer.apple.com/design/human-interface-guidelines/menus), [lists](https://developer.apple.com/design/human-interface-guidelines/lists-and-tables), [text fields](https://developer.apple.com/design/human-interface-guidelines/text-fields), [toggles](https://developer.apple.com/design/human-interface-guidelines/toggles), [buttons](https://developer.apple.com/design/human-interface-guidelines/buttons), [typography](https://developer.apple.com/design/human-interface-guidelines/typography)
- `--row`, `--inset`, `--radius-group` and the switch on mobile were [measured on iOS 26.5](https://github.com/JarX-Concepts/react-native-platform-components/pull/193). The text sizes are Apple's Body, Subheadline and Footnote
- The alert is from kits by other developers: [Appetite UI](https://www.appetiteui.com/docs/ios), [facebook/astryx#8104](https://github.com/facebook/astryx/pull/8104)
- `--radius-window` and the sizes from `md` up are ours, as is showing errors in toasts, where Apple would use an alert
