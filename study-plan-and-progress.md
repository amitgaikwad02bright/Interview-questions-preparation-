# Study Plan & Progress (paste this at the start of a new chat)

Last updated: end of Day 5 (Fri 11 Dec 2026). Update the "Progress" and "Next" sections at the end of each day.

## Context
- Senior React developer, 15+ years, enterprise payments app (CHAPS, SEPA, ISO 20022). Pune, India
- On furlough **5-23 Dec 2026**, preparing for a job switch. Target: any role where I'm hireable
- Goals: strong front-end interviews and coding challenges, **Java + Spring Boot + AWS** to interview level (add Java and AI to CV), AI engineering (CCAF and Gemini certificates, multi-agent pharma pipeline, MCP server), LeetCode DSA
- Notes repo: https://github.com/amitgaikwad02bright/Interview-questions-preparation-

## How I like to learn (please follow)
- **Basics first, then the interview angle.** I explain in my own words, then you correct and add detail
- Teach concepts with a small example, then ask me 1-2 questions. Don't give full LeetCode solutions, give hints and review my code
- Every LeetCode problem: I state **time and space complexity** with reasons
- Front-end rounds are **45 minutes, timed**: crude version with all requirements by minute 30, polish last
- Keep replies **short** unless I ask for a full review. Save each day's Q&A and tips as an `.md` file for GitHub

## Daily order
1. Front-end timed round, 2. Spring Boot / Java, 3. LeetCode, 4. AI recap (if time)
(Day 5 I did LeetCode first. Order is flexible.)

## Progress

| Day | Done |
|---|---|
| 1 (7 Dec) | HashMap internals, concurrency basics (race, `synchronized`, `volatile`, atomics, deadlock, thread pools, `Future`/`CompletableFuture`), recursion, tree basics, DFS/BFS |
| 2 (8 Dec) | `ReentrantLock`/`Condition`, `ThreadPoolExecutor`, complexity basics, Java streams, Spring IoC intro. LeetCode 104 (DFS and BFS), 226 (both ways), 102, plus n-ary 429/559. FE: autocomplete round (5 passes, final file `AutoComplete.tsx`) |
| 3 (9 Dec) | Spring Boot core: DI, controllers, error handling (`@RestControllerAdvice`), JPA and `BigDecimal`, auto-configuration. LeetCode 100 and 98 solved. AI recap: agent loop, tool use, MCP, structured output, evals, multi-agent, context management |
| 4 (10 Dec) | FE: infinite scroll round (ref-based guard, `IntersectionObserver`, re-observe fix). Spring Boot testing (`@WebMvcTest`, `@MockitoBean`, `@DataJpaTest`). Spring Security and JWT (signing, revocation, 401 vs 403, CSRF) |
| 5 (11 Dec) | LeetCode 235 (LCA of BST, recursive and iterative `O(1)` space) and 543 (Diameter of Binary Tree: brute force `O(n²)`, then single-pass `O(n)`; pattern "return one thing, record another"). Spring Security: 401/403/404 and ID enumeration, `AuthenticationEntryPoint` vs `AccessDeniedHandler`, why `@RestControllerAdvice` misses filter errors, `@PreAuthorize` vs owner-scoped query (use both), username via method parameter, `ThreadLocal` and async. FE: sortable data table (three-state sort, single state object, `<button>` in `<th>`, `NaN` comparator risk, virtualization for 100k rows) |

Notes files in the repo: `day1-java-concurrency-trees-interview-qa.md`, `day2-java-streams-locks-leetcode-notes.md`, `day3-spring-boot-core-leetcode-notes.md`, `day3-ai-agents-mcp-recap-qa.md`, `day4-infinite-scroll-spring-testing-security-notes.md`, `day5-leetcode-235-543-spring-security-sorting-table-notes.md`, `AutoComplete.tsx`.

## Known gaps and open items
- **AWS not started yet** (IAM, EC2, S3, Lambda, API Gateway, RDS, SQS/SNS, CloudWatch, VPC basics)
- **LeetCode 124** (Binary Tree Maximum Path Sum): same pattern as 543, do later
- Sortable table: two small TypeScript fixes still to apply (click handler param `keyof Row`, `compareValues` `dataType: SortType`)
- Spring Security: write the custom JSON 401/403 handlers in real code, and an `@PreAuthorize` ownership bean with a test
- Infinite scroll: optional browser check for the "one page loaded too early" timing issue
- Arrays and hashmap LeetCode patterns (Two Sum, Group Anagrams, sliding window), then graphs, heaps, intro DP
- CV: add Java/Spring/AWS and AI; make two versions (React/front-end and AI full-stack)

## Next (suggested, adjust as needed)
- **Day 6 (12 Dec):** choose AWS basics (IAM, EC2, S3) or one more timed FE round; arrays/hashmap LeetCode (Two Sum, Group Anagrams)
- **13 Dec:** arrays/hashmap and sliding window, CV drafts, start applying
- **14-18 Dec:** AWS basics, deploy a small Spring Boot payments-style API, more LeetCode (graphs, heaps, DP intro), front-end system design
- **19-23 Dec:** mock interviews (FE round, Java/Spring round, system design), AI project with a React UI on GitHub, 2-minute pharma pipeline walkthrough, apply widely, referrals first

## Starter prompt for a new chat
> Continuing my interview prep (furlough 5-23 Dec). I'm pasting my plan and progress file. Today is Day 6. Follow "How I like to learn". Keep replies short.
