import { useSyncExternalStore } from 'react'
import { filtersToSearch, parseFilters, type Filters } from '../lib/filter'
import { navigate, subscribeUrl } from '../lib/history'

// State lọc nằm trong URL search params:
//  + reload / chia sẻ link vẫn giữ bộ lọc, nút Back hoạt động
//  + URL là "external store" → đọc bằng useSyncExternalStore, không cần đồng bộ bằng useEffect.

// Snapshot là string (so sánh bằng ===) → ổn định, không gây render vòng lặp.
const getSearch = () => window.location.search

export function useUrlFilters(): [Filters, (next: Filters) => void] {
  const search = useSyncExternalStore(subscribeUrl, getSearch)
  const filters = parseFilters(search)

  const setFilters = (next: Filters) => {
    navigate(window.location.pathname + filtersToSearch(next) + window.location.hash)
  }

  return [filters, setFilters]
}
