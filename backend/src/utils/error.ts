export class ApiError extends Error {
  status: number
  code: string

  constructor(status: number, message: string, code = 'API_ERROR') {
    super(message)
    this.status = status
    this.code = code
    Object.setPrototypeOf(this, new.target.prototype)
  }
}
