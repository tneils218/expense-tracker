import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'

// BÀI TẬP 2: custom hook generic, API giống useState nhưng lưu vào localStorage.
//
//   const [txs, setTxs] = useLocalStorage('transactions', [], isTransactionArray)
//
// `validate` là type guard: dữ liệu trong localStorage là `unknown` (có thể bị sửa tay,
// hoặc là schema cũ) → chỉ tin khi đã kiểm tra.
export function useLocalStorage<T>(
  key: string,
  initialValue: T,
  validate?: (raw: unknown) => raw is T,
): [T, Dispatch<SetStateAction<T>>] {
  // Lazy init: chỉ đọc localStorage ở lần render đầu.
  const [value, setValue] = useState<T>(() => readStorage(key, initialValue, validate))

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // Hết quota / private mode: bỏ qua, state trong bộ nhớ vẫn đúng.
    }
  }, [key, value])

  return [value, setValue]
}

function readStorage<T>(key: string, fallback: T, validate?: (raw: unknown) => raw is T): T {
  try {
    const raw = localStorage.getItem(key)
    if (raw === null) return fallback
    const parsed: unknown = JSON.parse(raw)
    if (validate) return validate(parsed) ? parsed : fallback
    // Không có validator → người gọi tự chịu trách nhiệm về kiểu.
    return parsed as T
  } catch {
    // JSON hỏng
    return fallback
  }
}
