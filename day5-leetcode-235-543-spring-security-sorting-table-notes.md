# Day 5 (Fri 11 Dec 2026): Notes

Topics: LeetCode 235 and 543, Spring Security (`@PreAuthorize`, 401/403/404, handlers), Front-end sortable data table.

---

## 1. LeetCode

### 235. Lowest Common Ancestor of a BST

**Idea:** Use the BST property. At each node:
- both `p` and `q` < node: go **left**
- both `p` and `q` > node: go **right**
- otherwise: this node is the **split point**, so it is the LCA (also covers node == `p` or `q`, since a node is its own descendant)

**Iterative solution (final):**
```java
public TreeNode lowestCommonAncestor(TreeNode root, TreeNode p, TreeNode q) {
    TreeNode cur = root;
    while (cur != null) {
        if (p.val < cur.val && q.val < cur.val) cur = cur.left;
        else if (p.val > cur.val && q.val > cur.val) cur = cur.right;
        else return cur;
    }
    return null; // only reachable for empty tree / missing node
}
```

**Complexity:**
| Version | Time | Space |
|---|---|---|
| Recursive | O(h) | O(h) call stack |
| Iterative | O(h) | **O(1)**, one pointer, no stack |

- Say `O(h)` first, then: balanced `O(log n)`, skewed `O(n)`.

**Points to remember:**
- Don't re-sort `p` and `q` on every call. Compare both directly against the current node.
- No `root == null` check needed. `p` and `q` are guaranteed to be in the tree.
- A node **does** count as its own descendant (use `<=` / `>=` logic, or the "else" branch).
- BST: smaller values go **left**, larger go **right**.
- **Plain binary tree (no BST property):** DFS both sides. If the left and right searches both find something, the current node is the LCA. A node equal to `p` or `q` returns itself immediately. Cost: `O(n)` time, `O(h)` space.

### 543. Diameter of Binary Tree

**Problem:** Longest path (counted in **edges**) between any two nodes. It may not pass through the root.

**Key idea:** The longest path that bends at a node = `leftHeight + rightHeight`. The answer is the max of that over all nodes.

**Brute force (what I wrote first), O(n²) on a skewed tree:**
- At every node, call a separate `height()` that walks the whole subtree, then recurse.
- Final return: `Math.max(i + j, Math.max(leftDiameter, rightDiameter))`.
- Bug 1: only computing `i + j` at the root and never recursing.
- Bug 2: **adding** two diameters (`leftDiameter + rightDiameter`) is meaningless. They are separate candidates, so compare them with `max`.
- Bug 3: `height(null)` returning `1`. Must be `0`. Test with `[1, 2]`: expected answer 1 edge.

**Single pass solution (final), O(n):**
```java
int maxDiameter = 0;

public int diameterOfBinaryTree(TreeNode root) {
    height(root);
    return maxDiameter;
}

private int height(TreeNode node) {
    if (node == null) return 0;
    int left = height(node.left);
    int right = height(node.right);
    maxDiameter = Math.max(maxDiameter, left + right); // record
    return 1 + Math.max(left, right);                  // return
}
```

**Complexity:** Time `O(n)` (each node visited once). Space `O(h)` stack: `O(n)` skewed, `O(log n)` balanced.
Brute force: `n + (n-1) + ... + 1 = n(n+1)/2` = `O(n²)`. It is a sum, not a factorial.

**Points to remember:**
- **Pattern: "return one thing to the parent, record another on the side."** The returned value (height) is what the parent needs. The recorded value (`maxDiameter`) is the real answer.
- The answer is always `maxDiameter`, **not** the returned height. They can differ when the longest path skips the root.
- Edges vs nodes differs by 1. For nodes, record `left + right + 1`. Quick check: a single node `[1]` gives 0 edges or 1 node.
- Null base case `return 0` is what makes `1 + max(left, right)` count real nodes only.
- **Related (later):** LeetCode 124 Binary Tree Maximum Path Sum. Same pattern: "if the path can bend at any node, return one branch, record both." Drop negative branches with `Math.max(0, child)`.

---

## 2. Spring Boot / Spring Security: Q&A

**Q: Authentication vs authorization? Which status codes?**
- Authentication = "who are you?" Missing, expired or invalid credentials return **401** (the name means *unauthenticated*).
- Authorization = "you're known, but not allowed." Returns **403 Forbidden**. (Say "forbidden", not "unauthorized". Unauthorized is the name of 401.)

**Q: Which handler does what?**
- Unauthenticated request: `AuthenticationEntryPoint` (401).
- Authenticated but denied: `AccessDeniedHandler` (403).
```java
http.exceptionHandling(ex -> ex
    .authenticationEntryPoint((req, res, e) -> res.sendError(401, "Login required"))
    .accessDeniedHandler((req, res, e) -> res.sendError(403, "Not allowed")));
```
- Defaults give an empty or HTML body. A REST API should return a JSON error body, so write custom handlers.

**Q: Why doesn't `@RestControllerAdvice` catch a 401/403 from the security filter?**
- The filter chain runs **before** the `DispatcherServlet`, so the exception never reaches the MVC layer.
- Exception: `AccessDeniedException` thrown by `@PreAuthorize` **inside** a controller method can be caught by the advice.

**Q: User A requests payment 42 owned by user B. 403 or 404?**
- **404.** A 403 confirms that payment 42 exists, which allows ID enumeration.
- 401 is wrong here. It tells the client to log in again, and that won't help.
- Trade-off: 404 makes debugging harder. Log the real reason server-side ("ownership check failed").

**Q: How to get 404 naturally?**
```java
Payment p = repo.findByIdAndOwner(id, username)
                .orElseThrow(() -> new PaymentNotFoundException(id));
```
- "Doesn't exist" and "not yours" both give an empty `Optional`, so they look identical to the client. Handle `PaymentNotFoundException` in `@RestControllerAdvice` to return 404.

**Q: `@PreAuthorize` vs owner-scoped query?**
| | `@PreAuthorize` | `findByIdAndOwner` |
|---|---|---|
| Rule visibility | Declarative, visible on the method, centralised | Implicit, spread across repository methods |
| Result | Can only deny (403) | Gives 404 |
| Cost | Often a second DB lookup | One query |
| Risk | Verbose | A new endpoint using plain `findById` leaks data silently |

- **Interview answer: use both (defence in depth).** `@PreAuthorize` for coarse rules (roles, e.g. only `OPS` can reverse a payment). Owner-scoped query for data-level guard.

**`@PreAuthorize` with an ownership bean:**
```java
@PreAuthorize("hasRole('USER') and @paymentSecurity.isOwner(#id, authentication.name)")
@GetMapping("/payments/{id}")
public PaymentDto get(@PathVariable Long id) { ... }
```
- Needs `@EnableMethodSecurity` on a config class. `#id` refers to the method parameter.

**Q: How to get the current username?**
```java
// 1. Static
SecurityContextHolder.getContext().getAuthentication().getName();
// 2. Method parameter (Principal is NOT a bean, MVC resolves it per request)
public PaymentDto get(@PathVariable Long id, Principal principal) { ... principal.getName() }
// 3. Annotation
public PaymentDto get(@PathVariable Long id, @AuthenticationPrincipal UserDetails user) { ... }
```
- **Prefer the method parameter (2 or 3):** the username is just an argument, so unit tests pass `"alice"` with no security setup.
- `SecurityContextHolder` is global static state. Tests need `@WithMockUser` and cleanup.
- Best design: controller reads the username, passes a plain `String` to the service. The service has no Spring Security dependency.

**Q: Why does the security context disappear in `CompletableFuture.supplyAsync`?**
- `SecurityContextHolder` uses a `ThreadLocal` by default: each thread has its own slot. The context was set on the request (Tomcat) thread. A pool thread has its own empty slot.
- Fix 1 (best): read the username on the request thread, pass it as an argument.
- Fix 2: `DelegatingSecurityContextExecutor` (copies the context to the pool thread). `MODE_INHERITABLETHREADLOCAL` copies only at thread creation, so with reused pool threads it can give stale contexts. The wrapper is safer.

**Points to remember:**
- 401 = who are you? 403 = forbidden. 404 = hide that the resource exists.
- `AuthenticationEntryPoint` (401) vs `AccessDeniedHandler` (403).
- Filter-level security errors bypass `@RestControllerAdvice`.
- `@PreAuthorize` for roles, owner-scoped query for data.
- Username via method parameter, not `SecurityContextHolder`.
- `ThreadLocal` does not cross threads, so pass values as arguments into async code.

---

## 3. Front-end: Sortable Data Table (timed round)

**Requirements:** Table with Name / Amount / Status / Date. Click header: asc, then desc, then cleared (original order). ▲/▼ indicator. Correct sorting for number, string and date. Don't mutate the original array. Keyboard accessible.

**Final design:**
```tsx
type Row = { id: number; name: string; amount: number; status: string; date: string }
type SortType = "string" | "number" | "date"
type SortState = { column: keyof Row; direction: "asc" | "desc" } | null

const columns: Array<{ name: keyof Row; title: string; type: SortType }> = [ /* ... */ ]

function compareValues(left: unknown, right: unknown, dataType: SortType): number {
  if (dataType === "number") return Number(left) - Number(right)
  if (dataType === "date")   return String(left).localeCompare(String(right)) // ISO yyyy-mm-dd sorts lexicographically
  return String(left).localeCompare(String(right), undefined, { sensitivity: "base" })
}

const [sort, setSort] = useState<SortState>(null)

const sortedData = useMemo(() => {
  if (!sort) return rows
  const column = columns.find(c => c.name === sort.column)
  if (!column) return rows
  const dir = sort.direction === "asc" ? 1 : -1
  return [...rows].sort((a, b) => compareValues(a[sort.column], b[sort.column], column.type) * dir)
}, [sort])

const onColumnSortingClick = (columnName: keyof Row) => {
  const direction = sort?.column !== columnName ? "asc" : sort.direction === "asc" ? "desc" : ""
  setSort(direction ? { column: columnName, direction } : null)
}
```
Header cell: `<th scope="col" aria-sort=...><button type="button" onClick=...>Title ▲</button></th>`

**Review fixes I made:**
- `<th>` elements must be wrapped in `<tr>` inside `<thead>` (invalid DOM nesting otherwise).
- Replaced two states (`sortedColumn`, `sortDirection`) with **one** `SortState | null`, so no invalid combinations. "Cleared" is just `null`.
- Replaced `tabIndex` + manual `onKeyDown` with a `<button>` inside `<th>`: Enter and Space for free.
- Typed `column` as `keyof Row` and `type` as a union, so the `as keyof typeof a` casts disappear.
- Still to apply: handler param should be `keyof Row` (not `string`), and `compareValues` `dataType: SortType` (not `string`).
- Amount display: `toFixed(2)` or `Intl.NumberFormat` for a payments app.

**Points to remember:**
- **Don't mutate:** `[...rows].sort(...)`. `Array.sort` mutates in place.
- **Stable sort:** modern JS `sort` is stable. Ties keep original order, including in descending (multiplying by -1 keeps ties in place).
- **Case-insensitive strings:** `localeCompare(..., { sensitivity: "base" })` so `alpha Inc` sorts before `Bright Co`.
- **Dates:** ISO `yyyy-mm-dd` strings sort lexicographically. Otherwise use `Date.parse(a) - Date.parse(b)`.
- **Number comparator risk:** `Number(a) - Number(b)` returns `NaN` for `undefined` or `"N/A"` (and `Infinity - Infinity` is `NaN`). A `NaN` result makes the sort order implementation-defined and silently wrong. Fix: normalise missing values to sort last, or use `a < b ? -1 : a > b ? 1 : 0`.
- **`useMemo`** avoids repeated sorts on unrelated re-renders. It does not help when `sort` changes. If `rows` came from props, it must be in the dependency list.
- **100,000 rows:**
  - Virtualization (`react-window` / TanStack Virtual): render only visible rows plus a buffer, with a spacer for scroll height.
  - Sort **server-side** (`?sort=amount,desc`) when data is paginated. A client-side sort of one page only sorts what's loaded.
  - Stable `key={row.id}` so rows are reused correctly after sorting.
- **Accessibility:** `aria-sort`, `scope="col"`, a real `<button>` in the header.

---

## Open items / next
- LeetCode 124 (Binary Tree Maximum Path Sum): later.
- Apply the two small TypeScript fixes in the sorting table.
- Next: AWS basics (IAM, EC2, S3) or another timed FE round; arrays/hashmap LeetCode patterns; CV drafts.
