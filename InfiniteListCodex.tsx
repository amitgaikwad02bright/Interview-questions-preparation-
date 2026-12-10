import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react"

const PAGE_SIZE = 20
const PAGE_DELAY_MS = 500
const LAST_PAGE = 5

type Status = "idle" | "loading" | "error" | "done"

// Mock an API page; page five intentionally returns no items to end the list.
function fetchItems(page: number, signal: AbortSignal, simulateError: boolean): Promise<string[]> {
    return new Promise((resolve, reject) => {
        if (signal.aborted) {
            reject(new DOMException("Request aborted", "AbortError"))
            return
        }

        const onAbort = () => {
            clearTimeout(timer)
            reject(new DOMException("Request aborted", "AbortError"))
        }

        const timer = window.setTimeout(() => {
            signal.removeEventListener("abort", onAbort)

            if (simulateError) {
                reject(new Error("Unable to load items"))
                return
            }

            if (page >= LAST_PAGE) {
                resolve([])
                return
            }

            const firstItem = (page - 1) * PAGE_SIZE + 1
            resolve(Array.from({ length: PAGE_SIZE }, (_, index) => `Item ${firstItem + index}`))
        }, PAGE_DELAY_MS)

        signal.addEventListener("abort", onAbort, { once: true })
    })
}

export default function InfiniteListCodex() {
    const [items, setItems] = useState<string[]>([])
    const [status, setStatus] = useState<Status>("idle")
    const [announcement, setAnnouncement] = useState("")
    const pageRef = useRef(0)
    const itemCountRef = useRef(0)
    const loadingRef = useRef(false)
    const hasMoreRef = useRef(true)
    const hasErrorRef = useRef(false)
    const failedOnceRef = useRef(false)
    const abortRef = useRef<AbortController | null>(null)
    const listRef = useRef<HTMLUListElement>(null)
    const sentinelRef = useRef<HTMLLIElement>(null)

    const loadNextPage = useCallback(async () => {
        if (loadingRef.current || !hasMoreRef.current || hasErrorRef.current) return

        loadingRef.current = true
        const controller = new AbortController()
        abortRef.current = controller
        setStatus("loading")
        setAnnouncement("Loading more items.")

        // Demonstrate one recoverable failure on the thrid page.
        const simulateError = pageRef.current === 3 && !failedOnceRef.current

        try {
            const nextPage = pageRef.current + 1
            const nextItems = await fetchItems(nextPage, controller.signal, simulateError)
            if (controller.signal.aborted) return

            if (nextItems.length === 0) {
                hasMoreRef.current = false
                hasErrorRef.current = false
                setStatus("done")
                setAnnouncement("All items have been loaded.")
                return
            }

            pageRef.current = nextPage
            itemCountRef.current += nextItems.length
            hasErrorRef.current = false
            setItems((currentItems) => [...currentItems, ...nextItems])
            setStatus("idle")
            setAnnouncement(`${nextItems.length} more items loaded. ${itemCountRef.current} items total.`)
        } catch {
            if (controller.signal.aborted) return
            failedOnceRef.current = true
            hasErrorRef.current = true
            setStatus("error")
            setAnnouncement("Could not load items. Use the retry button to try again.")
        } finally {
            if (abortRef.current === controller) abortRef.current = null
            loadingRef.current = false
        }
    }, [])

    const retry = () => {
        // Unlock loading only in response to the explicit retry action.
        hasErrorRef.current = false
        setStatus("idle")
        void loadNextPage()
    }

    useEffect(() => {
        const list = listRef.current
        const sentinel = sentinelRef.current
        if (!list || !sentinel || !("IntersectionObserver" in window)) return

        const observer = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting && !hasErrorRef.current) {
                void loadNextPage()
            }
        }, {
            root: list,
            rootMargin: "100px",
        })

        observer.observe(sentinel)
        return () => observer.disconnect()
    }, [loadNextPage])

    // Defer the first request one tick so React Strict Mode's cleanup rehearsal
    // cancels the timer before starting duplicate work.
    useEffect(() => {
        const timer = window.setTimeout(() => void loadNextPage(), 0)
        return () => {
            window.clearTimeout(timer)
            abortRef.current?.abort()
        }
    }, [loadNextPage])

    return (
        <section aria-labelledby="infinite-list-heading" style={styles.wrapper}>
            <h2 id="infinite-list-heading">Items</h2>
            <ul
                ref={listRef}
                aria-busy={status === "loading"}
                style={styles.list}
            >
                {items.map((item) => <li key={item} style={styles.item}>{item}</li>)}
                {/* IntersectionObserver uses this row to detect when more items are needed. */}
                <li ref={sentinelRef} aria-hidden="true" style={styles.sentinel} />
            </ul>

            {/* Announce progress without moving focus as new rows arrive. */}
            <p role="status" aria-live="polite" aria-atomic="true" style={styles.status}>
                {announcement}
            </p>

            {status === "error" ? (
                <div>
                    <p role="alert">Items could not be loaded.</p>
                    <button type="button" onClick={retry}>Retry</button>
                </div>
            ) : status !== "done" ? (
                <button type="button" onClick={() => void loadNextPage()} disabled={status === "loading"}>
                    {status === "loading" ? "Loading…" : "Load more"}
                </button>
            ) : <p>All items loaded.</p>}
        </section>
    )
}

const styles: Record<string, CSSProperties> = {
    wrapper: { maxWidth: 480 },
    list: {
        listStyle: "none",
        margin: 0,
        padding: 0,
        maxHeight: 500,
        overflowY: "auto",
        border: "1px solid #ccc",
    },
    sentinel: { height: 1 },
    item: { padding: "8px 10px", borderBottom: "1px solid #ccc" },
    status: {
        // Visually hidden while remaining available to screen readers.
        position: "absolute",
        width: 1,
        height: 1,
        padding: 0,
        margin: -1,
        overflow: "hidden",
        clip: "rect(0, 0, 0, 0)",
        whiteSpace: "nowrap",
        border: 0,
    },
}
