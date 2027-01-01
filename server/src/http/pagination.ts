export const pageSizes = [10, 20, 50] as const

export type Pagination = {
  page: number
  pageSize: (typeof pageSizes)[number]
  skip: number
}

export type PaginationMeta = {
  page: number
  pageSize: number
  total: number
  totalPages: number
  hasPrevious: boolean
  hasNext: boolean
}

export function pagination(page: number, pageSize: (typeof pageSizes)[number], total: number): PaginationMeta {
  const totalPages = Math.max(1, Math.ceil(total / pageSize))
  return {
    page,
    pageSize,
    total,
    totalPages,
    hasPrevious: page > 1,
    hasNext: page < totalPages,
  }
}

export function offset({ page, pageSize }: Pagination): number {
  return (page - 1) * pageSize
}

export function readPagination(query: Record<string, unknown>): Pagination {
  const rawPage = Number(query.page)
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1
  const rawPageSize = Number(query.pageSize)
  const pageSize = (pageSizes as readonly number[]).includes(rawPageSize)
    ? rawPageSize as (typeof pageSizes)[number]
    : 20
  return { page, pageSize, skip: (page - 1) * pageSize }
}
