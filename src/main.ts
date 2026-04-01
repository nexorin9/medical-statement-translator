/**
 * 主程序模块
 * 整合所有模块，实现从文件输入到报告输出的完整Pipeline
 *
 * Pipeline: 文件解析 → 规则分类 → 术语字典翻译 → LLM翻译（如配置）→ HTML报告 + CLI摘要
 */

import * as fs from 'fs';
import * as path from 'path';
import { parseStatement } from './parser';
import { parseCSVFile } from './parser/csvParser';
import { parseExcelFile } from './parser/excelParser';
import { StatementDocument } from './types';
import { translateDocument, translateDocumentSync, createDefaultDocumentTranslator, LLMTranslator } from './translator';
import { generateHTMLReport } from './report/htmlReportGenerator';
import { printSummary, saveSummaryToFile } from './cli/summaryPrinter';
import { FileManager, getFileManager } from './utils/fileManager';

/**
 * 主程序配置选项
 */
export interface MainOptions {
  /** 输出格式: html, text, both */
  format?: 'html' | 'text' | 'both';
  /** 输出目录（可选，默认与输入文件同目录） */
  outputDir?: string | null;
  /** 是否打印详细进度 */
  verbose?: boolean;
  /** 是否使用LLM翻译（默认false，使用本地术语字典） */
  useLLM?: boolean;
  /** LLM翻译器实例（可选） */
  llmTranslator?: LLMTranslator;
  /** 是否仅打印摘要到控制台（不生成文件） */
  dryRun?: boolean;
}

/**
 * 主程序处理结果
 */
export interface MainResult {
  /** 是否成功 */
  success: boolean;
  /** 输入文件路径 */
  inputPath: string;
  /** 生成的HTML文件路径（如果生成了） */
  htmlPath?: string;
  /** 生成的文本摘要文件路径（如果生成了） */
  textPath?: string;
  /** 处理记录数 */
  lineCount: number;
  /** 错误信息（如果有） */
  error?: string;
}

/**
 * 打印进度信息（verbose模式）
 */
function printVerbose(verbose: boolean, message: string): void {
  if (verbose) {
    console.log(`[verbose] ${message}`);
  }
}

/**
 * 生成输出文件路径
 */
function generateOutputPaths(
  inputPath: string,
  outputDir: string | null,
  format: 'html' | 'text' | 'both'
): { htmlPath: string | null; textPath: string | null } {
  const baseName = path.basename(inputPath, path.extname(inputPath));
  const outDir = outputDir || path.dirname(inputPath);

  let htmlPath: string | null = null;
  let textPath: string | null = null;

  if (format === 'html' || format === 'both') {
    htmlPath = path.join(outDir, `${baseName}_translated.html`);
  }

  if (format === 'text' || format === 'both') {
    textPath = path.join(outDir, `${baseName}_summary.txt`);
  }

  return { htmlPath, textPath };
}

/**
 * 验证输入文件
 */
function validateInputFile(inputPath: string): { valid: boolean; error?: string } {
  // 检查文件是否存在
  if (!fs.existsSync(inputPath)) {
    return { valid: false, error: `输入文件不存在: ${inputPath}` };
  }

  // 检查是否为支持的文件格式
  const ext = path.extname(inputPath).toLowerCase();
  if (!['.csv', '.xlsx', '.xls'].includes(ext)) {
    return {
      valid: false,
      error: `不支持的文件格式: ${ext}，支持的格式: .csv, .xlsx, .xls`
    };
  }

  return { valid: true };
}

/**
 * 主程序入口
 * @param inputPath 输入文件路径
 * @param options 主程序配置选项
 * @returns 处理结果
 */
export async function main(
  inputPath: string,
  options: MainOptions = {}
): Promise<MainResult> {
  const {
    format = 'both',
    outputDir = null,
    verbose = false,
    useLLM = false,
    llmTranslator,
    dryRun = false
  } = options;

  const fileManager = getFileManager();
  const absoluteInputPath = path.resolve(inputPath);

  // 验证输入文件
  const validation = validateInputFile(absoluteInputPath);
  if (!validation.valid) {
    return {
      success: false,
      inputPath: absoluteInputPath,
      lineCount: 0,
      error: validation.error
    };
  }

  printVerbose(verbose, `开始处理文件: ${absoluteInputPath}`);

  try {
    // 阶段1: 解析文件
    printVerbose(verbose, '阶段 1/4: 解析结算单文件...');
    const document = await parseStatement(absoluteInputPath);

    if (!document || document.lines.length === 0) {
      return {
        success: false,
        inputPath: absoluteInputPath,
        lineCount: 0,
        error: '结算单文件为空或解析失败'
      };
    }

    printVerbose(verbose, `解析成功: ${document.lines.length} 条费用记录`);
    fileManager.info('结算单解析完成', {
      inputFile: absoluteInputPath,
      recordCount: document.lines.length
    });

    // 阶段2: 翻译文档
    printVerbose(verbose, '阶段 2/4: 翻译结算单为通俗语言...');

    let translatedDoc;
    if (useLLM && llmTranslator) {
      // 使用LLM翻译（异步）
      translatedDoc = await translateDocument(document, llmTranslator);
      printVerbose(verbose, 'LLM翻译完成');
    } else if (useLLM) {
      // 使用默认LLM翻译器
      const translator = createDefaultDocumentTranslator();
      translatedDoc = await translateDocument(document, translator);
      printVerbose(verbose, '默认LLM翻译完成');
    } else {
      // 使用本地术语字典同步翻译
      translatedDoc = translateDocumentSync(document);
      printVerbose(verbose, '本地术语字典翻译完成');
    }

    fileManager.info('结算单翻译完成', {
      translator: translatedDoc.translatorName,
      recordCount: translatedDoc.lines.length
    });

    // 阶段3: 生成输出文件
    printVerbose(verbose, '阶段 3/4: 生成输出报告...');

    if (dryRun) {
      // 仅打印摘要，不生成文件
      console.log('');
      printSummary(translatedDoc);
      console.log('');

      return {
        success: true,
        inputPath: absoluteInputPath,
        lineCount: document.lines.length
      };
    }

    const { htmlPath, textPath } = generateOutputPaths(absoluteInputPath, outputDir, format);

    // 生成输出目录
    if (outputDir && !fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    // 输出HTML报告
    if (htmlPath && (format === 'html' || format === 'both')) {
      const htmlContent = generateHTMLReport(translatedDoc);
      fs.writeFileSync(htmlPath, htmlContent, 'utf-8');
      console.log(`[生成] HTML报告: ${htmlPath}`);
      fileManager.info('HTML报告生成完成', { outputFile: htmlPath });
    }

    // 输出文本摘要
    if (textPath && (format === 'text' || format === 'both')) {
      saveSummaryToFile(translatedDoc, textPath);
      console.log(`[生成] 文本摘要: ${textPath}`);
      fileManager.info('文本摘要生成完成', { outputFile: textPath });
    }

    // 阶段4: 打印CLI摘要
    printVerbose(verbose, '阶段 4/4: 打印摘要信息...');
    console.log('');
    printSummary(translatedDoc);

    // 记录处理成功
    fileManager.info('结算单处理完成', {
      inputFile: absoluteInputPath,
      htmlOutput: htmlPath || null,
      textOutput: textPath || null,
      recordCount: document.lines.length,
      success: true
    });

    console.log('');
    console.log('处理完成!');

    return {
      success: true,
      inputPath: absoluteInputPath,
      htmlPath: htmlPath || undefined,
      textPath: textPath || undefined,
      lineCount: document.lines.length
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    const errorStack = error instanceof Error ? error.stack : undefined;

    fileManager.error('结算单处理异常', {
      inputFile: absoluteInputPath,
      error: errorMessage,
      stack: errorStack
    });

    console.error(`[错误] 处理失败: ${errorMessage}`);

    if (verbose && errorStack) {
      console.error(errorStack);
    }

    return {
      success: false,
      inputPath: absoluteInputPath,
      lineCount: 0,
      error: errorMessage
    };
  }
}

/**
 * 主程序同步版本（仅使用本地术语字典）
 * @param inputPath 输入文件路径
 * @param options 主程序配置选项
 * @returns 处理结果
 */
export function mainSync(
  inputPath: string,
  options: MainOptions = {}
): MainResult {
  const {
    format = 'both',
    outputDir = null,
    verbose = false,
    dryRun = false
  } = options;

  const fileManager = getFileManager();
  const absoluteInputPath = path.resolve(inputPath);

  // 验证输入文件
  const validation = validateInputFile(absoluteInputPath);
  if (!validation.valid) {
    return {
      success: false,
      inputPath: absoluteInputPath,
      lineCount: 0,
      error: validation.error
    };
  }

  printVerbose(verbose, `开始处理文件: ${absoluteInputPath}`);

  try {
    // 阶段1: 解析文件（同步版本不存在，使用异步版本）
    printVerbose(verbose, '阶段 1/4: 解析结算单文件...');

    // 注意: 这里需要同步解析，但parseStatement是异步的
    // 对于同步版本，我们使用一个简单的同步封装
    const document = parseStatementSync(absoluteInputPath);

    if (!document || document.lines.length === 0) {
      return {
        success: false,
        inputPath: absoluteInputPath,
        lineCount: 0,
        error: '结算单文件为空或解析失败'
      };
    }

    printVerbose(verbose, `解析成功: ${document.lines.length} 条费用记录`);

    // 阶段2: 同步翻译文档
    printVerbose(verbose, '阶段 2/4: 翻译结算单为通俗语言（同步模式）...');
    const translatedDoc = translateDocumentSync(document);
    printVerbose(verbose, '翻译完成');

    // 阶段3: 生成输出文件
    printVerbose(verbose, '阶段 3/4: 生成输出报告...');

    if (dryRun) {
      console.log('');
      printSummary(translatedDoc);
      console.log('');

      return {
        success: true,
        inputPath: absoluteInputPath,
        lineCount: document.lines.length
      };
    }

    const { htmlPath, textPath } = generateOutputPaths(absoluteInputPath, outputDir, format);

    // 生成输出目录
    if (outputDir && !fs.existsSync(outputDir)) {
      fs.mkdirSync(outputDir, { recursive: true });
    }

    // 输出HTML报告
    if (htmlPath && (format === 'html' || format === 'both')) {
      const htmlContent = generateHTMLReport(translatedDoc);
      fs.writeFileSync(htmlPath, htmlContent, 'utf-8');
      console.log(`[生成] HTML报告: ${htmlPath}`);
    }

    // 输出文本摘要
    if (textPath && (format === 'text' || format === 'both')) {
      saveSummaryToFile(translatedDoc, textPath);
      console.log(`[生成] 文本摘要: ${textPath}`);
    }

    // 阶段4: 打印CLI摘要
    printVerbose(verbose, '阶段 4/4: 打印摘要信息...');
    console.log('');
    printSummary(translatedDoc);

    console.log('');
    console.log('处理完成!');

    return {
      success: true,
      inputPath: absoluteInputPath,
      htmlPath: htmlPath || undefined,
      textPath: textPath || undefined,
      lineCount: document.lines.length
    };

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);

    console.error(`[错误] 处理失败: ${errorMessage}`);

    return {
      success: false,
      inputPath: absoluteInputPath,
      lineCount: 0,
      error: errorMessage
    };
  }
}

/**
 * 同步解析结算单文件（使用fs同步读取）
 */
function parseStatementSync(filePath: string): StatementDocument {
  const ext = path.extname(filePath).toLowerCase();

  if (ext === '.csv') {
    return parseCSVFile(filePath);
  } else if (ext === '.xlsx' || ext === '.xls') {
    return parseExcelFile(filePath);
  }

  throw new Error(`不支持的文件格式: ${ext}`);
}

/**
 * 以Promise形式运行主程序（供CLI调用）
 */
export async function runMain(inputPath: string, options: MainOptions = {}): Promise<number> {
  const result = await main(inputPath, options);

  if (!result.success) {
    console.error(`[错误] ${result.error}`);
    return 1;
  }

  return 0;
}

// 导出默认配置
export const defaultMainOptions: Required<MainOptions> = {
  format: 'both',
  outputDir: null,
  verbose: false,
  useLLM: false,
  llmTranslator: createDefaultDocumentTranslator(),
  dryRun: false
};
