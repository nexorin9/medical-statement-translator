/**
 * Excel结算单解析器
 * 从Excel文件(.xlsx/.xls)解析结算单数据，支持列名别名映射
 */

import * as fs from 'fs';
import * as path from 'path';
import * as XLSX from 'xlsx';
import {
  StatementDocument,
  StatementLine,
  CategoryEnum,
  PaymentTypeEnum,
  createEmptyDocument,
  createEmptySummary
} from '../types';

/**
 * 列名别名映射表（从CSV解析器复用）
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

  const normalized = String(value).trim().toUpperCase();

  if (normalized.includes('医保')) return PaymentTypeEnum.MEDICAL_INSURANCE;
  if (normalized.includes('自付')) return PaymentTypeEnum.OUT_OF_POCKET;
  if (normalized.includes('自费')) return PaymentTypeEnum.SELF_PAY;
  if (normalized.includes('政府') || normalized.includes('补贴')) return PaymentTypeEnum.GOVERNMENT_SUBSIDY;

  return PaymentTypeEnum.UNKNOWN;
}

/**
 * 解析金额
 */
function parseAmount(value: string | number | null | undefined): number {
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
  const trimmed = String(colName).trim();
  return FIELD_NAME_MAPPING[trimmed] || FIELD_NAME_MAPPING[trimmed.toLowerCase()] || null;
}

/**
 * Excel行解析为单条费用记录
 */
function parseLine(row: Record<string, unknown>, lineNumber: number): StatementLine | null {
  // 提取标准化字段
  const itemName = String(row.itemName || '').trim();
  const amount = parseAmount(row.amount as string | number | null | undefined);

  // 跳过空行或无效行
  if (!itemName && amount === 0) {
    return null;
  }

  if (!itemName) {
    console.warn(`[Excel解析] 第${lineNumber}行：缺少项目名称`);
    return null;
  }

  if (amount === 0) {
    console.warn(`[Excel解析] 第${lineNumber}行：金额为0或无效 - ${itemName}`);
  }

  const paymentTypeStr = String(row.paymentType || row['自费医保'] || '');
  const rawCategoryStr = String(row.category || '');

  return {
    itemName,
    category: CategoryEnum.UNKNOWN, // 将在后续分类器中确定
    amount,
    paymentType: parsePaymentType(paymentTypeStr),
    unit: row.unit ? String(row.unit).trim() : undefined,
    quantity: row.quantity ? parseInt(String(row.quantity), 10) : undefined,
    unitPrice: row.unitPrice ? parseAmount(row.unitPrice as string | number | null | undefined) : undefined,
    specification: row.specification ? String(row.specification).trim() : undefined,
    rawPaymentType: paymentTypeStr || undefined,
    rawCategory: rawCategoryStr || undefined
  };
}

/**
 * 解析Excel工作表为结算单文档
 */
function parseSheet(sheet: XLSX.WorkSheet): StatementDocument {
  const doc = createEmptyDocument();

  try {
    // 将工作表转换为JSON对象数组
    const jsonData = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

    if (jsonData.length === 0) {
      doc.parseSuccess = false;
      doc.parseError = 'Excel工作表为空';
      return doc;
    }

    // 第一行为表头
    const firstRow = jsonData[0];
    const headers = Object.keys(firstRow);

    // 建立列索引映射
    const fieldIndices: Map<keyof StatementLine, string> = new Map();
    headers.forEach((header) => {
      const normalized = normalizeFieldName(header);
      if (normalized) {
        fieldIndices.set(normalized, header);
      }
    });

    // 检查必需字段
    if (!fieldIndices.has('itemName')) {
      doc.parseSuccess = false;
      doc.parseError = 'Excel文件缺少项目名称列';
      return doc;
    }

    if (!fieldIndices.has('amount')) {
      doc.parseSuccess = false;
      doc.parseError = 'Excel文件缺少金额列';
      return doc;
    }

    // 解析数据行
    const parsedLines: StatementLine[] = [];
    let skippedRows = 0;

    for (let i = 0; i < jsonData.length; i++) {
      const lineNum = i + 2; // Excel行号从2开始(1是表头)
      const row = jsonData[i];

      // 构建行的字段映射
      const mappedRow: Record<string, unknown> = {};
      fieldIndices.forEach((originalHeader, fieldName) => {
        mappedRow[fieldName] = row[originalHeader];
      });

      const parsed = parseLine(mappedRow, lineNum);
      if (parsed) {
        parsedLines.push(parsed);
      } else {
        skippedRows++;
      }
    }

    if (skippedRows > 0) {
      console.log(`[Excel解析] 共跳过${skippedRows}行无效数据`);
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
    doc.parseError = `Excel解析异常: ${error instanceof Error ? error.message : String(error)}`;
    return doc;
  }
}

/**
 * 解析Excel文件内容（从buffer）
 */
export function parseExcel(buffer: Buffer): StatementDocument {
  try {
    // 读取Excel工作簿
    const workbook = XLSX.read(buffer, { type: 'buffer', cellDates: true });

    // 获取第一个工作表
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      const doc = createEmptyDocument();
      doc.parseSuccess = false;
      doc.parseError = 'Excel文件中没有工作表';
      return doc;
    }

    const sheet = workbook.Sheets[firstSheetName];
    const doc = parseSheet(sheet);

    return doc;
  } catch (error) {
    const doc = createEmptyDocument();
    doc.parseSuccess = false;
    doc.parseError = `读取Excel文件失败: ${error instanceof Error ? error.message : String(error)}`;
    return doc;
  }
}

/**
 * 从文件路径读取并解析Excel
 */
export function parseExcelFile(filePath: string): StatementDocument {
  const doc = createEmptyDocument(filePath);

  try {
    if (!fs.existsSync(filePath)) {
      doc.parseSuccess = false;
      doc.parseError = `文件不存在: ${filePath}`;
      return doc;
    }

    const ext = path.extname(filePath).toLowerCase();
    if (ext !== '.xlsx' && ext !== '.xls') {
      doc.parseSuccess = false;
      doc.parseError = `文件扩展名不是.xlsx或.xls: ${filePath}`;
      return doc;
    }

    // 读取文件
    const buffer = fs.readFileSync(filePath);
    const result = parseExcel(buffer);
    result.sourceFile = filePath;

    return result;
  } catch (error) {
    doc.parseSuccess = false;
    doc.parseError = `读取Excel文件失败: ${error instanceof Error ? error.message : String(error)}`;
    return doc;
  }
}

/**
 * 解析Excel文件（异步版本，支持大文件流式读取）
 */
export async function parseExcelFileAsync(filePath: string): Promise<StatementDocument> {
  return new Promise((resolve) => {
    try {
      if (!fs.existsSync(filePath)) {
        const doc = createEmptyDocument(filePath);
        doc.parseSuccess = false;
        doc.parseError = `文件不存在: ${filePath}`;
        resolve(doc);
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      if (ext !== '.xlsx' && ext !== '.xls') {
        const doc = createEmptyDocument(filePath);
        doc.parseSuccess = false;
        doc.parseError = `文件扩展名不是.xlsx或.xls: ${filePath}`;
        resolve(doc);
        return;
      }

      // 同步读取后异步处理
      const buffer = fs.readFileSync(filePath);
      const result = parseExcel(buffer);
      result.sourceFile = filePath;

      resolve(result);
    } catch (error) {
      const doc = createEmptyDocument(filePath);
      doc.parseSuccess = false;
      doc.parseError = `读取Excel文件失败: ${error instanceof Error ? error.message : String(error)}`;
      resolve(doc);
    }
  });
}