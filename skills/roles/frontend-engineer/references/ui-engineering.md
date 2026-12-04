# UI engineering

Layout, accessibility, and CSS practice for a frontend change. Pairs with
[`react-and-typescript.md`](react-and-typescript.md).

## Accessibility

Accessibility is not a pass at the end. Most of it is decided by which element you
reach for, and it is much cheaper to get right than to retrofit.

### Use the element that already does it

The native element carries the keyboard behaviour, the role, and the semantics for
free. A `div` with a click handler has none of them.

| Need | Use | Not |
| ---- | --- | --- |
| Action | `<button>` | `<div onClick>` |
| Navigation | `<a href>` | `<span onClick>` |
| Grouped inputs | `<fieldset><legend>` | a styled `<div>` |
| Expand/collapse | `<details>`, or `aria-expanded` on a button | a CSS class toggle |

A `<div onClick>` needs a `role`, a `tabIndex`, a key handler for Enter and Space, and
a focus style — and it is still worse than the button.

### Keyboard

- Tab through the change. Every control reachable, operable with Enter or Space, and
  tabbable away from.
- Focus order follows the visual order. A positive `tabIndex` reorders focus and
  almost always creates a trap; the fix is DOM order.
- Focus must not move on its own. Moving focus into a field the user did not select
  loses their place.
- A modal moves focus in, traps it, restores it to the trigger on close, and closes on
  Escape. Anything less is a keyboard trap or a lost focus.
- Focus is visible, always. If the default ring clashes, replace it with a ring that
  meets contrast — never remove it.

```css
:focus-visible {
  outline: 2px solid var(--focus);
  outline-offset: 2px;
}
```

### Names and descriptions

- Every input has a `<label>` bound by `htmlFor`. A placeholder is not a label — it
  disappears on first keystroke.
- An icon-only button carries an accessible name, and the name is the action, not the
  icon: `aria-label="Remove item"`, not `aria-label="Trash"`.
- Meaning a colour carries ("red means overdue") needs a second channel — text, an
  icon, or a shape — because colour alone is not available to everyone.
- An error is tied to its field with `aria-describedby` and marked `aria-invalid`.
- A status change that is not visible from focus is announced with
  `role="status"` or `aria-live="polite"`.

### Motion

- Honour `prefers-reduced-motion: reduce`. An animation is decoration; the content
  must arrive without it.
- Nothing flashes more than three times a second, and nothing loops unless it signals
  live state.

## Layout and responsive design

- Build to the project's breakpoints. Decide the breakpoint from where the content
  stops fitting, then state the mapping in the report.
- A dense table becomes cards or a stacked list on small screens, showing fewer
  columns rather than shrinking the type.
- Tap targets are at least 44x44 CSS pixels. A 20px icon in a 20px box is a miss on a
  phone.
- Long text sets a measure of roughly 45 to 75 characters. Full-bleed paragraphs on a
  wide screen are hard to read, and that is a layout defect, not a font-size one.
- Test at the narrowest supported width for horizontal scroll. One overflowing element
  scrolls the whole page.

## CSS organisation

- Use the system the project uses. Introducing a utility framework into a CSS-modules
  project, or vice versa, is a decision to raise, not to make silently.
- Colocate a component's styles with the component when the system allows it.
- Use the design tokens the project defines — spacing, colour, radius, type. A raw hex
  or a magic pixel value that duplicates a token is drift that starts the second
  design system.
- Do not nest selectors to mirror the component tree. Depth makes the cascade
  unpredictable and the override wars begin.
- Class names describe the element's role, not its appearance:
  `card--highlighted`, not `card--yellow`.

## The states of a data view

Every data view has five, and four are usually forgotten:

```tsx
switch (state.status) {
  case "loading": return <TableSkeleton rows={pageSize} />;  // shape of the loaded UI
  case "error":   return <ErrorState message={state.error} onRetry={refetch} />;
  case "empty":   return <EmptyState action={<CreateButton />} />;
  case "ready":   return <Table rows={state.data} />;
}
```

- **Loading** — a skeleton matching the loaded layout, not a bare spinner. The layout
  does not jump when the data lands.
- **Error** — what failed and a retry. A raw error string from a fetch is not a
  message to a user.
- **Empty** — that there is nothing, and the action that creates the first item. "No
  results" with no way forward is a dead end.
- **Ready** — the data.
- **Partial or stale** — what arrived while the rest loads. Refreshing should keep the
  old rows visible, not blank the table.

## Interactions that are usually built wrong

- **Optimistic update** needs a rollback path. Mark the row pending, and on failure
  restore it and say so. An optimistic update with no rollback shows a deletion that
  did not happen.
- **Double submit** — disable the control on submit, keyed to the request, and enable
  on failure. Relying on the user not to click twice is not a fix.
- **Pagination** keeps the previous page visible while the next loads, and does not
  scroll the reader to the top of the page.
- **Sorting and filtering** must be reflected in the URL when a link should reproduce
  the view.
- **A destructive action** confirms, or is undoable. A delete with no confirmation and
  no undo is one misclick from an incident.
- **Focus after an action** — after adding a row, after closing a dialog, after
  deleting an item: know where focus lands, and that it is somewhere sensible.

## Content

- Labels say what the control does: `Save`, not `OK`.
- An error says what went wrong and what to do, in the user's words, without a stack
  trace or an error code alone.
- Empty states and confirmations are the interface, not filler. They are read more
  often than the happy path is looked at.
- No placeholder data in a shipped view — no `Lorem ipsum`, no `[X]`, no `123,456`.
