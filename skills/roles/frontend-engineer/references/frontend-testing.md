# Frontend testing

What to test, what to leave alone, and how to write a test that survives a refactor.
Pairs with [`react-and-typescript.md`](react-and-typescript.md).

## Test the behaviour, not the implementation

A test that asserts on internal state passes only until the next refactor, when it
fails for a reason that has nothing to do with the user. A test that asserts on what
the user sees and does survives the rewrite of everything underneath.

```tsx
// Brittle: breaks when the state shape changes, catches no user-visible bug.
expect(wrapper.state().isOpen).toBe(true);

// Durable: asserts what the user experiences.
await user.click(screen.getByRole("button", { name: /show details/i }));
expect(screen.getByRole("region", { name: /details/i })).toBeVisible();
```

## Query by role first

The accessibility tree is the interface both the user and the test consume. Querying
by role means the test fails when the component becomes inaccessible — a second bug
caught for free.

**A test must render the component under test.** A test that builds a hand-written
markup string (`document.body.innerHTML = \`<label><input ...>\``) and asserts on that
string exercises the test's own HTML, not the shipped code: it passes even when the
component is deleted or its markup changes, so it proves nothing. Import and render the
real component (`render(<DeviceSelectionDialog … />)`, or the real route in a browser),
then query what it produced. If the test harness cannot render the component, say so and
mark the interaction unverified — do not substitute synthetic markup and call it a
keyboard test.

Also confirm the test's own dependencies are declared. A helper imported from a package
that is not in `package.json` (resolvable only through a hoisted or symlinked
`node_modules`) breaks on a clean install and is a false pass.

Priority:

1. `getByRole` — the element's job. `getByRole("button", { name: "Save" })`.
2. `getByLabelText` — form fields, by their real label.
3. `getByText` — static text the user reads.
4. `getByTestId` — the last resort, when nothing above distinguishes it. It asserts
   nothing about accessibility.

Avoid `container.querySelector(".btn-primary")`. The class is a styling detail; the
role is the contract.

## What to test

- **Each state** — loading, error, empty, ready. Drive them by the props or the
  mocked response, and assert what renders in each.
- **The interaction** — type, click, submit, and the result the user sees. Use
  `@testing-library/user-event`, which fires the real event sequence; `fireEvent`
  skips the parts that catch bugs.
- **Validation** — an invalid submit shows the error next to the right field and does
  not call the API.
- **The regression** — for a fix, a test that fails without it.

## What not to test

- The framework. React renders; asserting that it does is a test that can only fail
  when React is broken.
- A third-party component's internals. Test your usage, not their implementation.
- Exact class names or DOM structure. That is a snapshot of the refactor, not of the
  behaviour.
- That a function calls another function, when the observable outcome is available.

## Async

Wait for the change, do not sleep for it:

```tsx
// Correct: waits for the assertion to hold.
expect(await screen.findByRole("cell", { name: "$48.20" })).toBeVisible();

// Wrong: passes on a fast machine, fails in CI.
await new Promise((r) => setTimeout(r, 500));
```

`findBy*` retries until it times out; `waitFor` retries a custom assertion. A fixed
sleep is a flake with a countdown.

Wrap a state update that React did not cause in `act(...)`, or use the testing
library's `user` events, which handle it. An `act` warning is a real signal that an
update escaped React's knowledge.

## Mocking

- **Mock the network at the request boundary** (MSW or an equivalent interceptor), not
  the `fetch` function. Then the component's real data path runs.
- Define the mock response as the API's real shape. A mock that is more permissive
  than the API hides the bug until integration.
- Give each test the response it needs and reset between tests. A mock that leaks
  between tests couples unrelated failures into one confusing run.
- Error and slow responses are the ones worth mocking: a 500, a timeout, an empty
  list. Those are the states that ship broken.

```ts
server.use(http.get("/api/orders", () => HttpResponse.json([], { status: 500 })));
render(<OrderList />);
expect(await screen.findByRole("alert")).toHaveTextContent(/could not load/i);
```

## A test that can fail

Before calling the test done, ask whether it would fail if the behaviour broke. If
not, it documents nothing:

- Revert the component's fix and watch the test fail.
- Change the empty state to render nothing and confirm the empty-state test fails.

A test that passes for the wrong reason is worse than no test, because it is counted
as coverage.
