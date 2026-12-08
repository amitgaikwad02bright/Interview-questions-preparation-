# Day 2: Java Locks, Thread Pools, Streams, Complexity & LeetCode Notes

Follows `day1-java-concurrency-trees-interview-qa.md`.
Part A is interview Q&A. Part B is LeetCode problems with solution **points only** (approach, key idea, pitfalls, complexity), so the code is written from scratch each time.

## Contents

- [Part A: Java interview Q&A](#part-a-java-interview-qa)
  - [1. ReentrantLock and Condition](#1-reentrantlock-and-condition)
  - [2. ThreadPoolExecutor](#2-threadpoolexecutor)
  - [3. Complexity basics](#3-complexity-basics)
  - [4. Java streams](#4-java-streams)
  - [5. Spring IoC (intro)](#5-spring-ioc-intro)
- [Part B: LeetCode problems and solution points](#part-b-leetcode-problems-and-solution-points)

---

# Part A: Java interview Q&A

## 1. ReentrantLock and Condition

### Q1. Why must `unlock()` be in a `finally` block? Where does `lock()` go?

**Answer:** `finally` runs whether the code succeeds or throws. If an exception happens after `lock()` and `unlock()` is not in `finally`, the lock is never released and every other thread waits forever. `synchronized` doesn't have this problem because the JVM releases its lock automatically.

`lock()` goes **before** the `try`. If it sat inside `try` and failed, `finally` would call `unlock()` on a lock the thread doesn't hold and throw `IllegalMonitorStateException`.

```java
lock.lock();
try {
    // critical section
} finally {
    lock.unlock();
}
```

### Q2. `synchronized` vs `ReentrantLock`: when do you use which?

**Answer:** `synchronized` is simpler and releases automatically, so it is the default. `ReentrantLock` is more flexible:

- `tryLock()` / `tryLock(timeout)`: give up instead of waiting forever (deadlock avoidance)
- `lockInterruptibly()`: a waiting thread can be cancelled
- optional **fairness**: longest-waiting thread goes first
- multiple `Condition` objects: separate wait queues, instead of one wait set per monitor

The cost is that you must unlock in `finally`.

### Q3. How does `tryLock` with a timeout help avoid deadlock?

**Answer:** If a thread can't get the second lock within the timeout, it releases the first lock and returns (or retries), instead of waiting forever with the first lock held. That breaks the circular wait.

```java
if (from.lock.tryLock(1, TimeUnit.SECONDS)) {
    try {
        if (to.lock.tryLock(1, TimeUnit.SECONDS)) {
            try { /* transfer */ } finally { to.lock.unlock(); }
        }
    } finally { from.lock.unlock(); }
}
```

Combine it with a **consistent lock order** (for example by account id) to reduce retries.

### Q4. What does `lockInterruptibly()` do?

**Answer:** A plain `lock()` keeps waiting even if the thread is interrupted. `lockInterruptibly()` throws `InterruptedException` if the thread is interrupted while waiting, so you can cancel it. In the catch, restore the flag: `Thread.currentThread().interrupt()`.

### Q5. What is a `Condition`, and what is its advantage over `wait/notify`?

**Answer:** A `Condition` is created from a lock (`lock.newCondition()`) and gives a thread something to wait on. `await()` releases the lock while waiting and reacquires it on wake-up. `signal()` wakes one waiter.

The advantage is **multiple wait queues per lock**. In a bounded buffer, `notFull` and `notEmpty` mean a producer only wakes consumers, not other producers. With `synchronized`, `wait/notify` has one wait set per object.

In real code, use `ArrayBlockingQueue`, which does this internally.

### Q6. Why `while (cond) await();` and not `if`?

**Answer:** The thread must **recheck the condition after waking**, for two reasons:

1. **Another thread may change the state first.** Two producers wait on a full buffer, a consumer takes one item and signals, producer 1 fills the slot again. With `if`, producer 2 would add anyway and overflow. With `while`, it rechecks and waits again.
2. **Spurious wakeups.** The JVM/OS may wake a waiting thread with no signal at all.

`while` is not busy-waiting: the thread sleeps inside `await()` and rechecks only after waking.

## 2. ThreadPoolExecutor

### Q7. Should production code use `Executors.newFixedThreadPool`?

**Answer:** Not as-is. It uses an **unbounded queue**, so a traffic spike or a slow downstream service makes tasks pile up until memory runs out. `newCachedThreadPool` has the opposite problem: unlimited threads. Build a `ThreadPoolExecutor` yourself with a bounded queue, named threads and a rejection policy.

```java
new ThreadPoolExecutor(
    4, 8,                                   // core and max threads
    60, TimeUnit.SECONDS,                   // idle time for extra threads
    new ArrayBlockingQueue<>(100),          // bounded queue
    r -> new Thread(r, "payments-worker"),  // named threads help debugging
    new ThreadPoolExecutor.CallerRunsPolicy());
```

### Q8. How does ThreadPoolExecutor handle a new task?

**Answer:**
1. Fewer than `core` threads running: start a new thread
2. Otherwise: put the task in the queue
3. Queue full and fewer than `max` threads: start an extra thread
4. Queue full and `max` reached: the **rejection policy** runs

Step 3 only happens when the queue is full. With an unbounded queue, `max` is never used.

### Q9. What are the rejection policies?

| Policy | Behaviour |
|---|---|
| `AbortPolicy` (default) | throws `RejectedExecutionException` |
| `CallerRunsPolicy` | the submitting thread runs the task itself (backpressure) |
| `DiscardPolicy` | drops the task silently |
| `DiscardOldestPolicy` | drops the oldest queued task, then retries |

Use the discard policies only when losing work is acceptable.

**Related:** in Spring Boot use `ThreadPoolTaskExecutor` (same settings). On Java 21+, virtual threads (`Executors.newVirtualThreadPerTaskExecutor()`) suit I/O-heavy work.

## 3. Complexity basics

### Q10. How do you calculate time complexity?

**Answer:** Ask how the work grows as the input size **n** grows. Rules:

1. Ignore constants: 3n and n - 1 are both O(n)
2. Keep only the biggest term: n² + n is O(n²)
3. Loops inside loops multiply, loops one after another add

| Pattern | Complexity |
|---|---|
| One pass through the input | O(n) |
| Loop inside a loop | O(n²) |
| Halve the problem each step (binary search) | O(log n) |
| Visit every node of a tree once | O(n) |

Space complexity is the **extra memory held at one time**. For recursion that's the call stack, O(h) where h is the tree height.

### Q11. DFS vs BFS on a tree: compare time and space.

| | Recursive DFS | Iterative BFS |
|---|---|---|
| Time | O(n) | O(n) |
| Space | O(h) | O(w), w = widest level |
| Balanced tree | O(log n) | up to O(n) |
| Skewed tree (a chain) | O(n), can overflow the stack | O(1) |

**Answer:** Time is the same. The trade-off is peak memory and stack safety. For a wide, shallow tree choose DFS. For a deep, narrow tree choose BFS (or iterative DFS with an explicit stack). If the output is needed level by level, BFS is the natural fit.

### Q12. DFS makes a million recursive calls on a wide tree. Is that a problem?

**Answer:** No. Total calls affect time, which is O(n) either way. `StackOverflowError` depends on how many calls are **active at the same time**, which is the root-to-current-node path, at most the height h. When a call returns, its frame is removed.

## 4. Java streams

### Q13. Explain the stream pipeline.

**Answer:** Source, then intermediate operations, then a terminal operation. Intermediate operations (`filter`, `map`, `sorted`, `distinct`) return a stream and are **lazy**. A terminal operation (`collect`, `reduce`, `forEach`, `count`) starts the work. A stream doesn't modify its source and can be used only once.

```java
nums.stream().filter(n -> n % 2 == 0).map(n -> n * n).reduce(0, Integer::sum);
```

### Q14. `map` vs `flatMap`?

**Answer:** `map` turns each element into one element. `flatMap` turns each element into a stream and flattens the results into one stream. It is the same idea as `thenApply` vs `thenCompose` in `CompletableFuture`.

```java
lines.stream().flatMap(s -> Arrays.stream(s.split(" "))).toList();   // all words, flat
```

### Q15. How does `groupingBy` work? What is a downstream collector?

**Answer:** `groupingBy(classifier)` builds a `Map<K, List<V>>`. A second argument (the **downstream collector**) decides what to do with each group.

```java
groupingBy(Employee::dept)                                                 // Map<String, List<Employee>>
groupingBy(Employee::dept, Collectors.averagingInt(Employee::salary))      // Map<String, Double>
groupingBy(Employee::dept, Collectors.counting())                          // Map<String, Long>
groupingBy(Employee::dept, Collectors.mapping(Employee::name, toList()))   // Map<String, List<String>>
groupingBy(Employee::dept, Collectors.maxBy(comparator))                   // Map<String, Optional<Employee>>
```

- `averagingInt` always returns `Double`
- The default map is a `HashMap`, so key order isn't guaranteed. Pass `TreeMap::new` as a supplier if order matters
- `Collectors.collectingAndThen(maxBy(...), Optional::get)` gives plain values instead of `Optional`

### Q16. `partitioningBy`, `joining` and `toMap`: what are they?

**Answer:**
- `partitioningBy(predicate)`: a map with exactly two keys, `true` and `false`
- `joining(", ")`: builds one string
- `toMap(keyFn, valueFn)`: builds a map, and throws `IllegalStateException` on duplicate keys unless you pass a merge function as a third argument

### Q17. How do you find the second highest salary with streams?

**Answer:**

```java
employees.stream()
    .map(Employee::salary)
    .distinct()                              // so ties don't break it
    .sorted(Comparator.reverseOrder())
    .skip(1)
    .findFirst();                            // Optional<Integer>
```

Without `distinct()`, two people tied for the top salary would make the "second highest" wrong.

### Q18. What is `Optional`, and how should you use it?

**Answer:** A container for a value that might be absent. Avoid calling `.get()` directly. Use `orElse`, `orElseThrow`, `map` or `ifPresent`. `max()`, `min()` and `findFirst()` return an `Optional` because the stream might be empty. `anyMatch`, `allMatch` and `noneMatch` return a `boolean` and **short-circuit**.

### Q19. `entrySet().stream()` on a map: what are the elements?

**Answer:** Each element is a `Map.Entry`, a key-value pair with `getKey()` and `getValue()`. After filtering entries you still have a `Stream<Map.Entry<K, V>>`. Use `.map(Map.Entry::getValue)` to get the values, or `.flatMap(e -> e.getValue().stream())` to get a flat list of the items inside the value lists.

### Q20. `toList()` vs `collect(Collectors.toList())`?

**Answer:** `toList()` needs Java 16+ and returns an **unmodifiable** list. `Collectors.toList()` works on older versions and returns a modifiable `ArrayList` (not guaranteed by the spec).

## 5. Spring IoC (intro)

### Q21. What are IoC and dependency injection?

**Answer:** Without Spring, a class creates its own dependencies (`new PaymentClient()`), which is tightly coupled and hard to test. With **Inversion of Control**, the Spring container creates the objects (**beans**) and hands them to you. Handing them over is **dependency injection**.

- `@Component`, `@Service`, `@Repository`, `@Controller` mark classes for component scanning
- `@SpringBootApplication` turns on component scanning for its package and below
- `@Bean` inside a `@Configuration` class registers objects you can't annotate
- Beans are **singletons** by default

**To cover next:** why constructor injection is preferred over `@Autowired` on a field (testing, immutability), then REST controllers.

---

# Part B: LeetCode problems and solution points

For each: write the code yourself first. These notes are the key points to check against afterwards.

## 104. Maximum Depth of Binary Tree

**Approach A: recursive DFS**
- Base case: `null` node has depth 0
- Recursive step: 1 plus the larger depth of the two subtrees
- Complexity: O(n) time, O(h) space (call stack)

**Approach B: iterative BFS**
- Use a queue and process one whole level per outer-loop pass
- Read `queue.size()` before the inner `for` loop, so you know how many nodes are on this level
- Increment `depth` **once per level, after the inner loop**, not once per node
- Complexity: O(n) time, O(w) space (widest level)

**Pitfalls:**
- Empty tree must return **0**, not 1
- Counting nodes that have children is not the same as counting levels (fails on a single node and on chains)
- Test on three trees: empty, single node, chain

## 226. Invert Binary Tree

**Approach A: recursive**
- Base case: `null` returns `null`
- Swap the left and right children at every node, then recurse into both children
- Swap before or after recursing both work: each node's swap only affects its own two children
- Complexity: O(n) time, O(h) space

**Approach B: iterative BFS**
- Queue the root, then poll a node, swap its children, queue its non-null children
- Complexity: O(n) time, O(w) space

**Pitfalls:**
- When testing recursively, check that the method calls **itself** (after a rename, the recursive calls can still point at the old method name)
- `ArrayDeque` rejects `null`, so null-check before adding

## 102. Binary Tree Level Order Traversal

**Approach: BFS with a queue**
- Return an empty list for a `null` root
- Per level: read `size = queue.size()`, loop `size` times, poll each node, add its value to a `level` list, queue its non-null children
- After the inner loop, add the `level` list to the result
- Complexity: O(n) time, O(w) extra space (the output itself is O(n))

**Pitfalls:**
- Forgetting the `size` snapshot mixes levels together
- Remove debug `println` before submitting

## 429. N-ary Tree Level Order Traversal

**Approach: same BFS as 102**
- Replace the "left and right" child checks with a loop over `node.children`
- Everything else is identical: queue, `size` snapshot, per-level list
- Complexity: O(n) time, O(w) space

**Key idea:** a binary tree is the special case of an n-ary tree with at most 2 children.

## 559. Maximum Depth of N-ary Tree

**Approach: recursive DFS**
- Base case: `null` returns 0
- Track the **maximum** depth over all children in a loop, then return 1 plus that maximum
- A leaf has an empty `children` list, so the loop doesn't run, the maximum stays 0, and the leaf returns 1. No special leaf check is needed
- Complexity: O(n) time, O(h) space

## Complexity summary for the tree set

| Problem | Time | Space |
|---|---|---|
| 104 (DFS) | O(n) | O(h) |
| 104 (BFS) | O(n) | O(w) |
| 226 (recursive) | O(n) | O(h) |
| 226 (BFS) | O(n) | O(w) |
| 102 | O(n) | O(w) + output O(n) |
| 429 | O(n) | O(w) |
| 559 | O(n) | O(h) |

## Next up

- 100. Same Tree
- 98. Validate Binary Search Tree (hint: inorder traversal of a BST is sorted)
- Spring Boot core: constructor injection, REST controllers
