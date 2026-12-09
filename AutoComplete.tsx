/**
 * AutoComplete.tsx: React machine-coding round, final version with notes.
 *
 * PROBLEM (45-minute round)
 *   A search box that shows suggestions while typing.
 *   1. Input + dropdown of matching results
 *   2. Debounce the search by 300 ms (own useDebounce hook)
 *   3. Fake async API (400 ms delay)
 *   4. Loading, empty ("No results") and error states
 *   5. Stale-response fix: a slow "ab" must never overwrite a fast "abc"
 *   6. Keyboard: ArrowUp/ArrowDown (wrap), Enter selects, Escape closes
 *   7. Clicking a result fills the input and closes the dropdown
 *   Stretch: cache per query, scroll active item into view, ARIA roles.
 *
 * HOW TO RUN
 *   npm create vite@latest autocomplete -- --template react-ts
 *   Copy this file into src/, then in App.tsx: <AutoComplete />
 *
 * BUGS FOUND WHILE BUILDING (the interview talking points)
 *   1. A debounce timer kept in a plain variable is recreated on every render,
 *      so clearTimeout clears nothing. Keep the timer in useRef.
 *   2. Last response to ARRIVE wins unless you guard against it. Abort the
 *      previous request (AbortController) and ignore aborted results.
 *   3. "No results" must only show after a search FINISHED. A status union
 *      ('idle' | 'loading' | 'success' | 'error') beats loose strings.
 *   4. Clearing the input must cancel the pending timer AND the in-flight request.
 *   5. After selecting, cancel the timer and request, or a late response
 *      repopulates the dropdown.
 *   6. Key handlers must do nothing when there is nothing to act on, except
 *      Escape, which should always cancel.
 *   7. Reset activeIndex whenever the list changes, or it can point at a row
 *      the user never chose.
 *   8. A cache hit must still abort any in-flight request, or the slow
 *      request overwrites the cached answer.
 *
 * TIME BUDGET FOR THE REAL ROUND
 *   0-5 plan | 5-20 input + API + list + debounce | 20-30 states + click
 *   30-40 keyboard | 40-45 stale-response fix + edge cases.
 *   Get everything working crudely first, polish last, and say out loud
 *   what you would improve.
 */

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type CSSProperties,
  type KeyboardEvent,
} from "react";

/* ------------------------------------------------------------------ */
/* Config and fake API                                                 */
/* ------------------------------------------------------------------ */

const DEBOUNCE_MS = 300; // spec: 300 ms
const API_DELAY_MS = 400; // simulated network latency

const COUNTRIES = ["India", "UK", "USA", "Japan", "Iran", "Indonesia"];

type SearchStatus = "idle" | "loading" | "success" | "error";

/**
 * Fake backend. Resolves after API_DELAY_MS with prefix matches.
 * - Type "err" to force a failure and see the error state.
 * - Honours the AbortSignal: if the caller aborts, the timer is cleared
 *   and the promise rejects with an AbortError (like real fetch does).
 */
function searchApi(query: string, signal: AbortSignal): Promise<string[]> {
  return new Promise((resolve, reject) => {
    // Already aborted before we even started: reject straight away.
    if (signal.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }

    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort); // avoid leaking the listener
      if (query.toLowerCase() === "err") {
        reject(new Error("Forced API failure")); // async rejection, like a real API
        return;
      }
      const q = query.toLowerCase();
      resolve(COUNTRIES.filter((c) => c.toLowerCase().startsWith(q)));
    }, API_DELAY_MS);

    // If aborted while waiting, cancel the timer and reject.
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

/* ------------------------------------------------------------------ */
/* useDebounce                                                         */
/* ------------------------------------------------------------------ */

/**
 * Returns { schedule, cancel }. schedule(value) runs `callback(value)` after
 * `delay` ms of quiet; calling it again before then restarts the wait.
 *
 * Why refs: variables inside a hook are recreated on every render, but a
 * ref keeps the SAME object between renders without causing a re-render.
 */
function useDebounce(callback: (value: string) => void, delay: number) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Always call the LATEST callback. Without this, the timer could run a
  // stale copy that closed over old state (the "stale closure" problem).
  const callbackRef = useRef(callback);
  useEffect(() => {
    callbackRef.current = callback;
  }, [callback]);

  const cancel = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const schedule = useCallback(
    (value: string) => {
      cancel(); // restart the wait on every keystroke
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        callbackRef.current(value);
      }, delay);
    },
    [cancel, delay]
  );

  // Unmount cleanup: a pending timer must not fire after the component is gone.
  useEffect(() => cancel, [cancel]);

  return { schedule, cancel };
}

/* ------------------------------------------------------------------ */
/* Component                                                           */
/* ------------------------------------------------------------------ */

export default function AutoComplete() {
  const [query, setQuery] = useState(""); // what the input shows
  const [options, setOptions] = useState<string[]>([]);
  const [status, setStatus] = useState<SearchStatus>("idle");
  const [activeIndex, setActiveIndex] = useState(-1); // -1 = nothing highlighted

  // The in-flight request's controller. A ref, because changing it must not re-render.
  const controllerRef = useRef<AbortController | null>(null);
  // Query -> results cache (stretch). Also a ref: it is not UI state.
  const cacheRef = useRef<Map<string, string[]>>(new Map());

  // Unique ids so aria-* attributes can point at the list and options.
  const listId = useId();
  const optionId = (i: number) => `${listId}-option-${i}`;

  /** Abort whatever request is currently running, if any. */
  const abortInFlight = () => {
    controllerRef.current?.abort();
    controllerRef.current = null;
  };

  /**
   * Runs after the debounce delay. This is the ONLY place that starts a request.
   * The first thing it does is abort the previous request, so only the latest
   * query can ever update state. That is the stale-response fix.
   */
  const runSearch = async (q: string) => {
    abortInFlight(); // must come BEFORE the cache check (see bug 8 in the header)

    const key = q.toLowerCase();
    const cached = cacheRef.current.get(key);
    if (cached) {
      setOptions(cached);
      setActiveIndex(-1);
      setStatus("success");
      return;
    }

    const controller = new AbortController();
    controllerRef.current = controller;

    setStatus("loading");
    setOptions([]);
    setActiveIndex(-1);

    try {
      const results = await searchApi(q, controller.signal);
      if (controller.signal.aborted) return; // a newer search took over
      cacheRef.current.set(key, results);
      setOptions(results);
      setStatus("success");
    } catch {
      // An abort is expected, not an error. Only real failures show the error state.
      if (!controller.signal.aborted) setStatus("error");
    }
  };

  const { schedule, cancel: cancelDebounce } = useDebounce(runSearch, DEBOUNCE_MS);

  /**
   * One place for "close and reset everything". Used by: empty input, typing,
   * Escape and selecting. Cancelling BOTH the timer and the request is what
   * stops a late response from reopening the list.
   */
  const resetDropdown = () => {
    cancelDebounce();
    abortInFlight();
    setOptions([]);
    setStatus("idle");
    setActiveIndex(-1);
  };

  // Abort any request still running when the component unmounts.
  seEffect(() => () => controllerRef.current?.abort(), [])

  // Keep the highlighted row visible when the list is long.
  useEffect(() => {
    if (activeIndex < 0) return;
    document
      .getElementById(`${listId}-option-${activeIndex}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, listId]);

  /* -------------------------- handlers --------------------------- */

  const onChange = (e: ChangeEvent<HTMLInputElement>) => {
    const text = e.target.value;
    setQuery(text);

    // Clear the old list immediately. Otherwise, during the 300 ms wait, the
    // arrow keys and Enter could act on results that no longer match the text.
    resetDropdown();

    // Empty or whitespace-only: nothing to search for.
    if (text.trim()) schedule(text.trim());
  };

  /**
   * Used by BOTH Enter and click. Setting `query` from code does not fire
   * onChange, so selecting never triggers a new search.
   */
  const selectOption = (value: string) => {
    setQuery(value);
    resetDropdown();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    switch (e.key) {
      case "ArrowDown":
      case "ArrowUp": {
        if (options.length === 0) return; // nothing to move through
        e.preventDefault(); // stop the text cursor jumping to the start/end
        const step = e.key === "ArrowDown" ? 1 : -1;
        setActiveIndex((prev) => {
          // First press: Down goes to the first row, Up to the last.
          if (prev === -1) return step === 1 ? 0 : options.length - 1;
          // Otherwise wrap around. Adding length avoids a negative modulo.
          return (prev + step + options.length) % options.length;
        });
        break;
      }
      case "Enter":
        // Only select when a row is highlighted; otherwise do nothing.
        if (activeIndex >= 0 && activeIndex < options.length) {
          e.preventDefault();
          selectOption(options[activeIndex]);
        }
        break;
      case "Escape":
        // Always works, even while loading or on an error: it cancels the search.
        e.preventDefault();
        resetDropdown();
        break;
    }
  };

  /* --------------------------- render ---------------------------- */

  const isOpen = options.length > 0;

  // Text for the live region. Screen readers announce changes automatically.
  const message =
    status === "loading"
      ? "Searching\u2026"
      : status === "error"
        ? "Something went wrong. Try typing again."
        : status === "success" && options.length === 0
          ? "No results"
          : "";

  return (
    <div style={styles.wrapper}>
      <input
        type="text"
        value={query}
        onChange={onChange}
        onKeyDown={onKeyDown}
        placeholder="Search countries"
        style={styles.input}
        // ARIA "combobox" pattern: the input owns a popup list.
        role="combobox"
        aria-expanded={isOpen}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={activeIndex >= 0 ? optionId(activeIndex) : undefined}
      />

      {/* Always rendered, so changes in its text are announced. */}
      <div role="status" style={styles.message}>
        {message}
      </div>

      {isOpen && (
        <ul id={listId} role="listbox" style={styles.list}>
          {options.map((option, index) => (
            <li
              key={option}
              id={optionId(index)}
              role="option"
              aria-selected={index === activeIndex}
              style={{
                ...styles.option,
                ...(index === activeIndex ? styles.optionActive : null),
              }}
              onMouseEnter={() => setActiveIndex(index)}
              // Keep focus in the input when the mouse is pressed on a row.
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => selectOption(option)}
            >
              {option}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* Plain inline styles so the file works without any CSS setup. */
const styles: Record<string, CSSProperties> = {
  wrapper: { width: 320, fontFamily: "system-ui, sans-serif" },
  input: {
    width: "100%",
    boxSizing: "border-box",
    padding: "8px 10px",
    fontSize: 16,
    border: "1px solid #888",
    borderRadius: 4,
  },
  message: { minHeight: 20, marginTop: 4, fontSize: 14, color: "#444" },
  list: {
    listStyle: "none",
    margin: 0,
    padding: 0,
    maxHeight: 200,
    overflowY: "auto",
    border: "1px solid #888",
    borderRadius: 4,
  },
  option: { padding: "8px 10px", cursor: "pointer" },
  optionActive: { background: "#dbe8ff" },
};

/*
 * WHAT TO SAY IF TIME RUNS OUT (interviewers score this)
 *  - "In production I would use fetch with the same AbortController signal."
 *  - "I would add a Testing Library test: type, advance timers, assert results."
 *  - "For very large lists I would virtualize the dropdown."
 *  - "I would handle blur so the list closes when focus leaves the widget."
 *  - "I would extract useDebounce and the search logic into a useSearch hook."
 */
