# Sizing controls for touch vs mouse

Researched 2026-12-15 against Tailwind CSS 4.3.5, shadcn 4.24.1 (style `base-nova`), `@base-ui/react` 1.9.0, the shadcn-ui/ui and mui/base-ui repos on `main`, React Spectrum, Primer, Material Components Web, Radix Themes, WCAG 2.2, Media Queries Level 4, MDN, web.dev, Chrome's guidance and Apple's HIG. This is research, not a decision record.

How to read it:

- **Tested** means Tailwind 4.3.5 from this repo's `node_modules` compiled the CSS, and the output was read. Nothing was tested in a browser or on a device.
- **Docs** claims link to official documentation or specs. **Source** claims link to code.
- **Inferred** and **not confirmed** are marked as such.

## Summary

- **The problem:** our components switch on **width** (`text-base md:text-sm`) but not on **input type**. A tablet is wide and touch, a laptop is wide and mouse, so width can't tell them apart. The CSS feature that can is `pointer: coarse` / `any-pointer: coarse` ([Media Queries 4](https://www.w3.org/TR/mediaqueries-4/#mf-interaction)).
- **Tailwind has it built in** since v4.1: `pointer-coarse:`, `pointer-fine:`, `any-pointer-coarse:` and so on ([v4.1.0 release](https://github.com/tailwindlabs/tailwindcss/releases/tag/v4.1.0)). We're on 4.3.5.
- **shadcn has no central touch mode.** Its components use fixed heights (`h-8` = 32px in `base-nova`) and the width-based `md:text-sm` for the iOS zoom. `pointer-coarse:` shows up only in a few places, such as the `new-york-v4` combobox and shadcn's own site (source, section 1).
- **Design systems that solve this switch a whole scale centrally** rather than component by component. Spectrum 2 sets one variable, `--s2-scale: 1.25`, when the pointer isn't a fine, hovering one. All component sizes multiply by it (source). Primer switches its target-size tokens under `@media (pointer: coarse)` (source).
- **WCAG:** 24×24 CSS px is the AA minimum (2.5.8) and 44×44 is AAA (2.5.5). What counts is the area that accepts the pointer, not the drawn box ([2.5.8](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html)). Our 32px controls already pass AA. Touch guidance from Apple (44pt), Material (48px) and Chrome (44px) asks for more.
- **Recommendation:** one CSS block in `globals.css`. Under `@media (pointer: coarse)`, scale Tailwind's `--spacing` **only on shadcn's control elements**, picked by their `data-slot` attributes. Under `any-pointer: coarse`, set their `--text-sm` to 16px. No component needs editing, and components added later with `shadcn add` are covered once their slot is in the list. It's the same idea as Spectrum 2's multiplier (section 6). Not yet tested in a browser.

## 1. What shadcn and Base UI do

### Current registry (`base-nova`, which this project uses)

| Component             | Sizing                                                                                  | Source                                                                                                                                          |
| --------------------- | --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Button, default size  | `h-8` (32px); `icon` is `size-8`                                                        | [`style-nova.css`, lines 185-203](https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/styles/style-nova.css)                             |
| Input                 | `h-8 … text-base md:text-sm`                                                            | Same file, line 694                                                                                                                             |
| Select / menu items   | `py-1 … text-sm`, height set by padding                                                 | Same file, line 1048                                                                                                                            |
| Checkbox              | `size-4` (16px) drawn, with `after:absolute after:-inset-x-3 after:-inset-y-2` hit area | [`bases/base/ui/checkbox.tsx`, line 13](https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/bases/base/ui/checkbox.tsx) and line 292 of the style |
| Slider thumb          | `size-3` with `after:absolute after:-inset-2`                                           | `style-nova.css`, line 1257                                                                                                                     |

The local copies match: `src/components/ui/input.tsx`, `button.tsx` and `native-select.tsx` use `h-8`. Only the input has `md:text-sm`. The native select is `text-sm` at every width.

- **None of the eight `style-*.css` files contains `pointer-coarse`** (source: searched each file in `apps/v4/registry/styles/`).
- **`pointer-coarse:` in the shadcn repo:** the `new-york-v4` combobox enlarges its check icon and group labels (`pointer-coarse:size-5`, `pointer-coarse:px-3 pointer-coarse:py-2 pointer-coarse:text-sm`, [combobox.tsx](https://github.com/shadcn-ui/ui/blob/main/apps/v4/registry/new-york-v4/ui/combobox.tsx)). shadcn's own site uses it in its pickers (`pointer-coarse:py-2.5 pointer-coarse:text-base`, [picker.tsx](<https://github.com/shadcn-ui/ui/blob/main/apps/v4/app/(app)/(create)/components/picker.tsx>)). The context-menu examples swap "Right click" for "Long press" text with `pointer-fine:` / `pointer-coarse:`. That is per-component and ad hoc, not a system.
- **Why `md:text-sm`:** iOS Safari zooms into a focused field whose text is under 16px and doesn't zoom back out. [Issue #3643](https://github.com/shadcn-ui/ui/issues/3643) asked to change `text-sm` to `md:text-sm` for that reason. Apple and WebKit don't document the 16px threshold that I could find. It is widely reported, for example [Base UI #225](https://github.com/mui/base-ui/issues/225) (**not confirmed** from an official source).
- **The gap:** `md:` is a width test. An iPad is ≥ 768px wide, so it gets 14px text in inputs. Whether iPadOS Safari zooms there is **not confirmed**. Either way the 32px height is the same on a tablet as on a laptop.
- **Changelog:** no entry is about touch sizing or density. "Pointer Cursor" (April 2026) is about `cursor: pointer`, not size ([changelog](https://ui.shadcn.com/docs/changelog)).
- I found **no shadcn issue, discussion or doc** that proposes a global touch or density mode (searched issues and PRs for "touch target", "pointer coarse", "hit area"). The closest is the merged docs-only PR #7987, "bigger touch targets" for the docs sidebar.

### Base UI's demos

Base UI's own Tailwind demos use the pointer variants, per element:

- Inputs, combobox and autocomplete: `text-sm any-pointer-coarse:text-base` ([input hero demo](<https://github.com/mui/base-ui/blob/master/docs/src/app/(docs)/react/components/input/demos/hero/tailwind/index.tsx>)). That fixes the iOS zoom by input type, not width.
- Menu items in the toolbar demo: `py-1.5 … pointer-coarse:py-2.5` ([toolbar hero demo](<https://github.com/mui/base-ui/blob/master/docs/src/app/(docs)/react/components/toolbar/demos/hero/tailwind/index.tsx>)).

Base UI's maintainers say the iOS zoom is "something for users to handle in their own apps" ([#225](https://github.com/mui/base-ui/issues/225)).

## 2. Tailwind v4

### Variants

| Variant              | Media query                  | Since                                                                                     |
| -------------------- | ---------------------------- | ----------------------------------------------------------------------------------------- |
| `pointer-fine`       | `@media (pointer: fine)`     | v4.1.0, 2025-04-01 ([#16946](https://github.com/tailwindlabs/tailwindcss/pull/16946))     |
| `pointer-coarse`     | `@media (pointer: coarse)`   | v4.1.0                                                                                    |
| `pointer-none`       | `@media (pointer: none)`     | v4.1.0                                                                                    |
| `any-pointer-fine`   | `@media (any-pointer: fine)` | v4.1.0 ([#16941](https://github.com/tailwindlabs/tailwindcss/pull/16941))                 |
| `any-pointer-coarse` | `@media (any-pointer: coarse)` | v4.1.0                                                                                  |
| `any-pointer-none`   | `@media (any-pointer: none)` | v4.1.0                                                                                    |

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

| System                     | Mechanism                                                                                                                                                                                                                                                                                                                                                                                                                      | Central? | Switches on input type?               |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- | ------------------------------------- |
| **Spectrum 2** (Adobe)     | `:root { --s2-scale: 1; --s2-font-size-base: 14 }`, and `@media not ((hover: hover) and (pointer: fine)) { --s2-scale: 1.25; --s2-font-size-base: 17 }` ([page.macro.ts](https://github.com/adobe/react-spectrum/blob/main/packages/@react-spectrum/s2/src/page.macro.ts)). Sizes compile to `calc(<rem> * var(--s2-scale))` ([spectrum-theme.ts](https://github.com/adobe/react-spectrum/blob/main/packages/@react-spectrum/s2/style/spectrum-theme.ts), lines 467 and 492) | Yes      | Yes, CSS only                         |
| **Spectrum 1**             | Medium and large "platform scales". `useScale` picks medium if `(any-pointer: fine)` matches, otherwise large ([mediaQueries.ts](https://github.com/adobe/react-spectrum/blob/main/packages/@adobe/react-spectrum/src/provider/mediaQueries.ts)). Large "increases the size of most components so that they have larger hit targets". The docs "strongly recommend keeping the default behavior" ([theming.mdx](https://github.com/adobe/react-spectrum/blob/main/packages/dev/docs/pages/react-spectrum/theming.mdx)) | Yes      | Yes, in JS                            |
| **Primer** (GitHub)        | `--control-minTarget-auto` is 1rem under `@media (pointer: fine)` and 2.75rem (44px) under `@media (pointer: coarse)`. Gaps between stacked controls also grow ([size-coarse.css](https://unpkg.com/@primer/primitives@11.10.1/dist/css/functional/size/size-coarse.css), [size-fine.css](https://unpkg.com/@primer/primitives@11.10.1/dist/css/functional/size/size-fine.css), [tokens](https://github.com/primer/primitives/tree/main/src/tokens/functional/size)). Components grow the **hit area**, not the drawing: a `minTouchTarget` mixin adds a centred `::after` with `min-height` ([misc.scss](https://github.com/primer/css/blob/main/src/support/mixins/misc.scss), line 68), applied under `@media (pointer: coarse)` ([text_field.pcss](https://github.com/primer/view_components/blob/main/app/components/primer/alpha/text_field.pcss)) | Yes, tokens | Yes                               |
| **Material** (MDC Web)     | Touch targets "should be at least 48 x 48 px". They "extend beyond the visual bounds", for example a 48×36 button with a 48×48 target ([touch-target README](https://github.com/material-components/material-components-web/blob/master/packages/mdc-touch-target/README.md)). Density is per component, through Sass mixins, in 4px steps, negative only. Applying density turns touch targets off ([density README](https://github.com/material-components/material-components-web/blob/master/packages/mdc-density/README.md)) | No       | No: chosen at build time              |
| **Radix Themes**           | `scaling` prop: `90%`, `95%`, `100%`, `105%`, `110%`. It scales "spacing, font sizes, line heights" ([theme.props.tsx](https://github.com/radix-ui/themes/blob/main/packages/radix-ui-themes/src/components/theme.props.tsx)) | Yes      | No: you set it                        |
| **Apple HIG**              | Default / minimum control size: iOS and iPadOS 44×44 / 28×28 pt, macOS 28×28 / 20×20 pt, visionOS 60×60 / 28×28 pt ([Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility)) | n/a      | Per platform                          |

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

| Approach | Effort | Survives `shadcn add` | Covers tablets | Main downside |
| --- | --- | --- | --- | --- |
| **A. `pointer-coarse:` on each component** (`h-8 pointer-coarse:h-11`) | Every size class in every component, by hand | No: re-edit after each add | Yes | The "hand-tune everything" the user wants to avoid. Values drift between components |
| **B. Semantic tokens** (`h-control`, overridden under `@media (pointer: coarse)`) | One-time edit of each component (`h-8` → `h-control`), plus one CSS block | No: new components arrive with `h-8` | Yes | Precise and readable, but every new component needs the swap |
| **C. Scale `--spacing` on control slots** under `@media (pointer: coarse)` | One CSS block, no component edits | Yes, once its `data-slot` is in the list | Yes | Uniform scale: padding, gaps and icons grow too. Spectrum 2 also does that. Arbitrary values like `h-[30px]` don't scale |
| **D. Scale `--spacing` globally** (`:root`) | One line | Yes | Yes | Also scales layout: margins, `w-64`, page gutters. Too blunt |
| **E. Invisible hit area** (`::after`, as in Primer and shadcn's checkbox) | One utility, added to small controls | No | Yes | Looks identical, so text and inputs still feel cramped. Clipped by `overflow: hidden`. Overlapping areas between close neighbours |
| **F. `size` prop variants** (`size="touch"`) | Each call site picks a size | n/a | **No**: a prop can't see the device without JS | Moves the decision to every usage. Breaks with SSR unless detected in CSS |

Option C is the closest to what Spectrum 2 ships. It also costs the least, because shadcn already marks every part with `data-slot`. Its one real risk is the selector list. Containers such as `accordion-item` or `carousel-item` must stay off it, or their padding and layout would scale too. So list slots explicitly, and don't use a suffix match like `[data-slot$="-item"]`.

## 7. Recommendation

### `globals.css`

Add this once. It sits next to the existing `:root` blocks.

```css
/* Touch sizing, by input type rather than width. A tablet is wide and touch; a laptop is
   wide and mouse. --spacing drives h-*, size-*, p-*, gap-* and inset-*, so scaling it on
   the control itself grows the control, its padding and its icons. 0.34375rem is 1.375×
   the default, which turns h-8 (32px) into 44px. List leaf controls only: a container
   in the list would scale everything inside it */
@media (pointer: coarse) {
  :where(
      [data-slot="button"],
      [data-slot="input"],
      [data-slot="textarea"],
      [data-slot="native-select"],
      [data-slot="select-trigger"],
      [data-slot="select-item"],
      [data-slot="dropdown-menu-item"],
      [data-slot="dropdown-menu-checkbox-item"],
      [data-slot="dropdown-menu-radio-item"],
      [data-slot="dropdown-menu-sub-trigger"],
      [data-slot="combobox-item"],
      [data-slot="checkbox"],
      [data-slot="radio-group-item"],
      [data-slot="switch"],
      [data-slot="toggle"]
    ) {
    --spacing: 0.34375rem;
  }
}

/* iOS Safari zooms into fields with text under 16px. Any touchscreen gets 16px, even
   when a mouse is primary. This replaces the width-based md:text-sm */
@media (any-pointer: coarse) {
  :where(
      [data-slot="input"],
      [data-slot="textarea"],
      [data-slot="native-select"],
      [data-slot="select-trigger"]
    ) {
    --text-sm: 1rem;
  }
}
```

Why it works:

- A custom property set on an element beats the value it would inherit from `:root`. `:where()` adds no specificity, so a `className` on one instance can still override it (inferred).
- `--spacing` is an absolute value, not a factor, so nested slots don't compound. A button inside a menu item still gets 0.34375rem, not 1.375².
- The input keeps `text-base md:text-sm`. On a touch device `text-sm` now resolves to 16px. Removing `md:` and writing just `text-sm` would also work, but isn't needed.
- Most slots in the list aren't installed yet. Their names were checked against the current registry's `bases/base/ui/*.tsx` (source). Check each new component's `data-slot` when adding it.
- The native select's chevron sits in the wrapper (`native-select-wrapper`), not in the `<select>`, so it keeps its size and position while the select grows. Add the wrapper slot if that looks off.

What you get on touch, at any width: `default` buttons and inputs at 44px, `sm` (28px) at 38.5px, `xs` (24px) at 33px, `icon` at 44px, and the checkbox drawn at 22px. The checkbox's `after:-inset-*` hit area also scales, to about 55×44.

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
2. Should icons grow with the control? Under option C they do, as in Spectrum's large scale. To pin one, give it a fixed size such as `size-[16px]`.
3. What does current iPadOS Safari report for `pointer` with a Magic Keyboard trackpad attached? It decides whether iPad users with a trackpad get the dense layout.
4. Does iPadOS Safari zoom into 14px fields? If not, the `any-pointer` rule matters only on phones, where `md:` already covers it.
5. Should the `:where()` list live in `globals.css`, or next to each component? Next to the component keeps the slot name and its rule together, but spreads the rule across files.
