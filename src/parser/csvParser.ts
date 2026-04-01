/**
 * CSV结算单解析器
 * 从CSV文件解析结算单数据，支持列名别名映射
 */

import * as fs from 'fs';
import * as path from 'path';
import {
  StatementDocument,
  StatementLine,
  CategoryEnum,
  PaymentTypeEnum,
  createEmptyDocument,
  createEmptySummary
} from '../types';

/**
 * 列名别名映射表
 * 将各种可能的列名标准化到统一字段名
 */
const FIELD_NAME_MAPPING: Record<string, keyof StatementLine> = {
  // 项目名称的各种别名
  '项目名称': 'itemName',
  '项目': 'itemName',
  '明细': 'itemName',
  '项目明细': 'itemName',
  '费用名称': 'itemName',
  '收费项目': 'itemName',
  '名称': 'itemName',
  'item_name': 'itemName',
  'name': 'itemName',
  'itemName': 'itemName',

  // 金额的各种别名
  '金额': 'amount',
  '费用': 'amount',
  '价格': 'amount',
  '收费金额': 'amount',
  '总价': 'amount',
  'total': 'amount',
  'amount': 'amount',
  'fee': 'amount',
  'cost': 'amount',

  // 类别的各种别名
  '类别': 'category',
  '分类': 'category',
  '费用类别': 'category',
  'category': 'category',
  'type': 'category',

  // 支付类型的各种别名
  '支付类型': 'paymentType',
  '付款类型': 'paymentType',
  '自费医保': 'paymentType',
  '费用类型': 'paymentType',
  'payment_type': 'paymentType',
  'paymentType': 'paymentType',
  '自费': 'paymentType',
  '医保': 'paymentType',

  // 单位的各种别名
  '单位': 'unit',
  'unit': 'unit',
  'units': 'unit',

  // 数量的各种别名
  '数量': 'quantity',
  'qty': 'quantity',
  'quantity': 'quantity',
  'num': 'quantity',

  // 单价的各种别名
  '单价': 'unitPrice',
  'unit_price': 'unitPrice',
  'unitPrice': 'unitPrice',
  'price': 'unitPrice'
};

/**
 * 解析支付类型字符串
 */
function parsePaymentType(value: string): PaymentTypeEnum {
  if (!value) return PaymentTypeEnum.UNKNOWN;

  const normalized = value.trim().toUpperCase();

  if (normalized.includes('医保')) return PaymentTypeEnum.MEDICAL_INSURANCE;
  if (normalized.includes('自付')) return PaymentTypeEnum.OUT_OF_POCKET;
  if (normalized.includes('自费')) return PaymentTypeEnum.SELF_PAY;
  if (normalized.includes('政府') || normalized.includes('补贴')) return PaymentTypeEnum.GOVERNMENT_SUBSIDY;

  return PaymentTypeEnum.UNKNOWN;
}

/**
 * 解析金额
 */
function parseAmount(value: string | number): number {
  if (typeof value === 'number') return value;
  if (!value) return 0;

  // 移除货币符号、千分位分隔符、空格
  const cleaned = String(value).replace(/[¥￥$,\s]/g, '');
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
}

/**
 * 标准化列名
 */
function normalizeFieldName(colName: string): keyof StatementLine | null {
  const trimmed = colName.trim();
  return FIELD_NAME_MAPPING[trimmed] || FIELD_NAME_MAPPING[trimmed.toLowerCase()] || null;
}

/**
 * CSV行解析为单条费用记录
 */
function parseLine(row: Record<string, string>, lineNumber: number): StatementLine | null {
  // 提取标准化字段
  const itemName = row.itemName?.trim();
  const amount = parseAmount(row.amount);

  // 跳过空行或无效行
  if (!itemName && amount === 0) {
    return null;
  }

  if (!itemName) {
    console.warn(`[CSV解析] 第${lineNumber}行：缺少项目名称`);
    return null;
  }

  if (amount === 0) {
    console.warn(`[CSV解析] 第${lineNumber}行：金额为0或无效 - ${itemName}`);
  }

  const paymentTypeStr = row.paymentType || row['自费医保'] || '';
  const rawCategoryStr = row.category || '';

  return {
    itemName,
    category: CategoryEnum.UNKNOWN, // 将在后续分类器中确定
    amount,
    paymentType: parsePaymentType(paymentTypeStr),
    unit: row.unit?.trim() || undefined,
    quantity: row.quantity ? parseInt(row.quantity, 10) : undefined,
    unitPrice: row.unitPrice ? parseAmount(row.unitPrice) : undefined,
    specification: row.specification?.trim() || undefined,
    rawPaymentType: paymentTypeStr || undefined,
    rawCategory: rawCategoryStr || undefined
  };
}

/**
 * 解析CSV文件内容
 */
export function parseCSV(content: string): StatementDocument {
  const doc = createEmptyDocument();

  try {
    const lines = content.split(/\r?\n/).filter(line => line.trim() !== '');

    if (lines.length === 0) {
      doc.parseSuccess = false;
      doc.parseError = 'CSV文件为空';
      return doc;
    }

    // 第一行为表头
    const headerLine = lines[0];
    const headers = headerLine.split(',').map(h => h.trim().replace(/^["']|["']$/g, ''));

    // 建立列索引映射
    const fieldIndices: Map<keyof StatementLine, number> = new Map();
    headers.forEach((header, index) => {
      const normalized = normalizeFieldName(header);
      if (normalized) {
        fieldIndices.set(normalized, index);
      }
    });

    // 检查必需字段
    if (!fieldIndices.has('itemName')) {
      doc.parseSuccess = false;
      doc.parseError = 'CSV文件缺少项目名称列';
      return doc;
    }

    if (!fieldIndices.has('amount')) {
      doc.parseSuccess = false;
      doc.parseError = 'CSV文件缺少金额列';
      return doc;
    }

    // 解析数据行
    const parsedLines: StatementLine[] = [];
    let skippedRows = 0;

    for (let i = 1; i < lines.length; i++) {
      const lineNum = i + 1;
      const values = lines[i].split(',').map(v => v.trim().replace(/^["']|["']$/g, ''));

      // 构建行的字段映射
      const row: Record<string, string> = {};
      fieldIndices.forEach((colIndex, fieldName) => {
        row[fieldName] = values[colIndex] || '';
      });

      const parsed = parseLine(row, lineNum);
      if (parsed) {
        parsedLines.push(parsed);
      } else {
        skippedRows++;
      }
    }

    if (skippedRows > 0) {
      console.log(`[CSV解析] 共跳过${skippedRows}行无效数据`);
    }

    // 计算汇总
    const summary = createEmptySummary();
    parsedLines.forEach(line => {
      summary.totalAmount += line.amount;
      summary.lineCount++;

      switch (line.paymentType) {
        case PaymentTypeEnum.SELF_PAY:
          summary.selfPayAmount += line.amount;
          break;
        case PaymentTypeEnum.MEDICAL_INSURANCE:
          summary.medicalInsuranceAmount += line.amount;
          break;
        case PaymentTypeEnum.OUT_OF_POCKET:
          summary.outOfPocketAmount += line.amount;
          break;
        case PaymentTypeEnum.GOVERNMENT_SUBSIDY:
          summary.governmentSubsidyAmount += line.amount;
          break;
      }
    });

    doc.lines = parsedLines;
    doc.summary = summary;
    doc.parseSuccess = true;

    return doc;
  } catch (error) {
    doc.parseSuccess = false;
    doc.parseError = `CSV解析异常: ${error instanceof Error ? error.message : String(error)}`;
    return doc;
  }
}

/**
 * 从文件路径读取并解析CSV
 */
export function parseCSVFile(filePath: string): StatementDocument {
  const doc = createEmptyDocument(filePath);

  try {
    if (!fs.existsSync(filePath)) {
      doc.parseSuccess = false;
      doc.parseError = `文件不存在: ${filePath}`;
      return doc;
    }

    const ext = path.extname(filePath).toLowerCase();
    if (ext !== '.csv') {
      doc.parseSuccess = false;
      doc.parseError = `文件扩展名不是.csv: ${filePath}`;
      return doc;
    }

    const content = fs.readFileSync(filePath, 'utf-8');
    const result = parseCSV(content);
    result.sourceFile = filePath;

    return result;
  } catch (error) {
    doc.parseSuccess = false;
    doc.parseError = `读取CSV文件失败: ${error instanceof Error ? error.message : String(error)}`;
    return doc;
  }
}
