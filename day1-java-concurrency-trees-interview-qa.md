# Day 1: Java Collections, Concurrency & Trees (Interview Q&A)

Interview-ready answers for the topics covered on Day 1 of the job-switch prep plan.
Each answer is written to be said out loud in 20-40 seconds, with extra detail below for follow-ups.

## Contents

1. [HashMap and collections](#1-hashmap-and-collections)
2. [Java concurrency](#2-java-concurrency)
3. [Recursion and trees (DSA)](#3-recursion-and-trees-dsa)
4. [Quick self-check](#4-quick-self-check)
5. [Practice problems (next)](#5-practice-problems-next)

---

## 1. HashMap and collections

### Q1. How does HashMap work internally?

**Answer:** HashMap is an array of buckets. On `put(key, value)` it computes the key's hash, finds the bucket index with `hash & (capacity - 1)`, and stores the entry there. If the bucket already has entries (a collision), it walks them using `equals()`: it replaces the value on a match, otherwise it appends a new node. When the number of entries passes `capacity * 0.75`, the table doubles and entries are rehashed.

**Follow-up detail:**
- Lookup is O(1) on average, and O(log n) worst case in Java 8+ because of treeification (see Q3).
- Capacity is always a power of two, which is why the index can be computed with a bit mask.

### Q2. What are HashMap's default capacity and load factor?

**Answer:** Default initial capacity is **16** and default load factor is **0.75**. With the defaults, the map resizes (doubles) after **12** entries.

### Q3. What happens when many keys land in the same bucket?

**Answer:** In Java 8+, once a bucket's linked list reaches **8** nodes (and table capacity is at least **64**), it is converted into a **red-black tree**. This cuts worst-case lookup in that bucket from O(n) to O(log n). It converts back to a list when the bucket shrinks to **6** or fewer nodes.

### Q4. What is the equals/hashCode contract, and why does it matter for HashMap?

**Answer:** If two objects are equal according to `equals()`, they **must** return the same `hashCode()`. If not, equal keys can land in different buckets and `get()` will fail to find a key that was `put()`. The reverse is not required: two different objects may share a hash code (a collision).

**Follow-up detail:** If you override `equals()`, always override `hashCode()`. Keys should be effectively immutable, because changing a key's fields after insertion changes its hash and "loses" the entry.

### Q5. Does HashMap allow null keys and values?

**Answer:** `HashMap` allows **one null key** (stored in bucket 0) and any number of null values. `Hashtable` and `ConcurrentHashMap` throw `NullPointerException` for null keys or values.

**Why ConcurrentHashMap forbids nulls:** In a concurrent map, `get(k) == null` cannot reliably distinguish "key absent" from "key mapped to null", and that ambiguity is unsafe under concurrent access.

### Q6. How does ConcurrentHashMap (Java 8+) achieve thread safety?

**Answer:** It uses **CAS (compare-and-swap)** to insert into an empty bucket, and `synchronized` on only the **first node of a bucket** when the bucket is non-empty. Reads are mostly lock-free. Java 7 used segment locks, and Java 8 removed them in favor of this finer-grained approach.

---

## 2. Java concurrency

### Q7. What do threads share, and what does each thread have of its own?

**Answer:** Threads in the same process **share the heap** (objects, static variables). Each thread has its **own stack** (local variables and method call frames). So local variables are naturally thread-safe, and shared mutable state on the heap is where problems occur.

### Q8. What is a race condition? Why is `count++` not thread-safe?

**Answer:** `count++` is not atomic. It is three steps: **read** the value, **add 1**, **write** it back. If two threads both read 5 before either writes, both compute 6 and both write 6. Two increments happened but the value went up by only one. This is a **lost update**, a type of race condition.

**Fixes:** `synchronized`, a `Lock`, or `AtomicInteger`.

### Q9. What does `synchronized` do?

**Answer:** It acquires a **lock on an object** (its monitor). Only one thread can hold that lock at a time, and others wait. This makes the protected code run as one unit (**atomicity**), and it also guarantees **visibility**: changes made by one thread are seen by the next thread that takes the same lock.

**Follow-up detail:**
- A synchronized **instance method** locks on `this`.
- A synchronized **static method** locks on the `Class` object.
- A synchronized block locks on whatever object you name: `synchronized (lock) { ... }`.

### Q10. If thread A is inside a synchronized method of object X, can thread B call another synchronized method on the same X at the same time?

**Answer:** No. The lock is on the **object**, not the method, so all synchronized instance methods of X share one lock, and B waits. Two threads calling synchronized methods on **different** objects do not block each other.

**Follow-up details:**
- **Non-synchronized** methods on X can still run concurrently, since they never ask for the lock.
- The lock is **reentrant**: a thread holding the lock can enter other synchronized methods on the same object. Without this, a synchronized method calling another synchronized method would deadlock itself.

### Q11. What does `volatile` do? Does it make `count++` thread-safe?

**Answer:** `volatile` guarantees **visibility**: every read sees the latest write by any thread, because the value is not cached per-thread. It does **not** guarantee **atomicity**, so `volatile int count; count++` from two threads is still unsafe (both can read 5 and write 6).

**Typical use:** a stop flag, e.g. `volatile boolean running`, that one thread sets and another reads.

### Q12. Compare `volatile`, `synchronized` and `AtomicInteger`.

| | Visibility | Atomicity | Blocks other threads? |
|---|---|---|---|
| `volatile` | Yes | No | No |
| `synchronized` | Yes | Yes (for the whole block) | Yes |
| `AtomicInteger` | Yes | Yes (single operations) | No (retries on conflict) |

### Q13. How does `AtomicInteger` work? Why is it faster than `synchronized` for a counter?

**Answer:** It uses **CAS (compare-and-swap)**, a CPU instruction that says "set the value to the new value only if it is still the expected value." If another thread changed it in between, the CAS fails and the thread **retries**. No thread blocks, so it is usually faster than `synchronized` for simple counters under low to moderate contention.

**Follow-up detail:** Under very heavy contention, constant retries add up, and a lock or `LongAdder` can perform better.

```java
AtomicInteger count = new AtomicInteger(0);
count.incrementAndGet();   // atomic, thread-safe
```

### Q14. What is a deadlock? How do you prevent it?

**Answer:** A deadlock is when two or more threads each hold a lock that another needs, so all wait forever. Example: thread A holds `lock1` and wants `lock2`, while thread B holds `lock2` and wants `lock1`.

**Prevention:**
- Acquire locks in a **consistent global order** (both threads take `lock1` first, then `lock2`). This removes the circular wait.
- Use `tryLock()` with a timeout (`ReentrantLock`): if the second lock isn't available in time, release the first and retry.
- Avoid nested locks and keep locked sections small.

### Q15. Why use a thread pool instead of creating a new thread per task?

**Answer:** Creating threads is expensive, and thousands of threads can exhaust memory or crash the app. A thread pool keeps a **fixed set of worker threads** and reuses them, with extra tasks waiting in a **queue**. It is the same idea as a database connection pool.

```java
ExecutorService pool = Executors.newFixedThreadPool(4);
Future<Integer> result = pool.submit(() -> 2 + 3);
int value = result.get();
pool.shutdown();
```

**Follow-up details:**
- `newFixedThreadPool` uses an **unbounded queue**, so a flood of tasks can use a lot of memory. Production code often builds a `ThreadPoolExecutor` with a bounded queue.
- Sizing rule of thumb: CPU-bound work uses about the number of cores, and I/O-bound work (DB, HTTP) can use more threads since they spend time waiting.
- Always call `shutdown()`, or the app may not exit.

### Q16. What is the difference between `Runnable` and `Callable`?

**Answer:** `Runnable.run()` returns nothing and cannot throw checked exceptions. `Callable.call()` returns a result and can throw checked exceptions. Submitting a `Callable` to an executor gives you a `Future`.

```java
void run();                      // Runnable
V call() throws Exception;       // Callable
```

### Q17. What does `future.get()` do?

**Answer:** It **blocks the calling thread** until the task finishes, then returns the result or throws.

**Follow-up details:**
- If the task threw an exception, `get()` throws **`ExecutionException`**, and `getCause()` gives the original.
- `get(timeout, unit)` throws `TimeoutException` if it takes too long. Prefer it so one slow task can't hang your thread.
- It can throw `InterruptedException` if the waiting thread is interrupted.

### Q18. How is `CompletableFuture` better than `Future`?

**Answer:** `Future.get()` blocks. `CompletableFuture` is **non-blocking and composable**: you chain steps that run when the previous one finishes, combine several async tasks, and handle errors in the chain.

```java
CompletableFuture.supplyAsync(() -> fetchUser(id))
    .thenApply(user -> user.getName())
    .thenCombine(fetchOrdersAsync(id),
                 (name, orders) -> name + ": " + orders.size())
    .exceptionally(ex -> "unknown")
    .thenAccept(System.out::println);
```

| Method | Purpose |
|---|---|
| `supplyAsync` | Start a task that returns a value |
| `thenApply` | Transform the result (like `map`) |
| `thenCompose` | Chain another async call (like `flatMap`) |
| `thenCombine` | Join two independent tasks |
| `allOf` | Wait for many tasks |
| `exceptionally` / `handle` | Handle errors |

### Q19. What is the difference between `thenApply` and `thenCompose`?

**Answer:** `thenApply` takes a plain function and transforms the result, like `map`. `thenCompose` takes a function that returns another `CompletableFuture` and **flattens** it, like `flatMap`. With `thenApply` on an async function you would end up with a nested `CompletableFuture<CompletableFuture<T>>`.

**Follow-up detail:** By default `supplyAsync` runs on the shared `ForkJoinPool.commonPool()`. For blocking I/O, pass your own executor so you don't starve the common pool.

**If you know JavaScript promises:** `supplyAsync` ~ `new Promise`, `thenApply` ~ `.then`, `exceptionally` ~ `.catch`, `allOf` ~ `Promise.all`.

---

## 3. Recursion and trees (DSA)

### Q20. What are the two parts every recursive function needs? What happens without one?

**Answer:** A **base case** that stops the recursion, and a **recursive step** that moves toward the base case. Without a base case, the function recurses forever, each call adds a frame to the thread's stack, and Java throws **`StackOverflowError`**.

```java
int sum(int n) {
    if (n == 0) return 0;      // base case
    return n + sum(n - 1);     // recursive step
}
```

### Q21. What is a binary tree and a BST? Key terms?

**Answer:** A binary tree is made of nodes, each with a value and at most two children. A **BST** (binary search tree) keeps everything in the left subtree smaller than the node and everything in the right subtree larger.

```java
class TreeNode {
    int val;
    TreeNode left, right;
}
```

- **Root:** top node. **Leaf:** node with no children.
- **Height/depth:** number of levels.
- A tree is **recursive**: each child is the root of a smaller tree. Most tree problems are "solve for `null`, then combine the left and right answers."

### Q22. Find the maximum depth of a binary tree.

**Answer:**

```java
int maxDepth(TreeNode root) {
    if (root == null) return 0;                            // base case
    return 1 + Math.max(maxDepth(root.left),
                        maxDepth(root.right));             // recursive step
}
```

**How to trace it:** go down until each call hits a base case, then come back up computing `1 + max(left, right)`.

Example: root `1`, left child `2`, no right child.
- `maxDepth(2) = 1 + max(maxDepth(null), maxDepth(null)) = 1 + max(0, 0) = 1`
- `maxDepth(1) = 1 + max(maxDepth(2), maxDepth(null)) = 1 + max(1, 0) = 2`

**Complexity:** O(n) time (visits every node). O(h) space for the recursion stack, where h is the tree height (O(log n) balanced, O(n) in the worst skewed case).

### Q23. Explain preorder, inorder and postorder traversal.

**Answer:** All three are DFS. The name says **where the node is processed** relative to its children.

```java
void inorder(TreeNode node) {
    if (node == null) return;
    inorder(node.left);
    System.out.print(node.val + " ");   // processed between children
    inorder(node.right);
}
```

| Order | Sequence |
|---|---|
| Preorder | node, left, right |
| Inorder | left, node, right |
| Postorder | left, right, node |

Example tree: root `2`, left `1`, right `3`.
- Preorder: `2 1 3`
- Inorder: `1 2 3`
- Postorder: `1 3 2`

**Key fact:** inorder traversal of a BST visits nodes in **ascending order**. Use it to validate a BST or find the kth smallest element.

### Q24. How do you do a level-order (BFS) traversal?

**Answer:** Use a **queue**. Add the root, then repeatedly process all nodes currently in the queue (one level), adding each node's children for the next level.

```java
List<List<Integer>> levelOrder(TreeNode root) {
    List<List<Integer>> result = new ArrayList<>();
    if (root == null) return result;
    Queue<TreeNode> queue = new LinkedList<>();
    queue.add(root);
    while (!queue.isEmpty()) {
        int size = queue.size();               // nodes on this level
        List<Integer> level = new ArrayList<>();
        for (int i = 0; i < size; i++) {
            TreeNode node = queue.poll();
            level.add(node.val);
            if (node.left != null) queue.add(node.left);
            if (node.right != null) queue.add(node.right);
        }
        result.add(level);
    }
    return result;
}
```

Example: root `3`, left `9`, right `20` (with children `15` and `7`) gives `[[3], [9, 20], [15, 7]]`.

**Complexity:** O(n) time, O(w) space, where w is the maximum width of the tree.

### Q25. Why does DFS use recursion (a stack) while BFS uses a queue?

**Answer:** DFS always continues with the **most recently discovered** node (go deep, then backtrack). That is **last in, first out**, which is what the call stack gives you for free. BFS must finish all nodes at one level before the next, so it processes nodes **in the order they were discovered**. That is **first in, first out**, which is a queue.

**One-liner:** "DFS is LIFO, so recursion or an explicit stack. BFS is FIFO, so a queue."

---

## 4. Quick self-check

Answer these out loud, without looking:

- [ ] Walk through what happens on `HashMap.put()`, including resize and treeification.
- [ ] State the equals/hashCode contract and why it matters.
- [ ] Explain a lost update with `count++`, and three ways to fix it.
- [ ] Explain `synchronized` on the same object versus different objects.
- [ ] Say what `volatile` guarantees and what it does not.
- [ ] Explain CAS and why `AtomicInteger` doesn't block.
- [ ] Describe a deadlock and how to prevent it.
- [ ] Explain why thread pools exist (connection-pool analogy).
- [ ] Compare `Runnable`/`Callable`, and `Future`/`CompletableFuture`.
- [ ] Explain `thenApply` versus `thenCompose`.
- [ ] Write `maxDepth` and trace it by hand.
- [ ] Give the output of preorder, inorder and postorder for a small tree.
- [ ] Explain why BFS uses a queue and DFS uses a stack.

---

## 5. Practice problems (next)

LeetCode, attempt each yourself before looking at a solution:

1. **104. Maximum Depth of Binary Tree**
2. **226. Invert Binary Tree**
3. **102. Binary Tree Level Order Traversal**
4. **100. Same Tree** (after the three above)
5. **98. Validate Binary Search Tree** (use the inorder fact)

Also still to cover: `ReentrantLock`, more concurrency interview questions, Java streams, Spring Boot core.
