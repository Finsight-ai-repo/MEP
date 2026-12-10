import { z } from 'zod'

export const paginationSchema = z.object({
  page:  z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(500).default(25),
})

export type PaginationQuery = z.infer<typeof paginationSchema>

export interface PaginatedResult<T> {
  data: T[]
  meta: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export function paginate<T>(
  rows: T[],
  total: number,
  page: number,
  limit: number,
): PaginatedResult<T> {
  return {
    data: rows,
    meta: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  }
}

export function offset(page: number, limit: number): number {
  return (page - 1) * limit
}
