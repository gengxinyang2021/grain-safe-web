import type { ApiResponse } from '@/types'
import { nowDateTime } from '@/utils/format'

export function mockDelay(minMs = 200, maxMs = 400): Promise<void> {
  const duration = Math.floor(Math.random() * (maxMs - minMs + 1)) + minMs
  return new Promise((resolve) => window.setTimeout(resolve, duration))
}

export async function runMockRequest<T>(
  handler: () => T,
  options?: { minMs?: number; maxMs?: number; message?: string }
): Promise<ApiResponse<T>> {
  await mockDelay(options?.minMs ?? 200, options?.maxMs ?? 380)
  const data = handler()
  return {
    code: 200,
    message: options?.message ?? '操作成功',
    data,
    timestamp: nowDateTime()
  }
}
