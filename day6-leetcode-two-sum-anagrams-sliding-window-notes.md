# Day 6 (14 Dec 2026): LeetCode Notes

Problems: **LC 1, LC 167, LC 49, LC 242, LC 3**
Patterns: hashmap lookup, two pointers, frequency array, sliding window.

---

## Quick cheat sheet (read this first)

| Problem | Pattern | One-line trick | Time | Space |
|---|---|---|---|---|
| **1** Two Sum | HashMap `value -> index` | Check the map **before** inserting | O(n) | O(n) |
| **167** Two Sum II (sorted) | Two pointers | Too big: `right--`. Too small: `left++` | O(n) | O(1) |
| **49** Group Anagrams | Map with a **lossless key** | Key = sorted string, or 26 counts joined with `#` | O(n·k log k) sorted / O(n·k) counts | O(n·k) |
| **242** Valid Anagram | Frequency array "balance sheet" | `s` adds, `t` subtracts, all slots must be 0 | O(n) | O(1) |
| **3** Longest Substring Without Repeating | Sliding window | Window mirrored by a Set, or `lastSeen[]` + `Math.max` | O(n) | O(min(n, alphabet)) |

### Rules to remember

1. A **key must be equal if and only if** the items are equivalent. A sum of letters is lossy (`"ac"` and `"c"` both give 2).
2. A **separator is needed only when joining variable-width pieces** (`1` vs `11`). Single `char`s need none.
3. **A single loop does not mean O(n).** Count the work inside the loop (`substring`, `indexOf`, `contains` on a list are all O(window)).
4. Sliding window is O(n) only if **each step is O(1)**: each element enters once and leaves at most once.
5. For a **bounded alphabet** (a-z, ASCII, digits) use an array index instead of a HashMap.
6. In the `lastSeen` variant, `left` must **never move backward**, so use `Math.max`.

---

## LC 1: Two Sum

**Problem:** return the indices of two numbers that add up to `target`. Exactly one solution.

**Remember**
- Brute force: nested loops, O(n²) time, O(1) space.
- Optimal: one pass with `HashMap<value, index>`. For each `nums[i]` ask "have I already seen `target - nums[i]`?"
- **Check first, then insert.** For `[3, 3]`, inserting first would match an element with itself.
- Why O(n): one pass, each `get`/`put` is O(1) on average. (Not "because the pair is at the end", that is just the worst case of the same pass.)

```java
public int[] twoSum(int[] nums, int target) {
    Map<Integer, Integer> seen = new HashMap<>();
    for (int i = 0; i < nums.length; i++) {
        Integer j = seen.get(target - nums[i]);
        if (j != null) return new int[] { j, i };
        seen.put(nums[i], i);
    }
    return new int[0];
}
```

---

## LC 167: Two Sum II (sorted array, 1-indexed)

**Remember**
- Sorted + O(1) extra space means **two pointers**, not a hashmap.
- **Why discarding is safe:** if `numbers[left] + numbers[right]` is too big, then `numbers[right]` is too big even with the *smallest* remaining partner, so it can never be in a valid pair. Same logic for `left++`.
- Loop condition is **`left < right`**, not `<=` (otherwise an element pairs with itself).
- Return `left + 1, right + 1` (1-indexed).
- LC 1 vs sorting: sorting costs O(n log n) and loses original indices (you would need index/value pairs, O(n) space). Hashmap wins for LC 1. Sorting + two pointers is standard for **3Sum (LC 15)**, which asks for values, not indices.

```java
public int[] twoSumSorted(int[] numbers, int target) {
    int left = 0, right = numbers.length - 1;
    while (left < right) {
        int sum = numbers[left] + numbers[right];
        if (sum == target) return new int[] { left + 1, right + 1 };
        else if (sum < target) left++;
        else right--;
    }
    return new int[0];
}
```

---

## LC 49: Group Anagrams

**Remember**
- Anagrams must map to the **same key**, non-anagrams to **different keys**.
- **My failed attempt:** key = sum of letter positions. `["ac","c"]` collided (0+2 = 2). Sum is **lossy**: it only works in one direction.
- Two valid keys:
  1. **Sorted string**: O(k log k) per word. Simplest, fine for k ≤ 100. No separator needed.
  2. **Count array `int[26]` joined with `#`**: O(k) per word.
- The `#` is needed for counts because `1,11` and `11,1` both become `"111"` without it.
- A count array cannot be a HashMap key directly (arrays use identity `equals`/`hashCode`), so convert it to a String.
- Skipping zero slots is fine **only if you write the letter next to the count** (`a1e1t1`). Otherwise `"abc"` and `"xyz"` collide.
- Unicode: use a `HashMap<Character,Integer>` count or the sorted key.
- Return `new ArrayList<>(map.values())`, group with `computeIfAbsent(key, k -> new ArrayList<>()).add(s)`.

**Sorted key (simplest)**
```java
public List<List<String>> groupAnagrams(String[] strs) {
    Map<String, List<String>> map = new HashMap<>();
    for (String s : strs) {
        char[] arr = s.toCharArray();
        Arrays.sort(arr);
        map.computeIfAbsent(new String(arr), k -> new ArrayList<>()).add(s);
    }
    return new ArrayList<>(map.values());
}
```
Time O(n · k log k), space O(n · k).

**Count key (optimization)**
```java
public List<List<String>> groupAnagrams(String[] strs) {
    Map<String, List<String>> map = new HashMap<>();
    for (String s : strs) {
        int[] count = new int[26];
        for (char c : s.toCharArray()) count[c - 'a']++;

        StringBuilder sb = new StringBuilder();
        for (int n : count) sb.append(n).append('#');

        map.computeIfAbsent(sb.toString(), k -> new ArrayList<>()).add(s);
    }
    return new ArrayList<>(map.values());
}
```
Time O(n · (k + 26)) = O(n · k), space O(n · k).

---

## LC 242: Valid Anagram

**Remember**
- **Balance sheet:** one `int[26]`. `s` adds 1 per letter, `t` subtracts 1. Anagrams cancel out, so every slot ends at 0.
- **Length check first.** Different lengths can never be anagrams. It also makes the single combined loop safe.
- My first version built two keys and compared them. Correct, but heavier (two arrays, two strings).
- Unicode follow-up: replace the array with a `HashMap<Character,Integer>`.
- Interview: present the balance-sheet version first, mention O(n) time and O(1) space.

```java
public boolean isAnagram(String s, String t) {
    if (s.length() != t.length()) return false;

    int[] count = new int[26];
    for (int i = 0; i < s.length(); i++) {
        count[s.charAt(i) - 'a']++;
        count[t.charAt(i) - 'a']--;
    }
    for (int n : count) {
        if (n != 0) return false;
    }
    return true;
}
```

### Frequency array pattern (when to use it)
- Use when the **alphabet is small and fixed** (a-z, ASCII, digits) and you care about **how many times** things appear, not their order.
- Signals in the problem: *anagram, permutation, frequency, count, ransom note, can be formed from*.
- Do **not** use for unbounded ranges (Unicode, arbitrary ints). Use a HashMap.
- Related problems: **242, 383** Ransom Note, **387** First Unique Character, **438** Find All Anagrams, **567** Permutation in String, **49**.

---

## LC 3: Longest Substring Without Repeating Characters

**Remember**
- Substring = **contiguous** (not a subsequence).
- Window `[left, right]` always has no duplicates. Move `right` forward; if `s[right]` is already in the window, shrink from the left.
- **My first attempt** used `substring` + `indexOf` inside the loop. Logic was right, but each step is O(window), so total is **O(n²)**. A single loop is not automatically O(n).
- Fix: keep a structure that **mirrors the window** (`HashSet` or array), updated every time `left` or `right` moves.
- Order each step: shrink while duplicate, add, update max, advance.
- Why O(n): `left` and `right` only move forward, so each character is added once and removed at most once (about 2n operations).
- Space is `O(min(n, alphabet))`, not "just left, right, max": the set or array counts.

**Version 1: HashSet + inner while (easier to explain)**
```java
public int lengthOfLongestSubstring(String s) {
    Set<Character> window = new HashSet<>();
    int left = 0, max = 0;
    for (int right = 0; right < s.length(); right++) {
        char c = s.charAt(right);
        while (window.contains(c)) {
            window.remove(s.charAt(left));
            left++;
        }
        window.add(c);
        max = Math.max(max, right - left + 1);
    }
    return max;
}
```

**Version 2: last-seen index + jump (optimization)**
```java
public int lengthOfLongestSubstring(String s) {
    int[] lastSeen = new int[128];
    Arrays.fill(lastSeen, -1);          // -1 = never seen (0 would be ambiguous)
    int left = 0, max = 0;
    for (int right = 0; right < s.length(); right++) {
        char c = s.charAt(right);
        left = Math.max(left, lastSeen[c] + 1);   // never move left backward
        lastSeen[c] = right;
        max = Math.max(max, right - left + 1);
    }
    return max;
}
```

**Why `Math.max` is needed: trace `"abba"`**
```
r=0 'a'  left=max(0, -1+1)=0   lastSeen[a]=0   len 1
r=1 'b'  left=max(0, -1+1)=0   lastSeen[b]=1   len 2
r=2 'b'  left=max(0,  1+1)=2   lastSeen[b]=2   len 1
r=3 'a'  left=max(2,  0+1)=2   lastSeen[a]=3   len 2
```
Without `Math.max`, `left` would go back to 1 at `r=3`, and the window `"bba"` contains a repeated `b`. The old `a` is already outside the window, so it must be ignored.

**Initialization:** `-1` means "never seen" with rule `lastSeen[c] + 1`. Alternative: leave at 0 and store `index + 1`.

**Name it `lastSeen`, not `freqArray`**: it stores an index, not a count.

| Version | Time | Notes |
|---|---|---|
| `substring` / `indexOf` | O(n²) | rebuilds the window each step |
| `HashSet` + inner `while` | O(n), about 2n steps | clear, easy to explain |
| `lastSeen[]` + jump | O(n), about n steps | fastest, needs `Math.max` |

**Interview tip:** present the HashSet version first, then offer `lastSeen` as the optimization and mention `"abba"` yourself.

### Sliding window template
1. Two pointers that only move **forward**.
2. A structure that **mirrors the window**.
3. A condition that tells you **when to shrink**.
4. Result: O(n), because each element enters and leaves at most once.

---

## Small habits to fix (from code reviews today)
- Use `char c`, not `Character c`.
- Use a `for` loop when a pointer always advances by one.
- Remove leftover `continue` or comments from earlier versions.
- Name variables by what they hold (`lastSeen`, `getAnagramKey`).
- State time **and** space, with the reason, out loud.

## Next LeetCode
- **438** Find All Anagrams in a String and **567** Permutation in String (frequency array + fixed-size window)
- **124** Binary Tree Maximum Path Sum (same pattern as 543)
- Then graphs, heaps, intro DP
