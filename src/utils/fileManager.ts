/**
 * 文件管理器
 * 统一管理输出文件：HTML报告和文本摘要的命名、路径组织，日志文件管理
 */

import * as fs from 'fs';
import * as path from 'path';

/**
 * 日志级别枚举
 */
export enum LogLevel {
  DEBUG = 'DEBUG',
  INFO = 'INFO',
  WARN = 'WARN',
  ERROR = 'ERROR'
}

/**
 * 日志记录接口
 */
export interface LogEntry {
  timestamp: string;
  level: LogLevel;
  message: string;
  data?: unknown;
}

/**
 * 文件管理器类
 */
export class FileManager {
  private logDir: string;
  private currentLogFile: string | null = null;

  constructor(logDir: string = 'logs') {
    this.logDir = logDir;
  }

  /**
   * 生成输出文件路径
   * @param inputPath 输入文件路径
   * @param format 输出格式
   * @param customOutputDir 自定义输出目录（可选）
   * @returns 生成的输出文件路径
   */
  generateOutputPath(
    inputPath: string,
    format: 'html' | 'text',
    customOutputDir?: string | null
  ): string {
    const baseName = path.basename(inputPath, path.extname(inputPath));
    const outDir = customOutputDir || path.dirname(inputPath);
    const ext = format === 'html' ? '.html' : '_summary.txt';
    const suffix = format === 'html' ? '_translated' : '';

    // 确保输出目录存在
    if (!fs.existsSync(outDir)) {
      fs.mkdirSync(outDir, { recursive: true });
    }

    return path.join(outDir, `${baseName}${suffix}${ext}`);
  }

  /**
   * 确保目录存在，不存在则创建
   * @param dirPath 目录路径
   */
  ensureDirectoryExists(dirPath: string): void {
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
  }

  /**
   * 获取日志文件名（按日期）
   * @returns 日志文件名，格式：translation_YYYYMMDD.log
   */
  private getLogFileName(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `translation_${year}${month}${day}.log`;
  }

  /**
   * 获取当前日志文件路径
   * @returns 当前日期的日志文件完整路径
   */
  getLogFilePath(): string {
    if (!this.currentLogFile) {
      this.ensureDirectoryExists(this.logDir);
      this.currentLogFile = path.join(this.logDir, this.getLogFileName());
    }
    return this.currentLogFile!;
  }

  /**
   * 格式化日志条目为字符串
   * @param entry 日志条目
   * @returns 格式化的日志字符串
   */
  private formatLogEntry(entry: LogEntry): string {
    const dataStr = entry.data ? ` ${JSON.stringify(entry.data)}` : '';
    return `[${entry.timestamp}] [${entry.level}] ${entry.message}${dataStr}\n`;
  }

  /**
   * 记录日志
   * @param level 日志级别
   * @param message 日志消息
   * @param data 附加数据（可选）
   */
  log(level: LogLevel, message: string, data?: unknown): void {
    const entry: LogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      data
    };

    const logLine = this.formatLogEntry(entry);
    const logFilePath = this.getLogFilePath();

    try {
      fs.appendFileSync(logFilePath, logLine, 'utf-8');
    } catch (error) {
      // 如果写入日志失败，至少在控制台输出
      console.error(`[日志写入失败] ${logLine}`, error);
    }
  }

  /**
   * 记录调试信息
   */
  debug(message: string, data?: unknown): void {
    this.log(LogLevel.DEBUG, message, data);
  }

  /**
   * 记录一般信息
   */
  info(message: string, data?: unknown): void {
    this.log(LogLevel.INFO, message, data);
  }

  /**
   * 记录警告信息
   */
  warn(message: string, data?: unknown): void {
    this.log(LogLevel.WARN, message, data);
  }

  /**
   * 记录错误信息
   */
  error(message: string, data?: unknown): void {
    this.log(LogLevel.ERROR, message, data);
  }

  /**
   * 记录处理记录
   * @param inputPath 输入文件路径
   * @param outputPath 输出文件路径
   * @param lineCount 处理记录数
   * @param success 是否成功
   */
  logProcessing(
    inputPath: string,
    outputPath: string,
    lineCount: number,
    success: boolean
  ): void {
    this.info('结算单处理完成', {
      inputFile: inputPath,
      outputFile: outputPath,
      recordCount: lineCount,
      success
    });
  }

  /**
   * 记录异常信息
   * @param operation 操作名称
   * @param error 错误对象
   */
  logError(operation: string, error: unknown): void {
    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorStack = error instanceof Error ? error.stack : undefined;

    this.error(`处理异常: ${operation}`, {
      error: errorMessage,
      stack: errorStack
    });
  }

  /**
   * 清理旧日志文件（保留最近N天）
   * @param daysToKeep 保留天数，默认保留7天
   */
  cleanOldLogs(daysToKeep: number = 7): void {
    if (!fs.existsSync(this.logDir)) {
      return;
    }

    const files = fs.readdirSync(this.logDir);
    const now = Date.now();
    const msPerDay = 24 * 60 * 60 * 1000;
    const cutoffTime = now - daysToKeep * msPerDay;

    for (const file of files) {
      if (!file.startsWith('translation_') || !file.endsWith('.log')) {
        continue;
      }

      const filePath = path.join(this.logDir, file);
      const stat = fs.statSync(filePath);

      if (stat.mtimeMs < cutoffTime) {
        try {
          fs.unlinkSync(filePath);
          this.info(`已删除过期日志文件: ${file}`);
        } catch (error) {
          this.warn(`删除过期日志文件失败: ${file}`, { error: String(error) });
        }
      }
    }
  }
}

// 全局文件管理器实例
let globalFileManager: FileManager | null = null;

/**
 * 获取全局文件管理器实例
 */
export function getFileManager(): FileManager {
  if (!globalFileManager) {
    globalFileManager = new FileManager();
  }
  return globalFileManager;
}

/**
 * 生成输出路径的便捷函数
 */
export function generateOutputPath(
  inputPath: string,
  format: 'html' | 'text',
  customOutputDir?: string | null
): string {
  return getFileManager().generateOutputPath(inputPath, format, customOutputDir);
}

/**
 * 确保目录存在的便捷函数
 */
export function ensureDirectoryExists(dirPath: string): void {
  getFileManager().ensureDirectoryExists(dirPath);
}