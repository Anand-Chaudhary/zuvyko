export type ApiResponse<T = unknown> = {
  success: boolean
  message: string
  status: number
  data: T | null
}