# Gospelar Admin: design system

How the admin console looks and behaves, and which component to reach for.
Read this before adding a page. Values here come from the code; if one changes,
change it here too.

## Principles

- **The content is the colour.** The console's own interface (the sidebar, top bar, tables and cards) is neutral grey and white. Blue marks what you can act on. Green, amber and red only ever mean a status.
- **One way to do each thing.** Every list is a `DataTable`, every record editor is a `Sheet`, every setting is a `SettingsCard`, every confirm is `useConfirm`. A new page should need no new markup patterns.
- **Say what happens.** Buttons name their action ("Approve transfer", not "OK"). Errors say what went wrong and how to fix it. Copy never claims something the backend doesn't do: check the route or the app before writing it.
- **Nothing is lost by accident.** Forms with unsaved edits ask before closing. Destructive actions confirm, and the ones that take other records with them ask you to type the name.

## Tokens

The tokens are CSS variables in [src/index.css](src/index.css), exposed as Tailwind colours in [tailwind.config.js](tailwind.config.js). The `.dark` class on `<html>` switches every one of them.

| Token (Tailwind) | Light | Dark | Use |
|---|---|---|---|
| `bg` | `#FFFFFF` | `#0A0A0A` | Page background |
| `surface` | `#FAFAFA` | `#111111` | Sidebar, top bar |
| `raised` | `#FFFFFF` | `#18181B` | Cards, menus, dialogs, sheets, inputs |
| `line` / `zinc-200` | `#E4E4E7` | `#27272A` | Borders and dividers |
| `ink` | `#09090B` | `#FAFAFA` | Body text |
| `zinc-500` | `#71717A` | `#A1A1AA` | Muted text (descriptions, hints, table meta) |
| `brand-600` | `#2563EB` | `#2563EB` fill, `#60A5FA` as text | Primary buttons, links, the selected state |

**The zinc scale flips in dark mode**, so a class keeps its meaning in both themes: `zinc-500` is always muted text, `zinc-200` always a border, `zinc-50`/`zinc-100` always a subtle fill. Write `text-zinc-500`, never `dark:text-zinc-400`.

**Status colours** (`red`, `amber`, `emerald`, `violet`, `blue`, plus `indigo`, `rose`, `teal`, `orange` for categories):
- Tints `50`–`300` are variables, so the dark theme gets dark tints.
- Solid shades `400`–`900` are fixed, so a red Delete button is the same red in both themes.
- As **text**, shades `500`–`900` switch to a light shade in dark mode (the `darkText` plugin in `tailwind.config.js`), so `text-red-700` on `bg-red-50` reads in both.
- `bg-white` becomes `raised` in dark mode; `text-white` is never changed.

| Meaning | Colour | `StatusBadge` tone |
|---|---|---|
| Live, approved, paid, healthy | emerald | `success` |
| Waiting on you, scheduled, needs attention | amber | `warning` |
| Failed, rejected, destructive | red | `danger` |
| Information, "new app only" | blue | `info` |
| Off, hidden, draft, ended | zinc | `neutral` |

### Contrast (WCAG 2.1 AA)

Measured on the token values above.

| Pair | Light | Dark |
|---|---|---|
| Body text on page | 19.9:1 | 19.0:1 |
| Muted text on page | 4.8:1 | 7.7:1 |
| Muted text on surface / raised | 4.6:1 | 6.9:1 |
| Link text on page | 5.2:1 | 7.8:1 |
| White on primary button | 5.2:1 | 5.2:1 |
| White on danger button | 4.8:1 | 4.8:1 |
| Status text on its tint (red-700 on red-50) | 5.9:1 | 9.5:1 |
| Amber-700 on amber-50 | 4.8:1 | 12.0:1 |
| Focus ring `#3B82F6` on page | 3.7:1 | 5.4:1 |

Don't use `zinc-400` for text anyone needs to read: it's for placeholders and disabled states only.

Known gap: borders (`#E4E4E7` on white) are 1.3:1, below the 3:1 that WCAG 1.4.11 asks of control outlines. Every input has a visible label, so none relies on its border alone. If that changes, darken the input border rather than the global `line`.

## Type

Geist for the interface, Geist Mono for IDs, keys, codes, slugs, account numbers and references. Both are variable `woff2` files in `public/fonts/` (SIL Open Font License), loaded with `font-display: swap`. No Google Fonts.

| Size | Tailwind | Use |
|---|---|---|
| 24 px / 600 | `text-2xl font-semibold` | Page title (`PageHeader`) |
| 16 px / 600 | `text-base font-semibold` | Card, section, dialog and sheet titles |
| 14 px / 400–500 | `text-sm` | Body, inputs, buttons (the `body` default) |
| 13 px / 500 | `text-[13px]` | Field labels (`.label`), table cells, small buttons |
| 12 px | `text-xs` | Captions, hints, badges |

- Sentence case everywhere: titles, labels, buttons, tabs. No all-caps labels.
- Every figure uses tabular numbers (the `.tabular` class) so columns line up.
- Format numbers, money and dates only with [src/components/ui/format.js](src/components/ui/format.js): `fmtNumber`, `fmtNaira` (takes kobo), `fmtDate`, `fmtDateTime`, `timeAgo`, `daysLeft`.

## Space, shape, depth, motion

- **Spacing:** the Tailwind 4 px scale. Page padding is 16 px on phones, 24 px from `sm`, 32 px from `lg`; content is at most 1200 px wide (`Page`). Cards have 16–24 px inside. Related things sit closer together than unrelated ones.
- **Radius:** 6 px (`rounded-md`) on buttons and inputs, 8 px (`rounded-lg`) on cards, 12 px (`rounded-xl`) on dialogs.
- **Depth:** cards have a 1 px border and no shadow. Only things that float (menus, dialogs, sheets, the palette, toasts) cast the `shadow-overlay` shadow.
- **Motion:** only in answer to something the person did. 150 ms fade or pop for menus and dialogs, 180 ms slide for sheets and the phone sidebar. `prefers-reduced-motion` cuts all of it to 1 ms. Nothing moves on page load.
- **Focus:** every interactive element shows a 2 px blue ring on `:focus-visible`. Never remove an outline without replacing it.
- **Touch:** controls are at least 36 px tall (`.btn`), 32 px for `btn-sm` and `btn-icon`. On phones, put small controls where nothing else can be hit by mistake.

## Layout

```
┌──────────────────────────────────────────────────────────────────┐
│ G Gospelar Admin / ● Production api.gospelar.com ⇅  [Search ⌘K] 🔔 SA │  top bar, 48 px
├────────────┬─────────────────────────────────────────────────────┤
│ Overview   │ Breadcrumbs                                          │
│ Content    │ Page title                          [Secondary] [Primary] │
│  Library   │ One-line description                                 │
│  …         │ [Tabs]                                               │
│ People     │                                                      │
│ Money      │ Content: DataTable, cards, SettingsCards             │
│ Engagement │                                                      │
│ ─────────  │                                                      │
│ Settings   │                                                      │
└────────────┴─────────────────────────────────────────────────────┘
```

- **Sidebar:** 240 px from 1280 px; icons only (56 px) from 768 to 1279 px unless the person expands it (remembered in localStorage); a slide-in drawer below 768 px, opened from the menu button in the top bar.
- **Top bar:** logo, the server switcher (which API host is in use and whether it answers), search (opens the command palette), the inbox bell with the pending count, and the profile menu (theme, settings, sign out).
- **Every page** starts with `PageHeader`: breadcrumbs, title, a one-line description, and actions on the right. The primary action is the last button; anything else goes in a `…` menu once there are more than two.

## Navigation map

One list, [src/nav.js](src/nav.js), feeds the sidebar, the breadcrumbs, section tabs and the command palette. Add a page there and it appears in all four.

| Group | Pages |
|---|---|
| (top) | Overview `/` |
| Content | Library `/library` (each book at `/library/:bookId`) · Sunday School (Units, Lessons, Quizzes, Quarters, Bible verses under `/sunday-school/…`) · Prayer Bulletin `/prayer-bulletin` · Hymns `/hymns` · GOFAMINT Archive (Books, Categories) · Church Courses (Courses, Lessons, Categories) · Bible Games (Levels, Questions) · Video library `/videos` · Translations `/translations` |
| People | Users `/users` (`?user=` opens one person) · Churches `/churches` · Approvals `/approvals` · Local assemblies `/assemblies` |
| Money | Subscribers `/subscribers` · Bank transfers `/bank-transfers` · Pricing `/pricing` · Ad banners `/banners` |
| Engagement | Notifications `/notifications` · Rewards `/rewards` · Leaderboard `/leaderboard` |
| (bottom) | Settings `/settings`: General, Payments, Email, Connection |

**Pending counts** (the bell and the sidebar badges on Approvals, Local assemblies and Bank transfers) come from `usePending()` in `ui/pending.jsx`. After approving or rejecting something, call `pending.refresh()`.

**Old addresses still work.** `/units`, `/lessons`, `/quizzes`, `/quarter-info`, `/bible-verses`, `/accounts`, `/books/…` and `/victory/…` redirect to their new homes in [src/App.jsx](src/App.jsx). Keep a redirect whenever you move a route.

**State in the URL.** Tabs, filters, search and "open this record" live in query parameters (`?status=`, `?tab=`, `?q=`, `?product=`, `?user=`, `?new=1`) so a link or the back button lands on the same view.

## Page, tab, sheet, modal or inline

| Use | When | Examples |
|---|---|---|
| **Inline control** | One field, reversible, confirmed by a toast | Show a book in the app, turn a banner or reward on |
| **Inline row action** | Fast triage in a list | Approve a transfer or application |
| **Sheet** (side drawer) | Editing one record while keeping the list in view | Lesson, unit, hymn, banner, reward, user, notification composer |
| **Modal** | A short, focused task of a few fields | Reject with a reason, grant access, add codes, create a book, reset a password |
| **Page or page tab** | A long editor, or many groups of settings | Prayer Bulletin day editor, a book's Settings tab, Settings pages |
| **Confirm** (`useConfirm`) | Before anything destructive or outward-facing | Delete a row, send a push to everyone |
| **Type-to-confirm** | Deleting something other records depend on | A user, church, book, course, assembly |

Never use `window.confirm`, `window.prompt` or `alert`.

## Components

Shared pieces live in [src/components/ui/](src/components/ui/). Buttons and fields are CSS classes in `index.css`.

### Buttons and fields (classes)

| Class | Use |
|---|---|
| `btn-primary` | The one main action in a view |
| `btn-ghost` | Secondary actions, Cancel |
| `btn-soft` | Low-emphasis actions inside cards and toolbars |
| `btn-danger` | Destructive actions, only in confirms or danger zones |
| `btn-sm`, `btn-icon` | Compact size; icon-only buttons (always give them `aria-label`) |
| `input`, `label` | Every text field, select and textarea, with a `<label htmlFor>` |
| `card` | A bordered box; prefer `SettingsCard` for settings |
| `kbd` | Keyboard shortcut hints |

A button that starts a request shows its busy state (`disabled` and a spinner or "Saving…") until the request ends.

### Structure

| Component | Use |
|---|---|
| `AppShell` | The frame: top bar, sidebar, skip link, `<main>`. Pages never build their own. |
| `PageHeader`, `Page` | The top of every page; `Page` sets the width and padding. |
| `SectionHeader` | `PageHeader` plus link tabs for a section with several pages (Archive, Courses, Games), read from `nav.js`. |
| `Breadcrumbs` | Built into `PageHeader`; reads `nav.js`. |
| `SettingsLayout` | The Settings side nav (tabs on phones) around each settings page. |
| `Tabs` | State tabs (`value`/`onChange`, optional `count`) or link tabs (`to`). Keep the selected tab in the URL. |
| `Segmented` | Two to four mutually exclusive filters shown side by side. |

### Data

| Component | Use |
|---|---|
| `DataTable` | Every list. Search, filters, sort, pagination, column visibility (remembered with `storageKey`), a row menu, and loading, error and empty states. Pass `onSearch` to search on the server instead of filtering in the browser. Columns can hide below `sm`/`md`/`lg`. |
| `EmptyState` | What this is, why it's empty, and the action that fills it. `tone="error"` with a Try again button when loading fails. |
| `Skeleton`, `SkeletonLines`, `SkeletonRows` | Loading placeholders in the shape of what's coming. No spinners for whole pages. |
| `StatusBadge` | A status, with a text label and an optional dot; never colour alone. |
| `CopyField` | IDs, tokens, codes and keys: mono, optionally masked, with copy (and reveal when masked). |

### Editing

| Component | Use |
|---|---|
| `Sheet` (`size` `sm`–`2xl`) wrapping `Drawer` | One record's editor, from the right, with a footer for Save and Cancel. It doesn't track edits itself: when the form is dirty, the page asks with `useConfirm` before closing (see Banners, Rewards, Notifications). |
| `Modal` | Short tasks. Traps focus, returns focus on close, closes on Esc. `data-autofocus` marks the field that gets focus. |
| `SettingsCard`, `Field` | One group of settings with its own Save, an "Unsaved changes" note, and a disabled Save until something changes. `Field` gives a label, hint and inline error. Wrap the fields in a `<form onSubmit>` with a hidden submit button so Enter saves (see Payments and Pricing). |
| `Switch`, `SwitchRow` | On/off settings that apply at once; `SwitchRow` adds a label and description. Show `busy` while saving. |
| `Menu`, `MenuItem`, `MenuRadio`, `MenuLabel`, `MenuSeparator` | Row menus and the `…` overflow. Arrow keys, Home, End and Esc work. `danger` items go last, after a separator. |
| `useConfirm()` | `await confirm({ title, message, confirmLabel, danger, irreversible, typeToConfirm })`. Danger by default, and then it adds "This can't be undone" unless `irreversible: false`. Use `danger: false` for outward-facing but safe actions (approve, send). |
| `useToast()` | `toast.success("Book updated.")` after a save; `toast.error(message)` with the server's reason on failure. Errors stay 6 s, success 3.5 s. |

### Shell pieces

`CommandPalette` (Ctrl/⌘ K: every page, book and quick action; arrows and Enter), `InboxBell`, `ServerSwitcher` (uses `serverHealth.js` and `apiFailover.js`), `Sidebar`.

### Domain components outside `ui/`

`ShowInAppSwitch`, `TranslationFields`, `RichTextarea`, `HymnPicker`, `CategoryManager`, `SubscriptionsPanel`, `MailHealth` (`MailPanel`, `MailStatusLine`, `useMailProbe`), `payments/BankAccount` (`BankAccountLine`, `BankAccountCard`), and `users/`.

## Writing

- Sentence case; plain verbs; name the thing as the admin knows it ("Sunday School class", not "product key").
- A button says what it does, and the toast repeats it: "Approve transfer" → "Transfer approved."
- Confirm titles ask the real question: "Delete 'Lesson 4'?", not "Are you sure?".
- Errors: what happened, then what to do. Show the server's message rather than "Something went wrong".
- Empty states say what the page holds and how to add the first one.
- Say what reaches app users and what doesn't, and which app version is needed ("new app only") when that matters.

## Accessibility checklist for a new page

- `PageHeader` gives the page its `<h1>`; sections use `<h2>`.
- Every input has a `<label>`. Errors show under the field in words and are announced (`Field` uses `role="alert"`).
- Icon-only buttons have `aria-label`.
- Everything works with the keyboard: Tab order follows the screen, Esc closes, menus use arrows.
- Status is never colour alone: a word or an icon goes with it.
- Check it at 390 px and 1440 px, in light and dark, with no horizontal scrolling and no console errors.

## Data and behaviour (unchanged by the redesign)

All requests go through `makeReq(api, key)` in [src/api.js](src/api.js) with the admin key in the `x-admin-key` header; [src/apiFailover.js](src/apiFailover.js) switches between the two API hosts. The redesign changed markup and flow only: the endpoints, payloads and rules are what they were before.
