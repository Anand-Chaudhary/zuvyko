type LogLevel = 'debug' | 'info' | 'warn' | 'error'

export function structuredLog(
  level: LogLevel,
  flow: 'swap' | 'chat',
  event: string,
  fields: Record<string, unknown> = {},
) {
  const line = {
    timestamp: new Date().toISOString(),
    level,
    flow,
    event,
    ...fields,
  }
  const output = JSON.stringify(line)
  if (level === 'error') console.error(output)
  else if (level === 'warn') console.warn(output)
  else console.log(output)
}
