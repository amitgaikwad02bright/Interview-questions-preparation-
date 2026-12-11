# Day 4: Infinite Scroll Round, Spring Boot Testing & Spring Security (JWT)

Follows `day3-spring-boot-core-leetcode-notes.md` and `day3-ai-agents-mcp-recap-qa.md`.
Part A summarises the infinite scroll machine-coding round, with tips to remember. Part B is Spring Boot testing Q&A. Part C is Spring Security and JWT Q&A.

## Contents

- [Part A: Infinite scroll round](#part-a-infinite-scroll-round)
- [Part B: Spring Boot testing](#part-b-spring-boot-testing)
- [Part C: Spring Security and JWT](#part-c-spring-security-and-jwt)
- [Quick self-check](#quick-self-check)
- [Next up](#next-up)

---

# Part A: Infinite scroll round

## The problem (45 minutes, React only)

1. A list that loads **20 items at a time** from a fake API (`fetchItems(page)`, ~500 ms delay, an empty page at the end)
2. Load the first page on mount, then the next page when the user scrolls near the bottom, using an **`IntersectionObserver`** on a **sentinel** element at the end of the list
3. **Loading** state, and an **error** state with a **Retry** button (the fake API fails once, on page 3)
4. An **end state** ("No more data") with no further requests
5. **Duplicate-request guard:** no duplicate and no skipped pages, even with fast scrolling
6. **Unmount safety:** no state updates after unmount, and pending requests cancelled

Use a `<ul>` with `<li>` items (a single-column sequence). A `<table>` is for data with columns and headers.

## Time budget for the real round

| Minutes | Goal |
|---|---|
| 0-5 | Read the spec, plan state, say the plan aloud |
| 5-20 | List, fake API, first-page load, `IntersectionObserver` for the next page |
| 20-30 | Loading, error with retry, end state |
| 30-40 | Duplicate-request guard, unmount safety |
| 40-45 | Edge cases, then say what you would improve |

Get every requirement working crudely first, and polish last.

## How the solution evolved (and why)

**First version: a state flag as a trigger**

```tsx
useEffect(() => { loadData() }, [isSentinelVisible])   // runs on true AND on false
// inside loadData: setIsSentinelVisible(false)        // flips the flag back
```

Measured with a mocked observer, this made:
- 2 requests on mount (both effects called `loadData`)
- 2 requests for the same page on every scroll (the first aborted by the second)
- a hidden **auto-retry while the error message was showing**

Why it was built that way: to get a fresh `currentPage` into `loadData` (a stale-closure workaround). But **state used as an event** is a smell: the flag re-runs the effect when it flips back.

**Second version: refs for decisions, state for display**

```tsx
const pageRef = useRef(0);            // last loaded page
const isLoadingRef = useRef(false);   // a request is running
const hasMoreRef = useRef(true);      // false after the empty page
const hasErrorRef = useRef(false);    // true after a failure, cleared only by Retry

const loadData = async () => {
  if (isLoadingRef.current || !hasMoreRef.current || hasErrorRef.current) return;  // the guard
  isLoadingRef.current = true;
  setStatus('loading');
  try {
    // fetch page pageRef.current + 1
    // success: add items, pageRef.current += 1, setStatus('success')
    // empty page: hasMoreRef.current = false, setStatus('nodata'), disconnect the observer
  } catch (e) {
    // not aborted: hasErrorRef.current = true, setStatus('error')
  } finally {
    isLoadingRef.current = false;
  }
};
const retry = () => { hasErrorRef.current = false; loadData(); };
```

The observer callback just calls `loadData()` when `entry.isIntersecting`, and the guard decides.

Measured result: exactly **one request per trigger**, **no requests while in the error state**, Retry works, the end state stops everything, and unmounting mid-load gives no console errors. In React StrictMode (dev), page 1 is requested twice and the first is aborted. That is expected dev behaviour, not a bug.

**Third step: re-observe after each load (the stall fix)**

```tsx
// after a successful load, while there is more data:
observer.disconnect();            // or observer.unobserve(sentinel)
observer.observe(sentinel);       // gets a fresh first callback with the CURRENT visibility
```

## Tips to remember

### Design rules
- **Refs for decisions, state for display.** A ref changes immediately and doesn't re-render. State read inside a function is the value from the render that created it (a stale closure)
- **Don't use a state flag as an event** to trigger an effect. Call the function directly from the observer callback and let a guard decide
- **A guard ignores triggers, it doesn't cancel and restart.** Drop the trigger when loading, in the error state, or at the end
- **Advance the page number only on success** (derive the next page from a ref updated on success). That prevents skipped and duplicate pages
- **Only Retry clears the error flag.** Scrolling must never reload after a failure
- **A `finally` block resets `isLoadingRef`** whatever happens
- With a guard in place, an `abortInflight()` inside `loadData` is dead code. Keep abort in the **unmount cleanup**

### IntersectionObserver facts
- It reports **changes** in visibility, **not** scrolling. It fires on `observe()` (a first callback with the current state), and whenever the intersecting state flips
- A target that stays visible after more rows load produces **no new event**. With a container taller than the loaded rows (tall screen, big `maxHeight`, short rows), the list **stalls** with nothing to scroll. The fix is to re-observe after each load
- Test the stall by zooming the browser out (Ctrl and minus) with `maxHeight: none`, then refreshing
- `disconnect()` stops all targets, and `unobserve(el)` stops one. Calling `observe()` again after `disconnect()` works
- Without a `root`, the viewport is the root, and the browser still accounts for clipping by scroll containers. Set `root` to the scroll container and `rootMargin: "200px"` to prefetch before the very bottom
- **Possible timing issue (not confirmed in a browser):** re-observing inside `loadData` happens before React commits the new rows, so the first reading can use the old layout and load one page too early. If you see two pages load back to back, move the re-observe into an effect that depends on `items` (skip when `items.length === 0`), because effects run after the DOM update

### React lifecycle reminders
- **Mount** runs `[]` effects once. **Re-render** (a state change) does **not** re-run them. **Unmount** runs the cleanup. A page of data arriving is a re-render, not a remount. Only a browser refresh remounts the app
- A `[]` effect can't save you after a page loads, so something else has to call `loadData` again

### Code details
- In `fetchItems`: `return` after each early `reject`, add `{ once: true }` to the abort listener, and use `PAGE_SIZE` instead of a hardcoded 20
- Use a **ref** on the sentinel instead of `document.getElementById`
- Put the sentinel **outside the `<ul>`** (a `<div>` after it, inside the scroll wrapper). Inside the list, screen readers read it as a list item
- `role="list"` and `role="listitem"` are redundant on `ul` and `li`
- `useRef<AbortController | null>(null)`, because the `current` property is read-only under React 18 types
- Name fake-failure flags clearly (`shouldFailPage3`, not `isFailedOnce = true`)

### What to say in the interview
> "A ref-based guard drops triggers while a request runs, after an error, or at the end. The page number only advances on success. The observer reports changes only, so after each load I re-observe the sentinel to re-check visibility, in an effect after the DOM updates."

Mention if time runs out: virtualisation (why 10,000 DOM nodes is a problem), `aria-live` for the loading and end messages, pull-to-refresh, and tests with a mocked `IntersectionObserver`.

---

# Part B: Spring Boot testing

### Q1. What are the levels of testing in Spring Boot?

| Level | Annotation | Loads | Speed |
|---|---|---|---|
| Unit | `@ExtendWith(MockitoExtension.class)` | Nothing from Spring (plain Java) | Milliseconds |
| Slice | `@WebMvcTest`, `@DataJpaTest` | One layer only | Fast |
| Integration | `@SpringBootTest` | The whole application | Slow |

Most tests should be unit and slice tests, with a few full integration tests on top.

### Q2. Why use `@WebMvcTest` instead of `@SpringBootTest` for a controller test?

**Answer:** `@WebMvcTest` loads only the web layer (controllers, `@RestControllerAdvice`, Jackson, validation) and **not** services or repositories. It is fast (no database), isolated (a failure points at mapping, validation or the error handler), and deterministic (the mocked service returns what you script).

```java
@WebMvcTest(PaymentController.class)
class PaymentControllerTest {
    @Autowired MockMvc mockMvc;
    @MockitoBean PaymentService service;

    @Test
    void get_returns404_whenPaymentMissing() throws Exception {
        when(service.find("42")).thenThrow(new PaymentNotFoundException("42"));
        mockMvc.perform(get("/api/payments/42"))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.code").value("PAYMENT_NOT_FOUND"));
    }
}
```

### Q3. Why does the controller test need `@MockitoBean`? What happens without it?

**Answer:** Without it, there is **no service in the context at all**, because `@WebMvcTest` doesn't scan `@Service` classes. The controller's constructor needs a `PaymentService`, Spring can't find one, and the test fails at startup with `UnsatisfiedDependencyException` (no qualifying bean). It does **not** call the real service.

`@MockitoBean` **supplies** the missing bean, and since it is a mock, you control its answers.

### Q4. `@Mock` vs `@MockitoBean`?

| | `@Mock` | `@MockitoBean` |
|---|---|---|
| Test type | Plain unit test (`@ExtendWith(MockitoExtension.class)`) | Spring tests (`@WebMvcTest`, `@SpringBootTest`) |
| Who wires it in | You, or `@InjectMocks` | Spring, into the beans that need it |
| Spring running? | No (fast) | Yes |

- `@Mock` is the same as `Mockito.mock(PaymentService.class)`: a plain object Spring knows nothing about
- `@MockitoBean` creates a mock and **registers it in the Spring context**, replacing a bean of that type or adding one if missing. It is reset after each test
- It affects **Spring's context cache**: each different set of `@MockitoBean` declarations creates a new context, so scattering different mocks across many test classes slows the suite down
- Version note: `@MockitoBean` (Spring Framework 6.2) replaces `@MockBean` (Spring Boot 3.4). Older projects still show `@MockBean`

### Q5. How do you test that validation rejects bad input?

```java
@Test
void create_returns400_whenAmountNegative() throws Exception {
    String body = """
        {"payerId":"A1","payeeId":"B2","amount":-5,"currency":"GBP"}
        """;
    mockMvc.perform(post("/api/payments").contentType(MediaType.APPLICATION_JSON).content(body))
        .andExpect(status().isBadRequest());
    verifyNoInteractions(service);   // @Valid failed BEFORE the controller body ran
}
```

This needs `@Positive` on `amount` in the request type.

### Q6. What does `@DataJpaTest` check that a unit test with a mocked repository can't?

**Answer:** It runs **real queries and mappings** against an in-memory database (H2 by default). A mocked repository only returns what you scripted, so it can't fail because of the repository.

It catches: entity mapping errors (wrong `@Column`, missing `@Id`, broken relationships or cascades), query errors (bad `@Query` JPQL, misspelled derived methods), constraints (unique, not-null), and lazy-loading problems.

- Each test runs in a transaction that **rolls back** at the end, so tests don't leak data
- Don't test Spring Data's built-in methods (`save`, `findById`). Test **your** queries and mappings
- H2 isn't production, so SQL dialects can differ. Teams that care use **Testcontainers** (a real PostgreSQL or MySQL in Docker)

> "A mocked repository only proves my service calls it. DataJpaTest runs the real mappings and queries, so it catches the mistakes the mock can't."

---

# Part C: Spring Security and JWT

### Q7. What is a JWT, and what stops a user from editing their own role?

**Answer:** A JWT is three Base64URL parts: `header.payload.signature`. The header holds the algorithm, the payload holds claims (`sub`, `exp`, `iss`, roles), and the signature proves the token wasn't changed.

A JWT is **signed, not encrypted**. Anyone can decode the payload, so never put secrets in it.

A plain hash isn't enough, because an attacker could edit the payload and recompute the hash. The signature is **keyed**:
- **HS256** uses HMAC with a **secret key** only the server knows
- **RS256** uses a **private key** to sign and a public key to verify

Without the key, an edited payload fails verification. The signature covers the header and payload together.

**Traps:**
- **Never trust the `alg` field in the header.** Old libraries accepted `alg: none`, or let an attacker switch RS256 to HS256 and sign with the public key. Configure the expected algorithm on the server
- The signature protects integrity, not secrecy

### Q8. Describe the stateless JWT flow.

**Answer:**
1. The client logs in, and the auth server returns a JWT
2. The client sends `Authorization: Bearer <token>` on every request
3. A filter in Spring Security's **filter chain** (which runs **before** your controllers) checks the signature, `exp` and issuer, and builds the user's identity from the claims
4. Authorization rules (`hasRole`, `authenticated`) decide whether the request is allowed
5. No session is stored on the server (**stateless**)

### Q9. A token was stolen. Why is revoking it hard, and what do teams do?

**Answer:** A stateless server has no record to delete, so a stolen token works until it expires. Mitigations:
- **Short-lived access tokens** plus a **refresh token** that is stored server-side and **rotated** on each use. Revoking the refresh token stops new access tokens
- A **denylist by `jti`** (token id) until `exp`, for urgent revocation (this brings back some server state)
- **Key rotation** if the signing key leaks
- HTTPS, since TLS protects the whole request in transit, and HttpOnly cookies when using cookies

| | Where the token lives | Risk | Defence |
|---|---|---|---|
| `Authorization: Bearer` header | JavaScript memory or storage | **XSS** can steal it | Careful frontend code, CSP, short expiry |
| HttpOnly cookie | Browser cookie jar | **CSRF** (sent automatically) | `SameSite`, CSRF tokens |

> "A JWT's signature uses a secret or private key, so a tampered payload fails verification. Revocation is the weakness of stateless tokens, so I use short-lived access tokens with rotating, server-side refresh tokens."

### Q10. 401 vs 403?

**Answer:** **401** means the caller isn't **authenticated** (no token, or an invalid or expired one). **403** means the caller is authenticated but **not allowed**.

- A proper 401 also sends a `WWW-Authenticate: Bearer` header
- Payments examples: `POST /api/payments` with an expired token gets 401, and a customer calling `/api/admin/**` with a valid token gets 403
- Ownership: user A asking for user B's payment gets 403, or 404 if you don't want to reveal that it exists
- The security filters run **before** your controllers, so your `@RestControllerAdvice` never sees these errors. To return your standard `ApiError` JSON, configure an `AuthenticationEntryPoint` (401) and an `AccessDeniedHandler` (403)

### Q11. Why can `csrf.disable()` be acceptable, and when is it a mistake?

**Answer:** CSRF exists because browsers **attach cookies automatically** to a forged cross-site request. A `Bearer` token set by JavaScript isn't attached automatically, so a forged request carries no token, and disabling CSRF is acceptable. It is a **mistake whenever authentication uses cookies** (including a JWT stored in a cookie). Then you need `SameSite` plus a CSRF token.

- The attacker's page doesn't receive your cookie. The victim's browser sends the real site's cookie on a forged request
- `SameSite=Lax` or `Strict` stops cross-site `POST` requests carrying the cookie
- **CORS doesn't prevent CSRF.** It limits who can read the response, but a forged request still reaches the server

> "CSRF exists because browsers attach cookies automatically. With a Bearer token in a header there's nothing automatic to abuse. If I authenticate with cookies, I keep CSRF protection and set SameSite."

### Q12. How do you configure Spring Security for a JWT resource server?

```java
@Configuration
@EnableMethodSecurity                                    // enables @PreAuthorize
class SecurityConfig {
    @Bean
    SecurityFilterChain api(HttpSecurity http) throws Exception {
        http
            .csrf(csrf -> csrf.disable())                // OK for header tokens, NOT for cookie auth
            .sessionManagement(s -> s.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
            .authorizeHttpRequests(a -> a
                .requestMatchers("/api/auth/**").permitAll()
                .requestMatchers("/api/admin/**").hasRole("ADMIN")
                .anyRequest().authenticated())
            .oauth2ResourceServer(o -> o.jwt(Customizer.withDefaults()));
        return http.build();
    }
}
```

- Needs `spring-boot-starter-oauth2-resource-server` plus either `spring.security.oauth2.resourceserver.jwt.issuer-uri` / `jwk-set-uri`, or a `JwtDecoder` bean with your key
- Rules are checked **in order**, so specific matchers go before `anyRequest()`
- By default the `scope` claim becomes `SCOPE_x` authorities. For a custom `roles` claim, configure a `JwtAuthenticationConverter`
- Many tutorials write a custom `OncePerRequestFilter` with a JWT library. The resource-server setup is the modern default, because it handles validation for you

---

## Quick self-check

Answer out loud, without looking:

- [ ] Why a ref-based guard beats a state flag as an infinite-scroll trigger
- [ ] What `IntersectionObserver` reports, and how a list can stall when the sentinel stays visible
- [ ] Mount vs re-render vs unmount, and why a `[]` effect doesn't re-run when data arrives
- [ ] The three test levels, and why `@WebMvcTest` over `@SpringBootTest` for a controller
- [ ] What happens without `@MockitoBean` in a `@WebMvcTest`
- [ ] `@Mock` vs `@MockitoBean`
- [ ] What `@DataJpaTest` catches that a mocked repository can't
- [ ] Why a JWT can't be edited, and the `alg` traps
- [ ] How to handle a stolen token
- [ ] 401 vs 403, and why the security filters sit before your error handler
- [ ] When `csrf.disable()` is fine, and when it is a mistake

## Next up

- **LeetCode 235** (Lowest Common Ancestor of a BST), then **543** (Diameter of Binary Tree). State time and space for each, and try an iterative version of 235
- Spring Security: `@PreAuthorize` with ownership checks, and custom 401/403 handlers
- Optional: the browser check for the double page load in the infinite list (log `pageRef.current + 1` in `loadData` and scroll to the bottom once)
- Timed front-end round: a data table with sorting
- Mock interview: the 2-minute pharma pipeline walkthrough
