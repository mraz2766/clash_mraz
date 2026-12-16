import { useCallback, useMemo, useState } from 'react'

import type { SearchState } from '@/components/base'
import { compileStringMatcher } from '@/utils/search-matcher'

type SearchPage = 'connections' | 'rules' | 'logs'

const EMPTY_SEARCH: SearchState = {
  text: '',
  matchCase: false,
  matchWholeWord: false,
  useRegularExpression: false,
}

// Kept for the session only: a filter from days ago would look like missing data.
const searches: Record<SearchPage, SearchState> = {
  connections: EMPTY_SEARCH,
  rules: EMPTY_SEARCH,
  logs: EMPTY_SEARCH,
}

const remember = (page: SearchPage, state: SearchState) => {
  searches[page] = state
}

/** Search box state of a list page, restored when the page is opened again. */
export const usePageSearch = (page: SearchPage) => {
  const [searchState, setSearchState] = useState(() => searches[page])
  const match = useMemo(
    () => compileStringMatcher(searchState.text, searchState).matcher,
    [searchState],
  )
  const onSearch = useCallback(
    (_match: (content: string) => boolean, state: SearchState) => {
      remember(page, state)
      setSearchState(state)
    },
    [page],
  )

  return {
    searchState,
    hasSearch: searchState.text.length > 0,
    match,
    onSearch,
  }
}
