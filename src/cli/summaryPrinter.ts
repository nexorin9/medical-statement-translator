/**
 * CLI摘要输出模块
 * 彩色打印费用汇总、各类别排名、TOP N大费用项目
 */

import { TranslatedDocument } from '../translator/documentTranslator';
import { formatCurrency } from '../translator/lineTranslator';
import * as fs from 'fs';
import * as path from 'path';

/**
 * ANSI颜色码
 */
const Colors = {
  RESET: '\x1b[0m',
  BOLD: '\x1b[1m',
  DIM: '\x1b[2m',

  // 支付类型颜色
  SELF_PAY: '\x1b[31m',      // 红色 - 自费
  MEDICAL_INSURANCE: '\x1b[34m', // 蓝色 - 医保
  OUT_OF_POCKET: '\x1b[33m', // 黄色/橙色 - 自付
  GOVERNMENT_SUBSIDY: '\x1b[32m', // 绿色 - 政府补贴

  // 类别颜色
  MEDICATION: '\x1b[35m',    // 紫色 - 药品
  EXAMINATION: '\x1b[36m',   // 青色 - 检查
  SURGERY: '\x1b[31m',       // 红色 - 手术
  BED: '\x1b[33m',           // 黄色 - 床位
  NURSING: '\x1b[36m',       // 青色 - 护理
  MATERIAL: '\x1b[90m',      // 亮灰色 - 材料
  TCM: '\x1b[32m',           // 绿色 - 中医
  LAB: '\x1b[36m',           // 青色 - 化验
  IMAGING: '\x1b[35m',      // 紫色 - 影像
  ANESTHESIA: '\x1b[31m',    // 红色 - 麻醉
  TREATMENT: '\x1b[33m',     // 黄色 - 治疗
  OTHER: '\x1b[90m',         // 亮灰色 - 其他

  // 表格颜色
  HEADER: '\x1b[1m\x1b[34m', // 蓝色粗体 - 表头
  BORDER: '\x1b[90m',        // 亮灰色 - 边框

  // 高亮
  HIGHLIGHT: '\x1b[1m\x1b[33m', // 粗体黄色 - 高亮
};

/**
 * 获取支付类型的颜色
 */
function getPaymentTypeColor(paymentType: string): string {
  const colorMap: Record<string, string> = {
    'SELF_PAY': Colors.SELF_PAY,
    'MEDICAL_INSURANCE': Colors.MEDICAL_INSURANCE,
    'OUT_OF_POCKET': Colors.OUT_OF_POCKET,
    'GOVERNMENT_SUBSIDY': Colors.GOVERNMENT_SUBSIDY,
  };
  return colorMap[paymentType] || Colors.RESET;
}

/**
 * 获取费用类别的颜色
 */
function getCategoryColor(category: string): string {
  const colorMap: Record<string, string> = {
    'MEDICATION': Colors.MEDICATION,
    'EXAMINATION': Colors.EXAMINATION,
    'SURGERY': Colors.SURGERY,
    'BED': Colors.BED,
    'NURSING': Colors.NURSING,
    'MATERIAL': Colors.MATERIAL,
    'TCM': Colors.TCM,
    'LAB': Colors.LAB,
    'IMAGING': Colors.IMAGING,
    'ANESTHESIA': Colors.ANESTHESIA,
    'TREATMENT': Colors.TREATMENT,
    'OTHER': Colors.OTHER,
    'UNKNOWN': Colors.OTHER,
  };
  return colorMap[category] || Colors.OTHER;
}

/**
 * 打印分隔线
 */
function printDivider(): void {
  console.log(`${Colors.BORDER}${'─'.repeat(60)}${Colors.RESET}`);
}

/**
 * 打印标题
 */
function printTitle(title: string): void {
  console.log(`${Colors.BOLD}${Colors.HEADER}◆ ${title}${Colors.RESET}`);
}

/**
 * 打印汇总信息
 */
function printSummaryHeader(doc: TranslatedDocument): void {
  console.log();
  printTitle('费用汇总');
  printDivider();

  const { summary } = doc;

  // 总费用行
  console.log(`${Colors.BOLD}总费用：${Colors.RESET}${summary.formattedTotalAmount}`);
  printDivider();

  // 支付类型分布
  console.log(`${Colors.DIM}支付类型分布：${Colors.RESET}`);

  for (const stat of summary.paymentTypeStatistics) {
    const color = getPaymentTypeColor(stat.paymentType);
    const bar = '█'.repeat(Math.round(stat.percentage / 5));
    const barColor = color;

    console.log(
      `${color}${stat.paymentTypeChinese.padEnd(8)}${Colors.RESET}` +
      `${summary.formattedTotalAmount.padStart(12)} ` +
      `${barColor}${bar}${Colors.RESET} ` +
      `${Colors.DIM}${(stat.percentage).toFixed(1)}%${Colors.RESET}`
    );
  }

  printDivider();

  // 个人负担（自付+自费）
  const personalPay = summary.selfPayAmount + summary.outOfPocketAmount;
  if (personalPay > 0) {
    console.log(
      `${Colors.HIGHLIGHT}您实际需支付：${Colors.RESET}${formatCurrency(personalPay)}${Colors.DIM}（自付${summary.formattedOutOfPocketAmount} + 自费${summary.formattedSelfPayAmount}）${Colors.RESET}`
    );
  }

  console.log();
}

/**
 * 打印费用类别排名
 */
function printCategoryRanking(doc: TranslatedDocument): void {
  console.log();
  printTitle('费用类别排名（TOP 5）');
  printDivider();

  const { categoryStatistics } = doc.summary;
  const top5 = categoryStatistics.slice(0, 5);

  // 表头
  console.log(
    `${Colors.BORDER}排名  ${Colors.HEADER}类别${Colors.BORDER.padEnd(12)} ${Colors.HEADER}金额${Colors.BORDER.padEnd(14)} ${Colors.HEADER}占比${Colors.BORDER}  ${Colors.HEADER}明细${Colors.BORDER}${Colors.RESET}`
  );
  printDivider();

  const rankEmoji = ['①', '②', '③', '④', '⑤'];

  top5.forEach((stat, index) => {
    const color = getCategoryColor(stat.category);
    const rankStr = rankEmoji[index] || `${index + 1}.`;

    console.log(
      `${Colors.DIM}${rankStr.padEnd(4)}${Colors.RESET}` +
      `${color}${stat.categoryChinese.padEnd(12)}${Colors.RESET}` +
      `${Colors.BOLD}${stat.formattedAmount.padEnd(14)}${Colors.RESET}` +
      `${Colors.DIM}${(stat.percentage).toFixed(1).padStart(5)}%${Colors.RESET} ` +
      `${Colors.DIM}${stat.lineCount}项${Colors.RESET}`
    );
  });

  console.log();
}

/**
 * 打印TOP费用项目
 */
function printTopItems(doc: TranslatedDocument): void {
  console.log();
  printTitle('费用TOP项目（TOP 5）');
  printDivider();

  // 按金额降序排列
  const sortedLines = [...doc.lines].sort((a, b) => {
    const amountA = a.originalLine?.amount || 0;
    const amountB = b.originalLine?.amount || 0;
    return amountB - amountA;
  });

  const top5 = sortedLines.slice(0, 5);

  // 表头
  console.log(
    `${Colors.BORDER}排名  ${Colors.HEADER}项目名称${Colors.BORDER.padEnd(20)} ${Colors.HEADER}类别${Colors.BORDER.padEnd(8)} ${Colors.HEADER}金额${Colors.BORDER}${Colors.RESET}`
  );
  printDivider();

  const rankEmoji = ['①', '②', '③', '④', '⑤'];

  top5.forEach((line, index) => {
    const rankStr = rankEmoji[index] || `${index + 1}.`;
    const color = getCategoryColor(line.originalLine.category);
    const itemName = line.plainItemName.length > 18
      ? line.plainItemName.substring(0, 16) + '...'
      : line.plainItemName;

    console.log(
      `${Colors.DIM}${rankStr.padEnd(4)}${Colors.RESET}` +
      `${color}${itemName.padEnd(20)}${Colors.RESET}` +
      `${Colors.DIM}${line.plainCategory.substring(2).padEnd(8)}${Colors.RESET}` +
      `${Colors.BOLD}${line.formattedAmount}${Colors.RESET}`
    );
  });

  console.log();
}

/**
 * 打印通俗语言总结
 */
function printPlainLanguageSummary(doc: TranslatedDocument): void {
  console.log();
  printTitle('一句话总结');
  printDivider();
  console.log(`${Colors.BOLD}${doc.plainLanguageSummary}${Colors.RESET}`);
  console.log();
}

/**
 * 打印CLI摘要（带颜色）
 * @param doc 翻译后的结算单
 */
export function printSummary(doc: TranslatedDocument): void {
  console.log(`${Colors.BOLD}${Colors.HEADER}`);
  console.log('╔══════════════════════════════════════════════════════════╗');
  console.log('║           医保结算单可读翻译 - 费用摘要                   ║');
  console.log('╚══════════════════════════════════════════════════════════╝');
  console.log(`${Colors.RESET}`);

  // 元数据信息
  const meta = doc.metadata;
  if (meta.hospitalName || meta.departmentName) {
    console.log(`${Colors.DIM}医院：${meta.hospitalName || ''} ${meta.departmentName || ''}${Colors.RESET}`.trim());
  }

  if (meta.admissionDate && meta.dischargeDate) {
    console.log(`${Colors.DIM}住院时间：${meta.admissionDate} 至 ${meta.dischargeDate}${Colors.RESET}`);
  }

  printSummaryHeader(doc);
  printCategoryRanking(doc);
  printTopItems(doc);
  printPlainLanguageSummary(doc);

  // 翻译器信息
  console.log(`${Colors.DIM}翻译模式：${doc.translatorName}${Colors.RESET}`);
  console.log();
}

/**
 * 保存摘要到文本文件
 * @param doc 翻译后的结算单
 * @param filePath 输出文件路径
 */
export function saveSummaryToFile(doc: TranslatedDocument, filePath: string): void {
  const lines: string[] = [];

  // 标题
  lines.push('═══════════════════════════════════════════════════════════');
  lines.push('           医保结算单可读翻译 - 费用摘要');
  lines.push('═══════════════════════════════════════════════════════════');
  lines.push('');

  // 元数据
  const meta = doc.metadata;
  if (meta.hospitalName) {
    lines.push(`医院：${meta.hospitalName}`);
  }
  if (meta.departmentName) {
    lines.push(`科室：${meta.departmentName}`);
  }
  if (meta.admissionDate && meta.dischargeDate) {
    lines.push(`住院时间：${meta.admissionDate} 至 ${meta.dischargeDate}`);
  }
  if (meta.hospitalDays) {
    lines.push(`住院天数：${meta.hospitalDays}天`);
  }
  lines.push('');

  // 费用汇总
  lines.push('───────────────────────────────────────────────────────────');
  lines.push('◆ 费用汇总');
  lines.push('───────────────────────────────────────────────────────────');

  const { summary } = doc;
  lines.push(`总费用：${summary.formattedTotalAmount}`);
  lines.push('');
  lines.push('支付类型分布：');

  for (const stat of summary.paymentTypeStatistics) {
    const bar = '█'.repeat(Math.round(stat.percentage / 5));
    lines.push(`  ${stat.paymentTypeChinese.padEnd(8)} ${summary.formattedTotalAmount.padStart(12)} ${bar} ${(stat.percentage).toFixed(1)}%`);
  }

  lines.push('');

  const personalPay = summary.selfPayAmount + summary.outOfPocketAmount;
  if (personalPay > 0) {
    lines.push(`** 您实际需支付：${formatCurrency(personalPay)}（自付${summary.formattedOutOfPocketAmount} + 自费${summary.formattedSelfPayAmount}）`);
    lines.push('');
  }

  // 费用类别排名
  lines.push('───────────────────────────────────────────────────────────');
  lines.push('◆ 费用类别排名（TOP 5）');
  lines.push('───────────────────────────────────────────────────────────');
  lines.push(`排名  类别${' '.repeat(10)} 金额${' '.repeat(10)} 占比    明细`);

  const top5Category = summary.categoryStatistics.slice(0, 5);
  const rankEmoji = ['①', '②', '③', '④', '⑤'];

  top5Category.forEach((stat, index) => {
    const rankStr = rankEmoji[index] || `${index + 1}.`;
    lines.push(
      `${rankStr.padEnd(4)} ${stat.categoryChinese.padEnd(12)} ${stat.formattedAmount.padEnd(14)} ${(stat.percentage).toFixed(1).padStart(5)}%  ${stat.lineCount}项`
    );
  });
  lines.push('');

  // TOP费用项目
  lines.push('───────────────────────────────────────────────────────────');
  lines.push('◆ 费用TOP项目（TOP 5）');
  lines.push('───────────────────────────────────────────────────────────');
  lines.push(`排名  项目名称${' '.repeat(16)} 类别${' '.repeat(4)} 金额`);

  const sortedLines = [...doc.lines].sort((a, b) => {
    const amountA = a.originalLine?.amount || 0;
    const amountB = b.originalLine?.amount || 0;
    return amountB - amountA;
  });

  const top5Items = sortedLines.slice(0, 5);

  top5Items.forEach((line, index) => {
    const rankStr = rankEmoji[index] || `${index + 1}.`;
    const itemName = line.plainItemName.length > 18
      ? line.plainItemName.substring(0, 16) + '...'
      : line.plainItemName;
    lines.push(
      `${rankStr.padEnd(4)} ${itemName.padEnd(20)} ${line.plainCategory.substring(2).padEnd(8)} ${line.formattedAmount}`
    );
  });
  lines.push('');

  // 一句话总结
  lines.push('───────────────────────────────────────────────────────────');
  lines.push('◆ 一句话总结');
  lines.push('───────────────────────────────────────────────────────────');
  lines.push(doc.plainLanguageSummary);
  lines.push('');

  // 翻译器信息
  lines.push(`翻译模式：${doc.translatorName}`);
  lines.push('');

  // 确保目录存在
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  fs.writeFileSync(filePath, lines.join('\n'), 'utf-8');
}