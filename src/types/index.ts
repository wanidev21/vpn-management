export type { VpnRequest, Comment, ChangeHistory } from '@prisma/client'
export { Status, RequestType } from '@prisma/client'

export interface ApiResponse<T> {
  data?: T
  error?: string
  message?: string
}

export interface PaginatedResponse<T> {
  data: T[]
  total: number
  page: number
  limit: number
  totalPages: number
}

export interface RequestFilters {
  status?: string
  requestType?: string
  search?: string
  page?: number
  limit?: number
}
