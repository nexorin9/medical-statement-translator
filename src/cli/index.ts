/**
 * CLI主程序入口
 * 医保结算单可读翻译器 - 命令行工具
 *
 * 使用方法:
 *   node dist/cli.js --input <file> [--output <dir>] [--format html|text|both] [--verbose]
 *   node dist/cli.js -i <file> [-o <dir>] [-f html|text|both] [-v]
 *
 * 示例:
 *   node dist/cli.js --input data/sample_statement.csv
 *   node dist/cli.js -i data/sample_statement.xlsx -f both -v
 *   node dist/cli.js -i data/sample_statement.csv -o ./output -f html
 */

import * as fs from 'fs';
import * as path from 'path';
import { parseStatement } from '../parser';
import { translateDocument, translateDocumentSync, createDefaultDocumentTranslator } from '../translator';
import { generateHTMLReport } from '../report/htmlReportGenerator';
import { printSummary, saveSummaryToFile } from './summaryPrinter';

/**
 * CLI参数接口
 */
interface CLIArguments {
  input: string | null;
  output: string | null;
  format: 'html' | 'text' | 'both';
  verbose: boolean;
}

/**
 * 解析命令行参数
 */
function parseArgs(): CLIArguments {
  const args: CLIArguments = {
    input: null,
    output: null,
    format: 'both',
    verbose: false
  };

  const argv = process.argv.slice(2);

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];

    // 长参数
    if (arg === '--input' || arg === '-i') {
      args.input = argv[++i] || null;
    } else if (arg === '--output' || arg === '-o') {
      args.output = argv[++i] || null;
    } else if (arg === '--format' || arg === '-f') {
      const format = argv[++i]?.toLowerCase();
      if (format === 'html' || format === 'text' || format === 'both') {
        args.format = format;
      } else {
        console.error(`[错误] 无效的格式: ${format}，有效值: html, text, both`);
        process.exit(1);
      }
    } else if (arg === '--verbose' || arg === '-v') {
      args.verbose = true;
    } else if (arg === '--help' || arg === '-h') {
      printHelp();
      process.exit(0);
    } else if (arg === '--version') {
      printVersion();
      process.exit(0);
    } else if (arg.startsWith('-')) {
      console.error(`[错误] 未知参数: ${arg}`);
      printHelp();
      process.exit(1);
    } else if (!args.input) {
      // 非选项参数，第一个视为 input
      args.input = arg;
    }
  }

  return args;
}

/**
 * 打印帮助信息
 */
function printHelp(): void {
  console.log(`
医保结算单可读翻译器 v1.0.0

用法:
  node dist/cli.js --input <file> [选项]

必需参数:
  -i, --input <file>      输入结算单文件路径 (CSV/Excel)

可选参数:
  -o, --output <dir>      输出目录 (默认: 当前目录)
  -f, --format <type>     输出格式: html, text, both (默认: both)
  -v, --verbose           详细输出模式
  -h, --help              显示帮助信息
  --version              显示版本信息

示例:
  node dist/cli.js -i data/sample_statement.csv
  node dist/cli.js --input data/sample_statement.xlsx --format both --verbose
  node dist/cli.js -i data/sample_statement.csv -o ./output -f html
`);
}

/**
 * 打印版本信息
 */
function printVersion(): void {
  console.log('医保结算单可读翻译器 v1.0.0');
}

/**
 * 打印进度信息（verbose模式）
 */
function printVerbose(message: string): void {
  if (verboseMode) {
    console.log(`[verbose] ${message}`);
  }
}

let verboseMode = false;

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
 * 主程序
 */
async function main(): Promise<void> {
  // 解析参数
  const args = parseArgs();

  // 验证必需参数
  if (!args.input) {
    console.error('[错误] 缺少必需参数 --input (-i)');
    console.error('使用 --help 查看帮助信息');
    process.exit(1);
  }

  verboseMode = args.verbose;

  const inputPath = path.resolve(args.input);

  // 检查输入文件是否存在
  if (!fs.existsSync(inputPath)) {
    console.error(`[错误] 输入文件不存在: ${inputPath}`);
    process.exit(1);
  }

  // 检查是否为支持的文件格式
  const ext = path.extname(inputPath).toLowerCase();
  if (!['.csv', '.xlsx', '.xls'].includes(ext)) {
    console.error(`[错误] 不支持的文件格式: ${ext}`);
    console.error('支持的格式: .csv, .xlsx, .xls');
    process.exit(1);
  }

  try {
    // 阶段1: 解析文件
    printVerbose('阶段 1/3: 解析结算单文件...');
    const document = await parseStatement(inputPath);

    if (!document || document.lines.length === 0) {
      console.error('[错误] 结算单文件为空或解析失败');
      process.exit(1);
    }

    printVerbose(`解析成功: ${document.lines.length} 条费用记录`);

    // 阶段2: 翻译文档
    printVerbose('阶段 2/3: 翻译结算单为通俗语言...');
    const translator = createDefaultDocumentTranslator();
    const translatedDoc = await translateDocument(document, translator);

    printVerbose('翻译完成');

    // 阶段3: 生成报告
    printVerbose('阶段 3/3: 生成输出报告...');
    const { htmlPath, textPath } = generateOutputPaths(inputPath, args.output, args.format);

    // 生成输出目录
    if (args.output && !fs.existsSync(args.output)) {
      fs.mkdirSync(args.output, { recursive: true });
    }

    // 输出HTML报告
    if (htmlPath) {
      const htmlContent = generateHTMLReport(translatedDoc);
      fs.writeFileSync(htmlPath, htmlContent, 'utf-8');
      console.log(`[生成] HTML报告: ${htmlPath}`);
    }

    // 输出文本摘要
    if (textPath) {
      saveSummaryToFile(translatedDoc, textPath);
      console.log(`[生成] 文本摘要: ${textPath}`);
    }

    // 打印CLI摘要到控制台
    console.log('');
    printSummary(translatedDoc);

    console.log('');
    console.log('处理完成!');

  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    console.error(`[错误] 处理失败: ${errorMessage}`);

    if (args.verbose) {
      console.error(error);
    }

    process.exit(1);
  }
}

// 运行主程序
main().catch((error) => {
  console.error('[错误] 未处理的异常:', error);
  process.exit(1);
});