# Sizing controls for touch vs mouse

Researched 2026-12-15 against Tailwind CSS 4.3.5, shadcn 4.24.1 (style `base-nova`), `@base-ui/react` 1.9.0, the shadcn-ui/ui and mui/base-ui repos on `main`, React Spectrum, Primer, Material Components Web, Radix Themes, WCAG 2.2, Media Queries Level 4, MDN, web.dev, Chrome's guidance and Apple's HIG. This is research, not a decision record.

How to read it:

- **Tested** means Tailwind 4.3.5 from this repo's `node_modules` compiled the CSS, and the output was read. Option C was also tried in a browser with touch emulated (section 7). Nothing was tested on a real device.
- **Docs** claims link to official documentation or specs. **Source** claims link to code.
- **Inferred** and **not confirmed** are marked as such.

None of `native-select`, `toggle`, `checkbox` and `combobox` is in `src/components/ui` now: `native-select.tsx` was removed after this was written, and the other three were never added. Where the text below names them as our files, read them as shadcn's.

## Summary

- **The problem:** our components switch on **width** (`text-base md:text-sm`) but not on **input type**. A tablet is wide and touch, a laptop is wide and mouse, so width can't tell them apart. The CSS feature that can is `pointer: coarse` / `any-pointer: coarse` ([Media Queries 4](https://www.w3.org/TR/mediaqueries-4/#mf-interaction)).
- **Tailwind has it built in** since v4.1: `pointer-coarse:`, `pointer-fine:`, `any-pointer-coarse:` and so on ([v4.1.0 release](https://github.com/tailwindlabs/tailwindcss/releases/tag/v4.1.0)). We're on 4.3.5.
- **shadcn has no central touch mode.** Its components use fixed heights (`h-8` = 32px in `base-nova`) and the width-based `md:text-sm` for the iOS zoom. `pointer-coarse:` shows up only in a few places, such as the `new-york-v4` combobox and shadcn's own site (source, section 1).
- **Design systems that solve this switch a whole scale centrally** rather than component by component. Spectrum 2 sets one variable, `--s2-scale: 1.25`, when the pointer isn't a fine, hovering one. All component sizes multiply by it (source). Primer switches its target-size tokens under `@media (pointer: coarse)` (source).
- **WCAG:** 24×24 CSS px is the AA minimum (2.5.8) and 44×44 is AAA (2.5.5). What counts is the area that accepts the pointer, not the drawn box ([2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)). Our 32px controls already pass AA. Touch guidance from Apple (44pt), Material (48px) and Chrome (44px) asks for more.
- **In practice, almost every shadcn project does nothing about touch.** Inputs ship `text-base md:text-sm`, and buttons keep one height at every width. Of the few that react to touch, most copy **coss ui**: the drawn size steps down by width, and under `pointer-coarse:` an invisible `::after` grows the hit area to 44px (section "What shadcn projects do in practice").
- **Nobody I found scales whole controls by input type** the way the recommendation below does. It has a design-system precedent (Spectrum 2) but no shadcn one. One project, Agenta, forbids touch enlargement outright.
- **Picking controls by `data-slot` doesn't work.** A `Button` used as a Base UI trigger (`<DialogTrigger render={<Button />}>`) gets the trigger's `data-slot`, so a slot list misses it. This happened in this repo (section 7).
- **Recommendation:** two utilities in `globals.css`, `tap-scale` and `tap-text`, added once to each control component's base classes. Under `@media (pointer: coarse)`, `tap-scale` scales Tailwind's `--spacing` on the control. Under `any-pointer: coarse`, `tap-text` sets `--text-sm` to 16px on fields. Classes from a trigger and its `Button` are combined, not replaced, so triggers keep them. It's the same idea as Spectrum 2's multiplier (section 6). If that looks too bulky, use coss ui's invisible 44px hit area instead, which is what shadcn projects actually ship.

## 1. What shadcn and Base UI do

### Current registry (`base-nova`, which this project uses)

| Component            | Sizing                                                                                  | Source                                                                                                                                                   |
| -------------------- | --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Button, default size | `h-8` (32px); `icon` is `size-8`                                                        | [`style-nova.css`, lines 185-203](https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/styles/style-nova.css)                                      |
| Input                | `h-8 … text-base md:text-sm`                                                            | Same file, line 694                                                                                                                                      |
| Select / menu items  | `py-1 … text-sm`, height set by padding                                                 | Same file, line 1048                                                                                                                                     |
| Checkbox             | `size-4` (16px) drawn, with `after:absolute after:-inset-x-3 after:-inset-y-2` hit area | [`bases/base/ui/checkbox.tsx`, line 13](https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/bases/base/ui/checkbox.tsx) and line 292 of the style |
| Slider thumb         | `size-3` with `after:absolute after:-inset-2`                                           | `style-nova.css`, line 1257                                                                                                                              |

The local copies match: `src/components/ui/input.tsx`, `button.tsx` and `native-select.tsx` use `h-8`. Only the input has `md:text-sm`. The native select is `text-sm` at every width.

- **None of the eight `style-*.css` files contains `pointer-coarse`** (source: searched each file in `apps/v4/registry/styles/`).
- **`pointer-coarse:` in the shadcn repo:** the `new-york-v4` combobox enlarges its check icon and group labels (`pointer-coarse:size-5`, `pointer-coarse:px-3 pointer-coarse:py-2 pointer-coarse:text-sm`, [combobox.tsx](https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/new-york-v4/ui/combobox.tsx)). shadcn's own site uses it in its pickers (`pointer-coarse:py-2.5 pointer-coarse:text-base`, [picker.tsx](<https://github.com/shadcn-ui/ui/blob/main/apps/v4/app/(app)/(create)/components/picker.tsx>)). The context-menu examples swap "Right click" for "Long press" text with `pointer-fine:` / `pointer-coarse:`. That is per-component and ad hoc, not a system.
- **Why `md:text-sm`:** iOS Safari zooms into a focused field whose text is under 16px and doesn't zoom back out. [Issue #3643](https://github.com/shadcn-ui/ui/issues/3643) asked to change `text-sm` to `md:text-sm` for that reason. Apple and WebKit don't document the 16px threshold that I could find. It is widely reported, for example [Base UI #225](https://github.com/mui/base-ui/issues/225) (**not confirmed** from an official source).
- **The gap:** `md:` is a width test. An iPad is ≥ 768px wide, so it gets 14px text in inputs. Whether iPadOS Safari zooms there is **not confirmed**. Either way the 32px height is the same on a tablet as on a laptop.
- **Changelog:** no entry is about touch sizing or density. "Pointer Cursor" (April 2026) is about `cursor: pointer`, not size ([changelog](https://ui.shadcn.com/docs/changelog)).
- I found **no shadcn issue, discussion or doc** that proposes a global touch or density mode (searched issues and PRs for "touch target", "pointer coarse", "hit area"). The closest is the docs-only PR [#7987](https://github.com/shadcn-ui/ui/pull/7987), "bigger touch targets" for the docs sidebar. It was closed without merging.

### Base UI's demos

Base UI's own Tailwind demos use the pointer variants, per element:

- Inputs, combobox and autocomplete: `text-sm any-pointer-coarse:text-base` ([input hero demo](<https://github.com/mui/base-ui/blob/master/docs/src/app/(docs)/react/components/input/demos/hero/tailwind/index.tsx>)). That fixes the iOS zoom by input type, not width.
- Menu items in the toolbar demo: `py-1.5 … pointer-coarse:py-2.5` ([toolbar hero demo](<https://github.com/mui/base-ui/blob/master/docs/src/app/(docs)/react/components/toolbar/demos/hero/tailwind/index.tsx>)).

Base UI's maintainers say the iOS zoom is "something for users to handle in their own apps" ([#225](https://github.com/mui/base-ui/issues/225)).

## 2. Tailwind v4

### Variants

| Variant              | Media query                    | Since                                                                                 |
| -------------------- | ------------------------------ | ------------------------------------------------------------------------------------- |
| `pointer-fine`       | `@media (pointer: fine)`       | v4.1.0, 2025-04-01 ([#16946](https://github.com/tailwindlabs/tailwindcss/pull/16946)) |
| `pointer-coarse`     | `@media (pointer: coarse)`     | v4.1.0                                                                                |
| `pointer-none`       | `@media (pointer: none)`       | v4.1.0                                                                                |
| `any-pointer-fine`   | `@media (any-pointer: fine)`   | v4.1.0 ([#16941](https://github.com/tailwindlabs/tailwindcss/pull/16941))             |
| `any-pointer-coarse` | `@media (any-pointer: coarse)` | v4.1.0                                                                                |
| `any-pointer-none`   | `@media (any-pointer: none)`   | v4.1.0                                                                                |

Mapping from the [docs' quick reference](https://tailwindcss.com/docs/hover-focus-and-other-states#pointer-and-any-pointer). The docs say `pointer-coarse` "can be useful for providing larger click targets on touch devices". The [v4.1 post](https://tailwindcss.com/blog/tailwindcss-v4-1) shows `p-2 pointer-coarse:p-4` on radio cards. Compiled with 4.3.5, `pointer-coarse:h-11` becomes `@media (pointer: coarse) { height: calc(var(--spacing) * 11) }` (tested).

`@custom-variant` registers a shorthand, for example `@custom-variant touch (@media (pointer: coarse));` ([docs](https://tailwindcss.com/docs/hover-focus-and-other-states#registering-a-custom-variant)). That compiled to the same media query (tested).

### Spacing is one variable

- `h-<number>` is `height: calc(var(--spacing) * <number>)`, and `size-<number>` is the same for width and height ([height docs](https://tailwindcss.com/docs/height)). The same holds for `px-2.5`, `gap-*` and the `after:-inset-*` above (tested). The default is `--spacing: 0.25rem` ([theme docs](https://tailwindcss.com/docs/theme)).
- Theme variables are emitted as real CSS variables on `:root` ([theme docs](https://tailwindcss.com/docs/theme)), and the utilities read them with `var()` (tested). Changing `--spacing` on an element therefore changes every spacing utility **on that element and its children** (inferred from how CSS custom properties inherit. Not tested in a browser).
- `@theme` blocks **can't** go inside a media query: theme variables "are also required to be defined top-level and not nested under other selectors or media queries" ([theme docs](https://tailwindcss.com/docs/theme)). To switch per device, override the plain CSS variable in an ordinary `@media` rule. Tailwind puts its defaults in `@layer theme`, so an unlayered override or one in `@layer base` wins (tested: the layer order is `theme, base, components, utilities`).
- A custom token works the same way. With `@theme { --spacing-control: 2rem }`, `h-control`, `size-control` and `min-h-control` compile to `var(--spacing-control)` (tested). With `@theme inline`, Tailwind writes the **value** into the utility instead of `var()` ([theme docs](https://tailwindcss.com/docs/theme)), so a runtime override would have no effect (inferred).
- `--text-sm` works the same way: `text-sm` is `font-size: var(--text-sm)` (tested).

## 3. The media features

From [Media Queries Level 4](https://www.w3.org/TR/mediaqueries-4/#mf-interaction) (Candidate Recommendation Draft, 19 February 2026) and [MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/pointer):

- `pointer` describes the **primary** pointing device. `coarse` means "a pointing device of limited accuracy, such as a finger on a touchscreen". The spec doesn't define how a browser picks the primary device.
- `any-pointer` is the **union** of all pointing devices. On a laptop with a touchscreen and a trackpad, `any-pointer: coarse` and `any-pointer: fine` can both match.
- Authors are expected to react to `coarse` by designing pages that "do not rely on accurate clicking". The spec's own example enlarges radio buttons and checkboxes.
- A browser may report `coarse` on a fine device "for accessibility reasons".
- The spec asks authors to "strongly consider" `any-pointer` / `any-hover` to account for every device.
- `pointer` has been "Baseline widely available" since December 2018 (MDN).

### Hybrid devices

- **iPad with a trackpad or mouse:** [WebKit bug 209292](https://bugs.webkit.org/show_bug.cgi?id=209292) (fixed 2020-10-06) covered `hover` and `pointer: fine` with iPadOS mouse support. A WebKit engineer leaned towards `any-pointer: fine` being true with a pointer attached and `pointer` staying `coarse`, "so sites stay touch-friendly". The comments don't record which values shipped. **Not confirmed** on current iPadOS.
- **Touchscreen laptops** (Surface and similar): whether Windows browsers report the touchscreen or the trackpad as primary was **not confirmed**. `pointer: coarse` follows whichever it is. `any-pointer: coarse` matches either way.
- **Choosing between them:** use `pointer` for **size**, so a touchscreen laptop used with a trackpad stays dense. Use `any-pointer` for **cheap insurance**, such as 16px input text (Base UI's choice, section 1). This split is my reading of the spec, not a rule anyone documents.

## 4. Design systems

| System                 | Mechanism                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Central?    | Switches on input type?  |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | ------------------------ |
| **Spectrum 2** (Adobe) | `:root { --s2-scale: 1; --s2-font-size-base: 14 }`, and `@media not ((hover: hover) and (pointer: fine)) { --s2-scale: 1.25; --s2-font-size-base: 17 }` ([page.macro.ts](https://github.com/adobe/react-spectrum/blob/main/packages/@react-spectrum/s2/src/page.macro.ts)). Sizes compile to `calc(<rem> * var(--s2-scale))` ([spectrum-theme.ts](https://github.com/adobe/react-spectrum/blob/main/packages/@react-spectrum/s2/style/spectrum-theme.ts), lines 467 and 492)                                                                                                                                                                                                                                                                                                                                                                             | Yes         | Yes, CSS only            |
| **Spectrum 1**         | Medium and large "platform scales". `useScale` picks medium if `(any-pointer: fine)` matches, otherwise large ([mediaQueries.ts](https://github.com/adobe/react-spectrum/blob/main/packages/@adobe/react-spectrum/src/provider/mediaQueries.ts)). Large "increases the size of most components so that they have larger hit targets". The docs "strongly recommend keeping the default behavior" ([theming.mdx](https://github.com/adobe/react-spectrum/blob/main/packages/dev/docs/pages/react-spectrum/theming.mdx))                                                                                                                                                                                                                                                                                                                                   | Yes         | Yes, in JS               |
| **Primer** (GitHub)    | `--control-minTarget-auto` is 1rem under `@media (pointer: fine)` and 2.75rem (44px) under `@media (pointer: coarse)`. Gaps between stacked controls also grow ([size-coarse.css](https://unpkg.com/@primer/primitives@11.10.1/dist/css/functional/size/size-coarse.css), [size-fine.css](https://unpkg.com/@primer/primitives@11.10.1/dist/css/functional/size/size-fine.css), [tokens](https://github.com/primer/primitives/tree/main/src/tokens/functional/size)). Components grow the **hit area**, not the drawing: a `minTouchTarget` mixin adds a centred `::after` with `min-height` ([misc.scss](https://github.com/primer/css/blob/main/src/support/mixins/misc.scss), line 68), applied under `@media (pointer: coarse)` ([text_field.pcss](https://github.com/primer/view_components/blob/main/app/components/primer/alpha/text_field.pcss)) | Yes, tokens | Yes                      |
| **Material** (MDC Web) | Touch targets "should be at least 48 x 48 px". They "extend beyond the visual bounds", for example a 48×36 button with a 48×48 target ([touch-target README](https://github.com/material-components/material-components-web/blob/master/packages/mdc-touch-target/README.md)). Density is per component, through Sass mixins, in 4px steps, negative only. Applying density turns touch targets off ([density README](https://github.com/material-components/material-components-web/blob/master/packages/mdc-density/README.md))                                                                                                                                                                                                                                                                                                                        | No          | No: chosen at build time |
| **Radix Themes**       | `scaling` prop: `90%`, `95%`, `100%`, `105%`, `110%`. It scales "spacing, font sizes, line heights" ([theme.props.tsx](https://github.com/radix-ui/themes/blob/main/packages/radix-ui-themes/src/components/theme.props.tsx))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Yes         | No: you set it           |
| **Apple HIG**          | Default / minimum control size: iOS and iPadOS 44×44 / 28×28 pt, macOS 28×28 / 20×20 pt, visionOS 60×60 / 28×28 pt ([Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility))                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | n/a         | Per platform             |

Fluent, Atlassian and Material 3's density pages were not checked.

The Apple numbers match the split almost exactly: **about 28-32px for a mouse, 44px for a finger.** Spectrum 2's 1.25 and the ratio 44 / 32 = 1.375 are in the same range.

## 5. WCAG 2.2

- **2.5.8 Target Size (Minimum), AA:** at least **24×24 CSS px**, with exceptions ([Understanding 2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)).
  - **Spacing:** a smaller target passes if a 24px circle centred on it doesn't intersect another target or another small target's circle.
  - **Equivalent:** another control on the page does the same job and passes.
  - **Inline:** the target sits in a sentence, or its size is limited by the line height of the text around it.
  - **User agent control:** the browser decides the size and the author hasn't changed it.
  - **Essential:** the presentation is essential or legally required.
- **2.5.5 Target Size (Enhanced), AAA:** at least **44×44 CSS px** ([Understanding 2.5.5](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html)).
- **What is measured:** a target is the "region of the display that will accept a pointer action". So an invisible hit area counts, while the drawn box doesn't have to grow. Where targets overlap, the overlap is not counted unless both do the same thing.
- **Our state:** 32px controls pass 2.5.8 at every width. `xs` and `icon-xs` buttons (24px) are exactly at the minimum. The 16px checkbox passes through its `::after` area (shadcn makes it 40×32). Nothing reaches 44px, which is the AAA level and what Apple and Chrome ask for on touch ([Chrome's guidance](https://developer.chrome.com/docs/modern-web-guidance/guides/user-experience/form-factor-adaptation)).

## 6. Approaches compared

| Approach                                                                          | Effort                                                                    | Survives `shadcn add`                    | Covers tablets                                 | Main downside                                                                                                                     |
| --------------------------------------------------------------------------------- | ------------------------------------------------------------------------- | ---------------------------------------- | ---------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| **A. `pointer-coarse:` on each component** (`h-8 pointer-coarse:h-11`)            | Every size class in every component, by hand                              | No: re-edit after each add               | Yes                                            | The "hand-tune everything" the user wants to avoid. Values drift between components                                               |
| **B. Semantic tokens** (`h-control`, overridden under `@media (pointer: coarse)`) | One-time edit of each component (`h-8` → `h-control`), plus one CSS block | No: new components arrive with `h-8`     | Yes                                            | Precise and readable, but every new component needs the swap                                                                      |
| **C. Scale `--spacing` on control slots** under `@media (pointer: coarse)`        | One CSS block, no component edits                                         | Yes, once its `data-slot` is in the list | Yes                                            | **Misses controls used as triggers**, whose `data-slot` is replaced (section 7). Padding, gaps and icons grow too                 |
| **C′. Scale `--spacing` with a utility class** (`tap-scale`)                      | One CSS block, plus one class in each control component                   | No: add the class to each new control    | Yes                                            | Padding, gaps and icons grow too, as in Spectrum 2. Arbitrary values like `h-[30px]` don't scale                                  |
| **D. Scale `--spacing` globally** (`:root`)                                       | One line                                                                  | Yes                                      | Yes                                            | Also scales layout: margins, `w-64`, page gutters. Too blunt                                                                      |
| **E. Invisible hit area** (`::after`, as in Primer and shadcn's checkbox)         | One utility, added to small controls                                      | No                                       | Yes                                            | Looks identical, so text and inputs still feel cramped. Clipped by `overflow: hidden`. Overlapping areas between close neighbours |
| **F. `size` prop variants** (`size="touch"`)                                      | Each call site picks a size                                               | n/a                                      | **No**: a prop can't see the device without JS | Moves the decision to every usage. Breaks with SSR unless detected in CSS                                                         |

Options C and C′ are the closest to what Spectrum 2 ships. C looked cheapest, because shadcn already marks every part with `data-slot`. But `data-slot` names an element's role, and an element has only one: when a `Button` is a trigger, the trigger's role wins. C′ keys on the styling instead, which travels with the component however it's composed. It costs one word per control component.

## What shadcn projects do in practice

Researched 2026-12-15 with GitHub code search (`gh api search/code`), the files themselves, shadcn's issues and discussions, and web search.

### How to read the counts

GitHub's code-search API drops punctuation, so `"pointer-coarse:"` also matches the words "pointer coarse" anywhere in a file. Totals are **upper bounds, accurate to an order of magnitude at best**. Where it matters I read a sample of hits and say how many were real.

### Width vs. input type, in numbers

| Search                                                   | Hits     |
| -------------------------------------------------------- | -------- |
| `buttonVariants` in a `button.tsx`                       | ~439,000 |
| `pointer-coarse` in a `button.tsx`                       | ~3,600   |
| `md:text-sm` in an `input.tsx`                           | ~132,000 |
| `pointer-coarse` in an `input.tsx`                       | ~1,100   |
| `any-pointer-coarse` in an `input.tsx`                   | 23       |
| `useIsMobile` with `DrawerContent` and `DialogContent`   | ~6,700   |
| `useMediaQuery` with `DrawerContent` and `DialogContent` | ~7,700   |

- Under 1% of shadcn button files mention a coarse pointer at all. Width-based `md:text-sm` outnumbers the `any-pointer-coarse` fix for the iOS zoom by more than 5,000 to 1.
- I read the first 100 hits for `"pointer-coarse" buttonVariants`. 80 were button files: **28** used coss ui's hit-area classes verbatim, **16** grew the control itself (`pointer-coarse:min-h-11`, `h-11`, `size-11`), 3 did something else (opacity, underline), and **34 were false positives** with no `pointer-coarse:` in them.
- The Dialog-vs-Drawer switch is popular. It goes through shadcn's `useIsMobile`, which is `max-width: 767px` ([use-mobile.ts, line 7](https://github.com/shadcn-ui/ui/blob/HEAD/apps/v4/hooks/use-mobile.ts#L7)). So an iPad gets the desktop Dialog. That is a width switch too.

### coss ui: the one library that ships a touch pattern

[coss ui](https://github.com/cosscom/ui) is a shadcn-style registry on Base UI. It does two separate things:

1. **The drawn size steps down by width, at `sm:` (640px).** The button is `h-9 sm:h-8`, `icon` is `size-9 sm:size-8`, and the text is `text-base sm:text-sm` ([button.tsx, lines 11-30](https://github.com/cosscom/ui/blob/main/packages/ui/src/components/button.tsx#L11-L30)). The input is `h-8.5 sm:h-7.5` with `text-base … sm:text-sm` ([input.tsx, lines 25 and 40](https://github.com/cosscom/ui/blob/main/packages/ui/src/components/input.tsx#L25-L40)). Menu items are `min-h-8 … text-base … sm:min-h-7 sm:text-sm` ([menu.tsx, line 95](https://github.com/cosscom/ui/blob/main/packages/ui/src/components/menu.tsx#L95)). The checkbox is `size-4.5 sm:size-4` ([checkbox.tsx, line 14](https://github.com/cosscom/ui/blob/main/packages/ui/src/components/checkbox.tsx#L14)). Mobile is bigger by one 4px step. It is not 44px.
2. **The hit area grows by input type.** Buttons carry `pointer-coarse:after:absolute pointer-coarse:after:size-full pointer-coarse:after:min-h-11 pointer-coarse:after:min-w-11` (button.tsx, line 11). The same classes are on the select trigger ([select.tsx, line 18](https://github.com/cosscom/ui/blob/main/packages/ui/src/components/select.tsx#L18)), toggle, badge, number-field steppers, and the combobox and autocomplete clear buttons. Inside a `group` and a `toggle-group` it is switched off with `pointer-coarse:after:min-w-auto` / `min-h-auto` so neighbours don't overlap.

Of 56 coss components, 9 mention `pointer-coarse`. Inputs, menu items and checkboxes don't (checked by downloading `packages/ui/src/components/*.tsx`). On a tablet, coss therefore draws desktop sizes and 14px field text, but its buttons and select triggers accept a 44×44 tap. It's Primer's pattern (section 4) as Tailwind classes.

That button string is copied widely. Repos with it verbatim include [keenthemes/reui](https://github.com/keenthemes/reui/blob/HEAD/registry-reui/bases/base/reui/number-field.tsx), [CherryHQ/stella](https://github.com/CherryHQ/stella/blob/HEAD/web/src/components/ui/button.tsx), [bountydotnew/bounty.new](https://github.com/bountydotnew/bounty.new/blob/HEAD/packages/ui/src/components/button.tsx) and [remorses/spiceflow](https://github.com/remorses/spiceflow/blob/HEAD/example-shadcn/src/components/ui/button.tsx). Most of the 28 are coss installs, not independent decisions.

### Well-known shadcn apps

| Project                                                                                                                            | Button default             | Input                                                                                                                                                   | Touch handling                                                                                 |
| ---------------------------------------------------------------------------------------------------------------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| [OpenStatus](https://github.com/openstatusHQ/openstatus/blob/HEAD/packages/ui/src/components/ui/button.tsx#L24-L29)                | `h-9`, `icon` `size-9`     | `h-9 … text-base … md:text-sm` ([input.tsx, line 10](https://github.com/openstatusHQ/openstatus/blob/HEAD/packages/ui/src/components/ui/input.tsx#L10)) | None                                                                                           |
| [Vercel AI chatbot](https://github.com/vercel/ai-chatbot/blob/HEAD/components/ui/button.tsx#L25-L32)                               | `h-9`                      | `h-9 … text-base … md:text-sm`                                                                                                                          | None                                                                                           |
| [Midday](https://github.com/midday-ai/midday/blob/HEAD/packages/ui/src/components/button.tsx#L22-L25)                              | `h-9`                      | `h-9 … text-sm`, no 16px at any width                                                                                                                   | None                                                                                           |
| [Supabase](https://github.com/supabase/supabase/blob/HEAD/packages/ui/src/components/shadcn/ui/button.tsx#L24-L27) (`packages/ui`) | `h-10`                     | `h-10 … text-sm`                                                                                                                                        | None                                                                                           |
| [Documenso](https://github.com/documenso/documenso/blob/HEAD/packages/ui/primitives/button.tsx#L24-L26)                            | `h-10`, `lg` `h-11`        | `h-10 … text-base … md:text-sm`                                                                                                                         | None                                                                                           |
| [Inbox Zero](https://github.com/elie222/inbox-zero/blob/HEAD/apps/web/components/ui/button.tsx#L38-L47)                            | `h-10`, `icon` `h-10 w-10` | `h-10 … text-base … md:text-sm`                                                                                                                         | None                                                                                           |
| [Cal.com](https://github.com/calcom/cal.com/blob/HEAD/packages/ui/components/button/Button.tsx#L49) (own button, not shadcn's)     | padding-based              | n/a                                                                                                                                                     | The `fab` variant is `min-h-14 md:min-h-min`: big below 768px, small above. Width, not pointer |

- None of these files mention `pointer-coarse`, `pointer: coarse` or `hover: none`. Repo-wide searches for "coarse" in Cal.com, Dub, Midday, Inbox Zero, Documenso, Vercel's AI chatbot and OpenStatus found nothing about controls.
- The `h-10` projects carry shadcn's **old** `new-york` / `default` sizes (40px). That makes them bigger everywhere by accident of age, not by a touch decision (inferred from the matching class strings).
- Not shadcn-based, so skipped: Dub's `packages/ui` (own components, `h-10`), Plane, Twenty, Lobe Chat, Payload. Twenty does have a `TouchDeviceMediaQuery` constant in `twenty-ui` (seen in search results, not read).
- Registries: Origin UI and Kibo UI had no "coarse" hits. Magic UI's 4 hits are visual effects, not controls. shadcn-svelte's 23 hits are its docs site's pickers and context-menu examples, mirroring shadcn's own site. Tremor, shadcn-vue and Aceternity were **not checked** (rate limit).

### Projects that grow controls on touch

Each is a small or medium project. Listed for the pattern, not their weight:

- **Per-component `min-h-11`**: [GobbyAI/gobby](https://github.com/GobbyAI/gobby/blob/HEAD/web/src/components/shared/buttonVariants.ts#L15-L18) puts `pointer-coarse:min-h-11 pointer-coarse:min-w-11` on every button size. [Plate's site](<https://github.com/udecode/plate/blob/HEAD/apps/www/src/app/(app)/create/get-code-dialog.tsx#L135>) does it on `h-7` buttons. [Wealthfolio](https://github.com/wealthfolio/wealthfolio/blob/HEAD/apps/frontend/src/pages/settings/exports/cloud-backup-card.tsx#L290) and [inkeep/openknowledge](https://github.com/inkeep/openknowledge/blob/HEAD/packages/app/src/components/ui/base-sidebar.tsx#L381) use `pointer-coarse:h-11` at call sites.
- **A token for the touch size**: [egma-ai/egma](https://github.com/egma-ai/egma/blob/HEAD/apps/web/components/ui/button.tsx#L17) uses `pointer-coarse:min-h-(--tap-target)`. [edbnme/ui](https://github.com/edbnme/ui/blob/HEAD/components/ui/button.tsx#L10) uses `pointer-coarse:min-h-control-touch pointer-coarse:min-w-control-touch`. These are option B with `min-h` rather than a token swap.
- **A global hit-area utility plus 16px fields**: [firecrawl/fireround](https://github.com/firecrawl/fireround/blob/HEAD/app/globals.css#L350-L395) (shadcn `radix-nova`) defines `@utility tap` with a `pointer: coarse` `::after` of `max(100%, 44px)`, and sets `input, select, textarea { font-size: 16px }` under `@media (pointer: coarse)`. That is our `hit-area` utility and our `any-pointer` rule, almost line for line.
- **Plain global CSS**: a sample of `globals.css` files with `pointer: coarse` shows `button, a, [role="button"] { min-height: 44px }` and 16px fields on touch in small apps and portfolios. Most other hits hide custom cursors or hover effects.

I found **no project that scales `--spacing` on `data-slot` selectors** (option C). I can't rule it out, because the search can't match `--spacing` and `data-slot` exactly.

### A project that decided against it

Agenta's design rules for its shadcn app say "Nothing gets bigger on a compact window or on touch". They list `pointer-coarse:size-11`, `max-md:h-11` and "hidden tap boxes" under "avoid", because "Bigger controls make every screen bulky" ([rules.json, SIZE-02, lines 162-167](https://github.com/Agenta-AI/agenta/blob/HEAD/web/packages/agenta-ui/src/foundation/design/rules.json#L162-L167)). Its controls **step down** to 28px below 640px ([theme.config.ts, lines 425-433](https://github.com/Agenta-AI/agenta/blob/HEAD/web/packages/agenta-ui/src/foundation/design/theme.config.ts#L425-L433)). For the iOS zoom it keeps 14px fields and adds `maximum-scale=1` to the viewport **on iOS only**, which stops the focus zoom but keeps pinch zoom (TOUCH-01, same file, line 611). That claim about iOS behaviour is theirs. I didn't verify it.

Its glossary also defines touch the way this document does: "A coarse pointer (`pointer: coarse`). It is not a window size: a tablet is touch on a medium window" ([DESIGN.md, line 24](https://github.com/Agenta-AI/agenta/blob/HEAD/web/DESIGN.md#L24)).

### shadcn issues and discussions

- Nothing asks for a touch or density mode. Searches for "touch target", "pointer-coarse", "hit area", "tablet", "iPad" and "too small mobile" return mostly sidebar and tooltip threads.
- **Tablets come up for layout, not control size.** [Discussion #7636](https://github.com/shadcn-ui/ui/discussions/7636) asks for the sidebar to stay collapsed at tablet widths. [Issue #12491](https://github.com/shadcn-ui/ui/issues/12491) asks for a width-driven icon-rail tier. Both are open.
- **Touch comes up for hover.** [#86](https://github.com/shadcn-ui/ui/issues/86) and [#2402](https://github.com/shadcn-ui/ui/issues/2402) are about tooltips on touch, and #86 raises the iPad-with-stylus case. PR [#4519](https://github.com/shadcn-ui/ui/pull/4519) proposed a `supports-hover` variant (`@media (hover: hover)`) and was closed as stale.
- **Hit areas came up once, for a bug.** PR [#10097](https://github.com/shadcn-ui/ui/pull/10097) added `after:absolute after:-inset-4` to carousel buttons so a click didn't miss during the press animation. A reviewer worried the area would steal clicks from slides. It was closed as stale.
- [Discussion #3747](https://github.com/shadcn-ui/ui/discussions/3747) has a commenter asking for testing "on mobile phones physically, not just with the computer resizing with dev tools". No maintainer replied.

### Community writing

Thin. Web searches for Reddit, Hacker News, dev.to and Medium posts on shadcn touch sizing returned general tap-target guidance, not shadcn practice. The one relevant devlog ([Abdulkader Safi](https://abdulkadersafi.com/devlogs/shadcn-ui-pass-and-mobile-fixes)) made header icons 44px "on phones" and other controls 36px, and used `pointer:coarse` only to detect a phone in landscape. I found **no report of a problem specific to tablets** and control size. That fits a pattern where nobody tests it, more than one where it works (inferred).

### What this changes

- **The diagnosis stands.** Width-only switching is the norm, and tablets get desktop sizes in every app above.
- **Scaling whole controls (options C and C′) has no precedent in shadcn projects.** The proven pattern there is option E, coss's invisible hit area. It's cheaper to trust: the look doesn't change, so nothing can break visually. It doesn't help fields or menu rows, which coss leaves alone.
- **The 16px rule is common practice**, as plain global CSS under `pointer: coarse` (Fireround and others). That supports the `any-pointer` block below.
- So the recommendation scales controls with a class (C′), and names the fallback: if that looks too bulky on a real iPad, switch to coss's split. Keep the drawn sizes, add a 44px hit area on buttons and triggers under `pointer: coarse`, and keep 16px fields. Agenta shows that "too bulky" is a real objection.

## 7. Recommendation

### What went wrong with `data-slot`

Option C was tried in this repo on 2026-12-15 and removed. On the sign-in page it worked: with touch emulated in the browser, the input and the button grew from 32px to 44px, and the input text became 16px. With a mouse nothing changed.

On the home page, the "Open modal" button stayed at 32px while the theme select next to it grew to 44px. That button is `<DialogTrigger render={<Button variant="outline" />}>` (`DrawerTrigger` on phones). Base UI merges the trigger's props into the rendered element, and shadcn's `DialogTrigger` sets `data-slot="dialog-trigger"` ([`src/components/ui/dialog.tsx`, line 14](../../src/components/ui/dialog.tsx)). That replaces the `data-slot="button"` that `Button` sets ([`src/components/ui/button.tsx`](../../src/components/ui/button.tsx)). In the browser the button reported `dialog-trigger`. Every `Button` used as a dialog, drawer, popover or menu trigger, or as a close button, has the same problem.

Adding trigger slots to the list only patches it. A trigger can wrap something bigger than a button, and everything inside would scale. Matching `Button`'s `group/button` class would work, but that class exists for another job and could change in a shadcn update.

### `globals.css`

Key the sizing on a class instead. `className` from a trigger and its `Button` are combined, so the class survives (the trigger above kept `Button`'s classes in the browser).

```css
/* Touch sizing, by input type rather than width. A tablet is wide and touch; a laptop is
   wide and mouse. --spacing drives h-*, size-*, p-*, gap-* and inset-*, so scaling it on
   the control itself grows the control, its padding and its icons. 0.34375rem is 1.375×
   the default, which turns h-8 (32px) into 44px. Add it to single controls only: on a
   container it would scale everything inside */
@utility tap-scale {
  @media (pointer: coarse) {
    --spacing: 0.34375rem;
  }
}

/* iOS Safari zooms into fields with text under 16px. Any touchscreen gets 16px, even
   when a mouse is primary */
@utility tap-text {
  @media (any-pointer: coarse) {
    --text-sm: 1rem;
  }
}
```

Then add the classes once, to each control component's base classes:

| Component                                                                            | Add                  |
| ------------------------------------------------------------------------------------ | -------------------- |
| `buttonVariants` in `button.tsx`, `toggle`, `checkbox`, `radio-group-item`, `switch` | `tap-scale`          |
| Select, dropdown-menu and combobox items, menu sub-triggers                          | `tap-scale`          |
| `input.tsx`, `textarea`, the `<select>` in `native-select.tsx`, `select-trigger`     | `tap-scale tap-text` |

Compiled with Tailwind 4.3.5, each utility becomes its media query around one custom property inside `@layer utilities` (tested). This repo's `cn` (shadcn's `cn` 0.5.2) keeps both classes when merging (tested).

Don't name them `touch-*`. That prefix belongs to Tailwind's `touch-action` utilities: `cn("touch-manipulation", "touch-none")` keeps only `touch-none` (tested), so a custom `touch-*` class risks being dropped in the same way.

Why it works:

- A custom property set on an element beats the value it would inherit from `:root`.
- `--spacing` is an absolute value, not a factor, so nested controls don't compound. A button inside a menu item still gets 0.34375rem, not 1.375².
- The input keeps `text-base md:text-sm`. On a touch device `text-sm` now resolves to 16px.
- The native select's chevron sits in the wrapper (`native-select-wrapper`), not in the `<select>`, so it keeps its size and position while the select grows.
- A component added later with `shadcn add` arrives without the class. Add it then, as with the slot list in option C.

What you get on touch, at any width: `default` buttons and inputs at 44px, `sm` (28px) at 38.5px, `xs` (24px) at 33px, `icon` at 44px, and the checkbox drawn at 22px. The checkbox's `after:-inset-*` hit area also scales, to about 55×44. Only the sign-in page's input and button were measured; the rest is calculated.

### If that looks too bulky: coss's split

This is what shadcn projects actually ship (section "What shadcn projects do in practice"). Leave the drawn sizes alone. Add the `hit-area` utility below to buttons, select triggers and toggles under `pointer: coarse`, as coss ui does, and keep the 16px `any-pointer` rule for fields. Fields and menu rows then stay small on a tablet, which is the trade-off.

### If you'd rather be explicit: option B

Swap `h-8` for `h-control` once in each component, and switch the tokens:

```css
@theme {
  --spacing-control-xs: 1.5rem; /* 24px */
  --spacing-control-sm: 1.75rem; /* 28px */
  --spacing-control: 2rem; /* 32px */
  --spacing-control-lg: 2.25rem; /* 36px */
}

@media (pointer: coarse) {
  :root {
    --spacing-control-xs: 2rem;
    --spacing-control-sm: 2.5rem;
    --spacing-control: 2.75rem;
    --spacing-control-lg: 3rem;
  }
}
```

Use plain `@theme`, not `@theme inline` (section 2). Pair it with `text-sm any-pointer-coarse:text-base` on fields, as Base UI does.

### For small things that must stay small

Primer's pattern (section 4) as a Tailwind utility, for icon-only `xs` buttons in toolbars and similar:

```css
@utility hit-area {
  position: relative;
  &::after {
    content: "";
    position: absolute;
    top: 50%;
    left: 50%;
    translate: -50% -50%;
    width: 100%;
    height: 100%;
    min-width: var(--hit-area, 0px);
    min-height: var(--hit-area, 0px);
  }
}

@media (pointer: coarse) {
  :root {
    --hit-area: 2.75rem;
  }
}
```

It compiles as written (tested). Leave at least the target size between neighbours, because WCAG doesn't count overlapping areas (section 5).

### Checking it

- Chrome DevTools' device mode with a touch device emulates `pointer: coarse` (**not confirmed** for this exact setup). The shadcn and Base UI demos can be compared side by side.
- Then test on a real iPad, with and without a trackpad. That settles the open questions in section 3.

## 8. Open questions

1. Is 1.375× right everywhere, or is 1.25× (Spectrum 2's factor) enough? At 1.25× buttons are 40px: below 44, above 24.
2. Should icons grow with the control? Under `tap-scale` they do, as in Spectrum's large scale. To pin one, give it a fixed size such as `size-[16px]`.
3. What does current iPadOS Safari report for `pointer` with a Magic Keyboard trackpad attached? It decides whether iPad users with a trackpad get the dense layout.
4. Does iPadOS Safari zoom into 14px fields? If not, the `any-pointer` rule matters only on phones, where `md:` already covers it.
5. Should `tap-scale` go in `buttonVariants`' base classes, so every size grows, or only on some sizes? `xs` and `icon-xs` buttons in dense toolbars may be better served by `hit-area`.
