/**
 * 日志工具 - 自动打印文件名和行号
 * 
 * 使用方式：
 * import { logger } from '../utils/logger'
 * logger.log('消息')
 * logger.error('错误')
 * logger.warn('警告')
 * logger.info('信息')
 * logger.debug('调试')
 */

type LogLevel = 'log' | 'error' | 'warn' | 'info' | 'debug'

interface LogOptions {
  prefix?: string
  showTimestamp?: boolean
}

class Logger {
  private prefix: string
  private showTimestamp: boolean
  private enabled: boolean = true

  constructor(options: LogOptions = {}) {
    this.prefix = options.prefix || ''
    this.showTimestamp = options.showTimestamp ?? true
  }

  /**
   * 获取调用位置（文件名和行号）
   */
  private getCallerInfo(): string {
    const stack = new Error().stack
    if (!stack) return ''

    const lines = stack.split('\n')
    // 栈结构：
    // 0: Error
    // 1: getCallerInfo
    // 2: log/error/warn 等方法
    // 3: 实际调用位置 <- 我们要找的
    
    // 查找第一个不是 logger 内部方法的调用
    for (let i = 3; i < lines.length; i++) {
      const line = lines[i]
      if (!line.includes('logger.ts') && !line.includes('logger.js')) {
        // 解析文件路径和行号
        // 格式可能是：
        // - "    at Object.method (file:///path/to/file.ts:10:20)"
        // - "    at file:///path/to/file.ts:10:20"
        // - "    at method (http://localhost:3000/file.ts:10:20)"
        const match = line.match(/\((.+):(\d+):(\d+)\)/) || 
                      line.match(/at\s+(.+):(\d+):(\d+)/)
        
        if (match) {
          const filePath = match[1]
          const lineNum = match[2]
          
          // 提取文件名（去掉路径）
          const fileName = filePath.split('/').pop() || filePath
          return `${fileName}:${lineNum}`
        }
      }
    }
    
    return ''
  }

  /**
   * 格式化时间戳
   */
  private getTimestamp(): string {
    const now = new Date()
    const hours = String(now.getHours()).padStart(2, '0')
    const minutes = String(now.getMinutes()).padStart(2, '0')
    const seconds = String(now.getSeconds()).padStart(2, '0')
    const ms = String(now.getMilliseconds()).padStart(3, '0')
    return `${hours}:${minutes}:${seconds}.${ms}`
  }

  /**
   * 格式化日志前缀
   */
  private formatPrefix(level: LogLevel): string {
    const parts: string[] = []
    
    if (this.showTimestamp) {
      parts.push(`[${this.getTimestamp()}]`)
    }
    
    const levelUpper = level.toUpperCase().padEnd(5)
    parts.push(`[${levelUpper}]`)
    
    const caller = this.getCallerInfo()
    if (caller) {
      parts.push(`[${caller}]`)
    }
    
    if (this.prefix) {
      parts.push(`[${this.prefix}]`)
    }
    
    return parts.join(' ')
  }

  /**
   * 通用日志方法
   */
  private logMessage(level: LogLevel, ...args: unknown[]): void {
    if (!this.enabled) return
    
    const prefix = this.formatPrefix(level)
    const consoleMethod = console[level] as (...args: unknown[]) => void
    
    if (args.length > 0 && typeof args[0] === 'string') {
      consoleMethod(prefix, ...args)
    } else {
      consoleMethod(prefix, ...args)
    }
  }

  log(...args: unknown[]): void {
    this.logMessage('log', ...args)
  }

  error(...args: unknown[]): void {
    this.logMessage('error', ...args)
  }

  warn(...args: unknown[]): void {
    this.logMessage('warn', ...args)
  }

  info(...args: unknown[]): void {
    this.logMessage('info', ...args)
  }

  debug(...args: unknown[]): void {
    this.logMessage('debug', ...args)
  }

  /**
   * 启用/禁用日志
   */
  setEnabled(enabled: boolean): void {
    this.enabled = enabled
  }

  /**
   * 设置前缀
   */
  setPrefix(prefix: string): void {
    this.prefix = prefix
  }

  /**
   * 创建带固定前缀的子日志
   */
  child(prefix: string): Logger {
    return new Logger({
      prefix: this.prefix ? `${this.prefix}:${prefix}` : prefix,
      showTimestamp: this.showTimestamp
    })
  }
}

// 默认导出
export const logger = new Logger()

// 创建带模块前缀的日志
export function createLogger(prefix: string): Logger {
  return new Logger({ prefix })
}