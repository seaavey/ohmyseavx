# React and TypeScript

Component, state, and type practices for a change in an existing React + TypeScript
codebase. Pairs with [`ui-engineering.md`](ui-engineering.md) and
[`frontend-testing.md`](frontend-testing.md).

## Strict TypeScript

- Keep `strict: true`. Every `any` you add is a hole that the next change falls
  through. If a value is genuinely unknown, `unknown` plus a narrowing check.
- Model the states as a union, not as optional fields that can contradict:

```ts
// Can represent "loading and also errored" — an impossible state that will happen.
type State = { loading?: boolean; error?: string; data?: Order[] };

// Exactly one of these is true.
type State =
  | { status: "loading" }
  | { status: "error"; error: string }
  | { status: "empty" }
  | { status: "ready"; data: Order[] };
```

  The union makes the impossible state unrepresentable, and `switch` exhaustiveness
  then catches a forgotten branch at compile time.

- `satisfies` checks a value while keeping its literal type: `const cfg = {...} satisfies Config`.
- Do not widen with `as`. A cast asserts something you should prove. `as const` on a
  literal and `as` on a DOM node are the acceptable uses.
- Derive types from the source of truth — `z.infer<typeof schema>` from the validation
  schema, or a generated type from the API — instead of a hand-written interface that
  drifts from the payload.

## Component composition

- **Children over configuration.** A component that takes fourteen booleans is a
  component that should take `children` and let the caller compose.

```tsx
// Configuration: every new case edits this component.
<Card title="Orders" showFooter footerText="..." compact bordered />

// Composition: the caller decides, and the component stays small.
<Card>
  <Card.Header>Orders</Card.Header>
  <Card.Body>{rows}</Card.Body>
</Card>
```

- A presentational component takes data and callbacks. It does not fetch, does not
  read a global, and does not navigate. Those make it untestable without a harness.
- Split on the seam where the data ends, not on an arbitrary line count. A 200-line
  component that does one thing is fine; a 40-line component with four
  responsibilities is not.
- Name props after what they are, not how they look: `variant="danger"`, not
  `isRed`. The theme decides the colour.

## Rendering behaviour

- A component re-renders when its parent re-renders or its state changes. That is
  usually fine. Reach for `memo` only after measuring, and only when the component is
  demonstrably the cost.
- `useMemo` and `useCallback` are for referential stability of a value passed to a
  memoised child or a dependency array — not for making code "faster".
- Never call a hook conditionally. The dependency array is exhaustive, and the lint
  rule that enforces it is right: a missing dependency is a stale-closure bug.
- A `useEffect` that syncs derived state is a render that should have computed it.
  Delete the effect and compute during render.
- An `useEffect` that fetches must handle the unmount and the stale response. Prefer
  the project's query library, which handles both; if there is none and the fetch is
  real, guard with an `AbortController`.

## State ownership

Decide where state lives by asking who needs it:

| State | Home |
| ----- | ---- |
| Shared by URL-reproducible view (filter, page, selected id) | The URL — search params |
| Server data | The query library's cache |
| Shared by distant components of one feature | A context scoped to that feature |
| One component's interaction | `useState` in that component |

- **Lift, do not broadcast.** A value two siblings share belongs in their parent, not
  in a global store.
- **Derive, do not duplicate.** If `total` can be computed from `items`, compute it.
  Storing both means they will eventually disagree, and the bug is invisible.
- A context re-renders every consumer on any change. Split it by update frequency —
  a theme context and a user context, not one `AppContext`.
- Server state is not client state. Caching, deduplication, background refetch, and
  retry are the library's job. Do not reimplement them in `useState`.

## Forms

- One source of truth. Either an uncontrolled form read from `FormData`, or a
  controlled form, or the project's form library — not a mix in one form.
- Validate with the same schema the server uses when one is shareable. Two validators
  disagree, and the user sees "invalid" from one and a 400 from the other.
- The error message goes next to the field it describes, tied by `aria-describedby`,
  and the invalid field is marked with `aria-invalid`.
- Validate on blur or on submit, not on every keystroke for a field the user is still
  typing — the error appears before they finish.
- Disable the submit button only while submitting, not to express "invalid". A
  disabled button gives no reason; show the error instead.
- Preserve what the user typed when a submit fails. Clearing the form on an error is a
  data-loss bug.

## Routing

- The router owns navigation; a component does not push a route it was not given.
- Parse and validate route params. A string from the URL is untrusted input; it is not
  a number until you have parsed it and checked it.
- Keep the URL the source of truth for anything shareable, so a reload and a pasted
  link reproduce the view.
- A route change that should not reset unrelated state uses the router's replace
  rather than push, so the back button is not polluted.

## Async and effect safety

```tsx
useEffect(() => {
  const controller = new AbortController();
  load(id, controller.signal).then(setData).catch((e) => {
    if (e.name !== "AbortError") setError(e.message);
  });
  return () => controller.abort();
}, [id]);
```

Without the abort, a fast `id` change resolves out of order and the screen shows the
previous selection's data. This is the most common async defect in React, and it
survives every test that does not change the prop twice.
