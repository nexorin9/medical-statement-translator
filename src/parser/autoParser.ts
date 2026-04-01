/**
 * 自动格式检测解析器
 * 根据文件扩展名自动选择CSV或Excel解析器
 */

import * as path from 'path';
import { StatementDocument, createEmptyDocument } from '../types';
import { parseCSVFile } from './csvParser';
import { parseExcelFile } from './excelParser';

/**
 * 不支持的文件格式异常
 */
export class UnsupportedFormatException extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UnsupportedFormatException';
  }
}

/**
 * 根据文件扩展名获取文件类型描述
 */
function getFileTypeDescription(ext: string): string {
  const extLower = ext.toLowerCase();
  switch (extLower) {
    case '.csv':
      return 'CSV';
    case '.xlsx':
      return 'Excel 2007+ (.xlsx)';
    case '.xls':
      return 'Excel 97-2003 (.xls)';
    default:
      return ext || '未知';
  }
}

/**
 * 自动检测文件格式并解析
 * 根据文件扩展名自动路由到CSV或Excel解析器

 * @param filePath 文件路径
 * @returns 解析后的结算单文档
 * @throws UnsupportedFormatException 当文件格式不支持时
 */
export function parseStatement(filePath: string): StatementDocument {
  const doc = createEmptyDocument(filePath);

  try {
    // 获取文件扩展名
    const ext = path.extname(filePath).toLowerCase();

    if (!ext) {
      doc.parseSuccess = false;
      doc.parseError = `无法确定文件类型（文件扩展名缺失）: ${filePath}`;
      return doc;
    }

    // 根据扩展名路由到对应解析器
    switch (ext) {
      case '.csv':
        return parseCSVFile(filePath);

      case '.xlsx':
      case '.xls':
        return parseExcelFile(filePath);

      default: {
        const supportedFormats = ['.csv', '.xlsx', '.xls'];
        const fileTypeDesc = getFileTypeDescription(ext);
        const errorMsg = `不支持的文件格式: ${fileTypeDesc}。支持的格式: ${supportedFormats.join(', ')}`;
        doc.parseSuccess = false;
        doc.parseError = errorMsg;
        return doc;
      }
    }
  } catch (error) {
    doc.parseSuccess = false;
    doc.parseError = `解析文件失败: ${error instanceof Error ? error.message : String(error)}`;
    return doc;
  }
}

/**
 * 异步版本的自动格式检测解析
 * @param filePath 文件路径
 * @returns 解析后的结算单文档（Promise）
 */
export async function parseStatementAsync(filePath: string): Promise<StatementDocument> {
  // 目前解析器实现为同步，直接调用同步版本
  // 保留异步接口以便将来扩展支持流式处理
  return Promise.resolve(parseStatement(filePath));
}

/**
 * 检测文件是否为支持的结算单格式
 * @param filePath 文件路径
 * @returns 是否支持
 */
export function isSupportedFormat(filePath: string): boolean {
  const ext = path.extname(filePath).toLowerCase();
  const supportedFormats = ['.csv', '.xlsx', '.xls'];
  return supportedFormats.includes(ext);
}

/**
 * 获取支持的文件格式列表
 * @returns 格式列表描述
 */
export function getSupportedFormats(): string[] {
  return ['.csv', '.xlsx', '.xls'];
}