import { useEffect, useId, useRef, useState, type CSSProperties } from "react"

const PAGE_SIZE = 20;
const API_MS_DEALY = 500;
let isFailedOnce = true;
const fetchItems = (page: number, { signal, simulateError }: { signal: AbortSignal, simulateError: boolean }): Promise<string[]> => {
    return new Promise((resolve, reject) => {
        if (signal.aborted) {
            reject(new DOMException('Aborted', 'AbortError'))
        }
        const timer = setTimeout(() => {
            signal.removeEventListener('abort', onAbort);
            if (page === 5) {
                return resolve([])
            }
            if (simulateError) {
                reject(new Error('error fetching'))
            }

            resolve(Array(20).fill('').map((text, index) => `Item ${index + 1 + (page - 1) * PAGE_SIZE}`));
        }, API_MS_DEALY)
        const onAbort = () => {
            clearTimeout(timer);
            reject(new DOMException('Aborted', 'AbortError'))
        }
        signal.addEventListener('abort', onAbort);

    })
}

export default function InfiniteList() {
    const [items, setItems] = useState<string[]>([]);
    const pageRef = useRef(0);
    const isLoadingRef = useRef(false);
    const hasMoreRef = useRef(true);
    const hasErrorRef = useRef(false);
    const [status, setStatus] = useState('idle');
    const abortRef = useRef<AbortController>(null);
    const sentinelId = useId();
    const intersectionOberverRef = useRef<IntersectionObserver>(null);
    const sentinelDomRef = useRef<Element>(null)

    const abortInflight = () => {
        abortRef.current?.abort();
        abortRef.current = null;
    }
    const loadData = async () => {
        if (isLoadingRef.current || !hasMoreRef.current || hasErrorRef.current) return;  // the guard
        isLoadingRef.current = true;
        abortInflight();
        const abortController = new AbortController();
        abortRef.current = abortController

        const simulateError = pageRef.current === 2 && isFailedOnce
        setStatus('loading');

        try {
            const newPageIndex = pageRef.current + 1;
            const resp = await fetchItems(newPageIndex, { signal: abortController.signal, simulateError });
            if (!resp?.length) {
                setStatus('nodata');
                hasMoreRef.current = false;
                intersectionOberverRef.current?.disconnect();
                return;
            }
            setItems(items => [...items, ...resp])
            pageRef.current = pageRef.current + 1;
            setStatus('success')
            intersectionOberverRef.current?.disconnect();
            intersectionOberverRef.current?.observe(sentinelDomRef.current!)
        } catch (error) {
            if (!abortController.signal.aborted) {
                console.error(error)
                setStatus('error')
                hasErrorRef.current = true;
                isFailedOnce = false
            }
        } finally {
            isLoadingRef.current = false;
        }
    }

    const retry = () => {
        hasErrorRef.current = false;
        loadData();
    }

    useEffect(() => {
        sentinelDomRef.current = document.getElementById(sentinelId)
        intersectionOberverRef.current = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting) {
                loadData();
            }
        })
        intersectionOberverRef.current.observe(sentinelDomRef.current!);
        loadData();
        return () => {
            abortInflight();
            intersectionOberverRef.current?.disconnect();
        }
    }, []);

    return <div style={styles?.wrapper}>
        <ul role="list" style={styles?.list}>
            {
                items.map((item, index) => (
                    <li key={item} style={{ ...styles?.item, ...(index % 2 === 0 ? {} : styles.alternateItem) }} role="listitem">
                        {item}
                    </li>
                ))
            }
            <li id={sentinelId} style={styles.visibleHidden}>footer row</li>
        </ul>
        {
            status === 'loading' && <div>Loading more rows....</div>
        }
        {
            status === 'error' && <div style={styles.errorContainer}>
                <div>Error in fetching data..</div>
                <button style={styles.secondaryButton} onClick={() => retry()}>Retry</button></div>
        }
        {
            status === 'nodata' && <div>No more data</div>
        }
    </div>
}

const styles: Record<string, CSSProperties> = {
    wrapper: {

    },
    list: {
        listStyle: "none",
        margin: 0,
        padding: 0,
        maxHeight: "500px",
        overflow: 'auto'
    },
    item: {
        padding: "8px 10px",
        borderBottom: '1px solid #ccc'
    },
    alternateItem: {
        backgroundColor: '#dbe8ff'
    },
    visibleHidden: {
        width: 0,
        height: 0,
        padding: 0,
        margin: 0,
        background: 'none',
        overflow: 'hidden'
    },
    secondaryButton: {
        background: '#0a347e',
        color: "white",
        padding: 10
    },
    errorContainer: {
        margin: 10,
        padding: 10,
        color: '#eb6060'
    }
}
