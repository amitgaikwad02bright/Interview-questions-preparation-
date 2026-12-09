# Day 3: Spring Boot Core & LeetCode (Same Tree, Validate BST)

Follows `day2-java-streams-locks-leetcode-notes.md`.
Part A is Spring Boot interview Q&A. Part B is LeetCode problems with solution **points only** (approach, key idea, pitfalls, complexity), so the code is written from scratch each time.

## Contents

- [Part A: Spring Boot interview Q&A](#part-a-spring-boot-interview-qa)
  - [1. Dependency injection](#1-dependency-injection)
  - [2. REST controllers](#2-rest-controllers)
  - [3. Error handling](#3-error-handling)
  - [4. JPA and money](#4-jpa-and-money)
  - [5. Auto-configuration](#5-auto-configuration)
- [Part B: LeetCode problems and solution points](#part-b-leetcode-problems-and-solution-points)
- [Quick self-check](#quick-self-check)
- [Next up](#next-up)

---

# Part A: Spring Boot interview Q&A

## 1. Dependency injection

### Q1. What are IoC and dependency injection?

**Answer:** Without Spring, a class creates its own dependencies (`new PaymentClient()`), which is tightly coupled and hard to test. With **Inversion of Control**, the Spring container creates the objects (**beans**) and hands them to you. Handing them over is **dependency injection**.

- `@Component`, `@Service`, `@Repository`, `@Controller` mark classes for component scanning
- `@Bean` inside a `@Configuration` class registers objects you can't annotate
- Beans are **singletons** by default

### Q2. Why is constructor injection preferred over `@Autowired` on a field?

**Answer:**

```java
@Service
class OrderService {
    private final PaymentClient client;         // final: can't be reassigned or left null
    OrderService(PaymentClient client) {        // @Autowired optional with one constructor
        this.client = client;
    }
}
```

1. **Testing:** `new OrderService(new FakePaymentClient())` works in a plain unit test, with no Spring running. A private `@Autowired` field has no constructor argument, so you need Spring, reflection (`ReflectionTestUtils`) or Mockito's `@InjectMocks`.
2. **Immutability:** the field can be `final`, because a final field can only be set in the constructor.
3. **Required dependencies are explicit:** the constructor lists everything the class needs, and you can't create a half-built object. `new OrderService()` with field injection compiles, then throws `NullPointerException` later.
4. **A long constructor is a warning sign** that the class does too much. Field injection hides that.
5. **Circular dependencies fail at startup**, so the design problem shows up early.
6. **The class is plain Java** and doesn't need Spring to work.

> "Constructor injection: dependencies are explicit and final, the object can't exist half-built, and I can unit-test it with a plain `new` and a mock."

## 2. REST controllers

### Q3. What is the difference between `@PathVariable` and `@RequestParam`?

**Answer:** The **path identifies a resource**, and **query parameters filter, sort or paginate**.

```java
GET /order/1234              // @PathVariable: one specific order
GET /order?filter=completed  // @RequestParam: filtering
GET /customers/42/orders?status=OPEN&page=2   // one path variable, two request params
```

- `@RequestParam` is **required by default** (400 if missing). Use `required = false` or `defaultValue`
- If the Java name differs from the URL name, name it explicitly: `@PathVariable("id") String orderId`
- A path variable of the wrong type (`/order/abc` for a `Long`) gives 400 Bad Request

### Q4. What does `@RestController` do that `@Controller` doesn't?

**Answer:** `@RestController` = `@Controller` + `@ResponseBody`. Without `@ResponseBody`, a returned `String` is treated as a **view name** (an HTML template). With it, the return value is written into the **HTTP response body**.

- Spring writes the body using **`HttpMessageConverter`s**: Jackson produces JSON for objects and records, and a returned `String` is written as plain text
- `@ResponseBody` can also go on a single method inside a normal `@Controller`

```java
@RestController
@RequestMapping("/api/payments")
class PaymentController {
    private final PaymentService service;
    PaymentController(PaymentService service) { this.service = service; }

    @GetMapping("/{id}")
    PaymentResponse get(@PathVariable String id) { return service.find(id); }

    @PostMapping
    ResponseEntity<PaymentResponse> create(@RequestBody @Valid PaymentRequest req) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.create(req));   // 201
    }
}
```

- `@RequestBody` converts incoming JSON to a Java object (Jackson)
- `@Valid` runs validation annotations (`@NotNull`, `@Positive`)

### Q5. A controller returned XML instead of JSON. Why?

**Answer:** The format isn't fixed in the controller. Spring chooses it by **content negotiation**: the request's `Accept` header against the available message converters. Likely causes:

1. **An XML library on the classpath** (`jackson-dataformat-xml`, sometimes pulled in by another library), so Boot registers an XML converter next to the JSON one
2. **The client's `Accept` header:** browsers send `application/xml;q=0.9`, which prefers XML over everything except HTML
3. **An explicit `produces` or a content-negotiation config** somewhere

**Debugging:** check the dependency tree (`mvn dependency:tree | grep xml`), call with `curl -H "Accept: application/json"`, and look for `produces` or `configureContentNegotiation`.

**Fixes:** `@GetMapping(value = "/{id}", produces = MediaType.APPLICATION_JSON_VALUE)`, a `WebMvcConfigurer` default content type of JSON, or remove the XML dependency.

If the client asks for a type the server can't produce, Spring returns **406 Not Acceptable**.

## 3. Error handling

### Q6. Why use `@RestControllerAdvice` instead of `try/catch` in each controller method?

**Answer:**
- One place handles exceptions from **all** controllers, with no repeated `try/catch`
- It gives a **consistent error format** across the API
- Some exceptions, such as `MethodArgumentNotValidException` (thrown when `@Valid` fails), are thrown **before the controller method body runs**, so a `try/catch` inside the method could never catch them

```java
@RestControllerAdvice
class GlobalExceptionHandler {
    @ExceptionHandler(PaymentNotFoundException.class)
    ResponseEntity<ApiError> notFound(PaymentNotFoundException ex) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
            .body(new ApiError("PAYMENT_NOT_FOUND", ex.getMessage()));
    }

    @ExceptionHandler(Exception.class)          // safety net: log details, don't leak them
    ResponseEntity<ApiError> other(Exception ex) {
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
            .body(new ApiError("INTERNAL_ERROR", "Something went wrong"));
    }
}
```

- `@RestControllerAdvice` = `@ControllerAdvice` + `@ResponseBody`
- Spring picks the **most specific** matching `@ExceptionHandler`
- Never return stack traces or internal messages to clients (a security point in payments)
- Spring Boot 3 supports the standard **`ProblemDetail`** (RFC 7807) error format

### Q7. A request with a negative `amount` fails `@Valid`. Which status code, and why not 500?

**Answer:** **400 Bad Request** (some teams use 422). `@Valid` failure throws `MethodArgumentNotValidException`, and the advice maps it to 400.

Why not 500:
- **4xx means the client made the mistake, 5xx means the server failed**
- Monitoring and alerts usually fire on 5xx, so reporting bad input as 500 raises a false alarm
- Clients and gateways often **retry 5xx** automatically, but retrying bad input can never succeed (and in payments could cause trouble if not idempotent)
- A clean 400 with a message tells the caller what to fix

| Situation | Status |
|---|---|
| Created a payment | 201 |
| Invalid input | 400 (or 422) |
| Payment id not found | 404 |
| Duplicate request / conflict | 409 |
| Unexpected server failure | 500 |

## 4. JPA and money

### Q8. Why must money use `BigDecimal` and not `double`?

**Answer:** `double` is IEEE 754 binary floating point, which can't represent many decimal fractions exactly. In Java, `0.1 + 0.2` gives `0.30000000000000004`. In payments a lost fraction is a real error. `BigDecimal` stores an **unscaled integer** and a **scale** (number of decimal places): `0.10` is 10 with scale 2.

**Traps:**
- Create it from a **String** (`new BigDecimal("0.1")`) or `BigDecimal.valueOf(0.1)`. `new BigDecimal(0.1)` copies the `double`'s imprecision
- Compare with **`compareTo`**, not `equals`. `equals` also compares scale, so `new BigDecimal("2.0").equals(new BigDecimal("2.00"))` is `false`
- **Division needs a scale and `RoundingMode`**, or it throws `ArithmeticException` when the result never ends (`1/3`)
- Some payment systems store **minor units** (paise or pence) as a `long` instead

### Q9. Why does a `JpaRepository` interface need no implementation class?

**Answer:** Spring Data creates it at **application startup**, not at compile time:

1. It scans for interfaces that extend `Repository`
2. For each one it creates a **runtime proxy** and registers it as a bean
3. Built-in methods (`save`, `findById`, `findAll`, `deleteById`) are delegated to **`SimpleJpaRepository`**, which uses the JPA `EntityManager`
4. Derived methods like `findByStatus` are **parsed from the method name at startup** into queries. A misspelled field name makes the app fail to start, which is a useful early warning

```java
interface PaymentRepository extends JpaRepository<Payment, Long> {
    List<Payment> findByStatus(String status);
    Optional<Payment> findByPayerIdAndStatus(String payerId, String status);
}
```

For harder queries use `@Query("SELECT p FROM Payment p WHERE ...")`.

### Q10. What does `@Transactional` do?

**Answer:** It wraps the method in a database transaction, so the changes are all-or-nothing. By default it rolls back on an unchecked exception (`RuntimeException`) and **not** on a checked exception, unless you set `rollbackFor`.

## 5. Auto-configuration

### Q11. What are the three annotations inside `@SpringBootApplication`?

**Answer:**
- **`@Configuration`:** the class can define `@Bean` methods
- **`@ComponentScan`:** tells Spring where to look for classes it should manage (controllers, services, repositories). It scans the **package of the annotated class and below**. If the main class is in `com.app` but a controller is in `com.other`, it is not found (404s with no error), so keep the main class in the root package
- **`@EnableAutoConfiguration`:** configures beans automatically based on what is on the classpath

### Q12. How can adding a dependency change behaviour with no configuration?

**Answer:** Auto-configuration classes are guarded by **conditions**:

```java
@ConditionalOnClass(DataSource.class)         // only if this class is on the classpath
@ConditionalOnMissingBean(DataSource.class)   // only if you haven't defined your own bean
```

Adding a starter puts classes on the classpath, so the `@ConditionalOnClass` checks pass and Boot registers more beans. That is how `jackson-dataformat-xml` caused an XML converter to appear.

- `spring-boot-starter-web`: Spring MVC, embedded Tomcat, Jackson
- `spring-boot-starter-data-jpa`: Hibernate and Spring Data (a `DataSource` also needs a database, either an embedded one like H2 or `spring.datasource.url`)

### Q13. What happens if you define your own `ObjectMapper` bean?

**Answer:** Boot's default `ObjectMapper` is guarded by `@ConditionalOnMissingBean`, so with yours present, the condition fails and Boot's version is never created.

**The catch:** you lose Boot's pre-configuration: `spring.jackson.*` properties, modules found on the classpath (Java time), and `FAIL_ON_UNKNOWN_PROPERTIES` turned off. A hand-built `new ObjectMapper()` can suddenly fail on dates or unknown fields. For small changes, use a **property** (`spring.jackson.default-property-inclusion=non_null`) or a **`Jackson2ObjectMapperBuilderCustomizer`** bean instead of replacing it.

> "Auto-configuration classes are guarded by conditions like ConditionalOnClass. A starter puts classes on the classpath so the conditions pass. If I define my own bean, ConditionalOnMissingBean makes Boot back off."

---

# Part B: LeetCode problems and solution points

For each: write the code yourself first. These notes are the key points to check against afterwards.

## 100. Same Tree

**Approach: recursive DFS on both trees at once**
- Three situations at each pair of nodes: both `null` returns `true`, only one `null` returns `false`, both present but different values returns `false`
- If the nodes match, both the left pair and the right pair must also match, combined with `&&`
- `&&` short-circuits, so a mismatch on the left skips the right side
- Complexity: O(n) time (O(min(n, m)) when sizes differ, since it stops at the first mismatch), **O(h) space** for the call stack

**Pitfalls:**
- Space is **O(h), not O(1)**. Recursion uses the call stack, so ask how deep the chain of active calls goes
- `[1,2]` vs `[1,null,2]` has the same values but a different structure, so the null checks matter
- When tracing, the failing call has one node `null` (the "one null" case), not "both non-null"

## 98. Validate Binary Search Tree

**Approach: recursion with a (min, max) range**
- Comparing a node only with its direct children is **wrong**. Every node in a subtree must respect all of its ancestors. In root `5`, left `1`, right `6` with children `3` and `7`, node `3` fails because it lives in the right subtree of `5`
- Pass a range down: the root starts with no limits, going **left** replaces `max` with the node's value, going **right** replaces `min` with the node's value, and the other bound is **inherited unchanged**
- Complexity: O(n) time, O(h) space

**Pitfalls (all hit while solving it):**
- A lower bound of `0` at the root is wrong (`[0, -1]` is valid). The root has **no** bounds
- Use **strict** comparison (`<=` / `>=` to reject). Duplicates are invalid (`[1, 1]`, `[2, 2, 2]`)
- Use **`long`** bounds. With `int`, a node equal to `Integer.MAX_VALUE` or `Integer.MIN_VALUE` breaks the check
- The helper can take the root directly with the full range, so the root needs no special case
- On LeetCode, the class must be named **`Solution`**, and a debug `System.out.println` should be removed before submitting

**Trace to remember (tree: `5`, left `1`, right `6` with children `3` and `7`):**

| Node | Range received |
|---|---|
| 1 | (MIN, 5) |
| 6 | (5, MAX) |
| 3 | (5, 6), so `3 <= 5` returns `false` |
| 7 | never reached (short-circuit) |

**Alternative:** inorder traversal of a BST is strictly increasing, so keep the previous value and fail if the current one is not greater. Same complexity.

## Complexity summary

| Problem | Time | Space |
|---|---|---|
| 100 Same Tree | O(n) | O(h) |
| 98 Validate BST | O(n) | O(h) |

---

## Quick self-check

Answer out loud, without looking:

- [ ] Give three reasons for constructor injection over field injection
- [ ] `@PathVariable` vs `@RequestParam`, with example URLs
- [ ] `@RestController` vs `@Controller`
- [ ] Why might a controller return XML, and how do you fix it?
- [ ] Why `@RestControllerAdvice` over `try/catch`, and why 400 not 500?
- [ ] Why `BigDecimal`, and how do you create and compare one?
- [ ] How does a repository interface work with no implementation class?
- [ ] The three annotations in `@SpringBootApplication`
- [ ] How do conditions make auto-configuration back off when you define your own bean?
- [ ] Explain the (min, max) range for Validate BST, and which bound each direction changes

## Next up

- Timed front-end round (45 minutes): infinite scroll list, or a data table with sorting. Get all requirements working crudely by minute 30, then polish
- AI recap: CCAF agent loop, tool use and MCP
- Spring Security (JWT) and Spring Boot testing (`@WebMvcTest`, `@DataJpaTest`, Mockito)
- LeetCode: 235 Lowest Common Ancestor of a BST, 543 Diameter of Binary Tree, then arrays and hashmaps (Two Sum, Group Anagrams)
