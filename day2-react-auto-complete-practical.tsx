import { useEffect, useRef, useState, type ChangeEvent } from "react"

type SearchStatus = 'idle' | 'loading' | 'success' | 'error'

export default function AutoComplete() {
    const controllerRef = useRef<AbortController | null>(null)
    const [searchText, setSearchText] = useState('')
    const [options, setOptions] = useState<string[]>([]);
    const [status, setStatus] = useState<SearchStatus>('idle');
    const [selectedOption, setSelectedOption] = useState<string>('')
    const [activeIndex, setActiveIndex] = useState<number>(-1);

    const { schedule: debouncedCallApi, cancel: cancelDebouncedCall } = useDebounce((query: string) => {
        void callApi(query)
    }, 300)

    const onSearchTextChange = (e: ChangeEvent<HTMLInputElement>) => {
        const query = e.target.value
        setSelectedOption('')
        setActiveIndex(-1)
        setSearchText(query)

        if (!query) {
            cancelDebouncedCall()
            controllerRef.current?.abort()
            controllerRef.current = null
            setOptions([])
            setStatus('idle')
            return
        }

        debouncedCallApi(query)
    }

    const clearDropdown = () => {
        cancelDebouncedCall()
            controllerRef.current?.abort()
            controllerRef.current = null
            setOptions([])
            setStatus('idle')
            setActiveIndex(-1)
    }

    const selectOption = (index) => {
        const selectedValue = options[index]
        setSelectedOption(selectedValue)
        setSearchText(selectedValue)
       clearDropdown();   
    }

    const onKeyDown = (e) => {
       
        
        switch(e?.key) {
            case 'ArrowUp':

                 e.preventDefault()
                 if(!options.length)
                    return;
                if(activeIndex <= 0) {
                    setActiveIndex(options?.length -1)
                } else {
                    setActiveIndex(activeIndex - 1)
                }
                break;
            case 'ArrowDown':
                e.preventDefault()
                 if(!options.length)
                    return;
                if(activeIndex >= options?.length -1) {
                    setActiveIndex(0)
                } else {
                    setActiveIndex(activeIndex + 1)
                }
                break;
            case 'Enter':
                 e.preventDefault()
                  if(!options.length)
                    return;
                if(activeIndex >= 0 && activeIndex < options.length)
                    selectOption(activeIndex)
                break;
            case 'Escape':
                e.preventDefault();
                clearDropdown();
                break;
        }
    }

    useEffect(() => {
        return () => controllerRef.current?.abort()
    }, [])

    const callApi = async (q: string) =>  {
        controllerRef.current?.abort()
        const controller = new AbortController()
        controllerRef.current = controller
setActiveIndex(-1)
        try {
            setStatus('loading');
            setOptions([])
            const resp = await apiRequest(q, {signal: controller.signal});
            if (controller.signal.aborted) return
            setOptions(resp)
            setStatus('success')

        } catch(err) {
            if (!controller.signal.aborted) setStatus('error')
        }
    }

    const apiRequest = (q: string, { signal }: { signal: AbortSignal }): Promise<string[]> => {
        if (q.toLowerCase() === 'err') throw new Error('Forced API failure')

        const countylist = [
                "India",
                "UK",
                "USA",
                "Japan",
                "Iran",
                "Indonesia"
            ]
      return new Promise((resolve, reject) => {
        const timeout = setTimeout(() => {
            signal.removeEventListener('abort', onAbort)
            resolve(countylist.filter(s=> s.toLowerCase().startsWith(q.toLowerCase())))
        }, 400)
        const onAbort = () => {
            clearTimeout(timeout)
            reject(new DOMException('Request aborted', 'AbortError'))
        }
        signal.addEventListener('abort', onAbort, { once: true })
      })   
    }


    return <div>
        <input type="text" role="combobox" value={searchText} onChange={onSearchTextChange}
        onKeyDown={onKeyDown}/>
        {
            selectedOption && <div>Selected: {selectedOption}</div>
        }
        {
            status === 'loading' && <div>Loading...</div>
        }
        {
            status === 'error' && <div>Error</div>
        }
        {
            status === 'success' && options.length === 0 && <div>No results</div>
        }
        {
          !!(options && options?.length) && <div> {
              <ul role="listbox">
                {
                    options.map( (o,index) => (<li role="listitem" key={o} className={
                        index === activeIndex ? 'activeindex':''
                    } onClick={()=>selectOption(index)} 
                    style={{cursor:'pointer'}}>{o}</li>))
                }
              </ul>
            }
            </div>
        }
    </div>
}

export function useDebounce(callback: (query: string) => void, delay: number) {
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
    const callbackRef = useRef(callback)

    useEffect(() => {
        callbackRef.current = callback
    }, [callback])

    const cancel = () => {
        if (timerRef.current !== null) {
            clearTimeout(timerRef.current)
            timerRef.current = null
        }
    }

    const schedule = (query: string) => {
        cancel()
        timerRef.current = setTimeout(() => {
            timerRef.current = null
            callbackRef.current(query)
        }, delay)
    }

    useEffect(() => {
        return () => {
            if (timerRef.current !== null) clearTimeout(timerRef.current)
        }
    }, [])

    return { schedule, cancel }
}
