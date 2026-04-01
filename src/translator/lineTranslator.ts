/**
 * 单条费用记录翻译器
 * 将专业费用记录翻译为通俗语言
 */

import {
  StatementLine,
  CategoryEnum,
  PaymentTypeEnum,
  categoryToChinese,
  paymentTypeToChinese
} from '../types/statement';
import {
  PlainExplanation,
  lookupGlossary,
  expandGlossary,
  Glossary
} from './glossary';
import { LLMTranslator, TranslationContext } from './llmInterface';

/**
 * 翻译后的单条费用记录
 */
export interface TranslatedLine {
  /** 原始费用记录 */
  originalLine: StatementLine;
  /** 通俗化的项目名称 */
  plainItemName: string;
  /** 通俗化的费用类别描述 */
  plainCategory: string;
  /** 格式化后的金额 */
  formattedAmount: string;
  /** 金额的口头描述 */
  plainAmountDescription: string;
  /** 术语解释（如果有） */
  glossaryExplanation?: PlainExplanation;
}

/**
 * 数字金额转换为中文大写口语描述
 * 例如: 1234.56 -> "一千二百三十四元五角六分"
 * 例如: 500 -> "五百元"
 * 例如: 0.5 -> "五角"
 * 例如: 0.03 -> "三分"
 */
export function plainAmountDescription(amount: number): string {
  if (amount < 0) {
    return '负数（需核实）';
  }

  if (amount === 0) {
    return '零元';
  }

  // 整数部分的中文数字
  const units = ['', '万', '千', '百', '十', '元'];
  const digits = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

  // 处理整数部分
  const integerPart = Math.floor(amount);
  const decimalPart = Math.round((amount - integerPart) * 100); // 保留两位小数

  // 如果是整数
  if (decimalPart === 0) {
    if (integerPart === 0) {
      return '零元';
    }

    // 转换整数为大写
    const intStr = integerPart.toString();
    let result = '';

    for (let i = 0; i < intStr.length; i++) {
      const digit = parseInt(intStr[i]);
      const pos = intStr.length - i; // 从高到低的位置
      const unitIndex = Math.min(pos, units.length - 1);

      if (digit === 0) {
        // 避免连续零
        if (result.length > 0 && result[result.length - 1] !== '零') {
          result += '零';
        }
      } else {
        result += digits[digit] + units[unitIndex];
      }
    }

    // 去除末尾的"零"和多余的"一十"（十前面有数字时不重复）
    result = result.replace(/零+/g, '零').replace(/零$/, '').replace(/^一十/, '十');
    if (result[result.length - 1] === '元' && result[result.length - 2] === '零') {
      result = result.slice(0, -2) + '元';
    }

    return result || '零元';
  }

  // 处理小数部分
  const jiao = Math.floor(decimalPart / 10);
  const fen = decimalPart % 10;

  // 转换整数部分（复用上面的逻辑）
  let intResult = '';
  if (integerPart > 0) {
    const intStr = integerPart.toString();
    for (let i = 0; i < intStr.length; i++) {
      const digit = parseInt(intStr[i]);
      const pos = intStr.length - i;
      const unitIndex = Math.min(pos, units.length - 1);

      if (digit === 0) {
        if (intResult.length > 0 && intResult[intResult.length - 1] !== '零') {
          intResult += '零';
        }
      } else {
        intResult += digits[digit] + units[unitIndex];
      }
    }
    intResult = intResult.replace(/零+/g, '零').replace(/零$/, '').replace(/^一十/, '十');
    if (intResult.endsWith('元') && intResult.length > 2 && intResult[intResult.length - 2] === '零') {
      intResult = intResult.slice(0, -2) + '元';
    }
  }

  // 组合结果
  let result = '';
  if (integerPart > 0) {
    result = intResult;
  }

  // 处理小数
  if (jiao === 0 && fen === 0) {
    return result || '零元';
  }

  if (jiao > 0) {
    result += digits[jiao] + '角';
  } else if (integerPart > 0) {
    result += '零';
  }

  if (fen > 0) {
    result += digits[fen] + '分';
  }

  return result || '零元';
}

/**
 * 格式化金额为带千分位的字符串
 * 例如: 1234.56 -> "1,234.56元"
 */
export function formatCurrency(amount: number): string {
  if (typeof amount !== 'number' || isNaN(amount)) {
    return '0.00元';
  }

  // 保留两位小数
  const fixed = Math.abs(amount).toFixed(2);

  // 添加千分位
  const parts = fixed.split('.');
  const integerPart = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  const prefix = amount < 0 ? '-' : '';
  return `${prefix}${integerPart}.${parts[1]}元`;
}

/**
 * 翻译单条费用记录为通俗语言
 * @param line 原始费用记录
 * @param glossary 术语字典
 * @param llm LLM翻译器
 * @returns 翻译后的费用记录
 */
export async function translateLine(
  line: StatementLine,
  glossary: Glossary,
  llm: LLMTranslator
): Promise<TranslatedLine> {
  // 1. 翻译项目名称（使用LLM或术语字典）
  const context: TranslationContext = {
    itemName: line.itemName,
    category: categoryToChinese(line.category),
    paymentType: line.paymentType,
    amount: line.amount
  };

  const translationResult = await llm.translateToPlain(line.itemName, context);

  // 2. 获取术语解释（用于悬停提示等）
  const glossaryExplanation = lookupGlossary(line.itemName) ?? undefined;

  // 3. 翻译费用类别为通俗描述
  const plainCategory = getPlainCategoryDescription(line.category);

  // 4. 格式化金额
  const formattedAmount = formatCurrency(line.amount);

  // 5. 生成金额口头描述
  const plainAmountDescriptionText = plainAmountDescription(line.amount);

  return {
    originalLine: line,
    plainItemName: translationResult.plain,
    plainCategory: plainCategory,
    formattedAmount: formattedAmount,
    plainAmountDescription: plainAmountDescriptionText,
    glossaryExplanation
  };
}

/**
 * 获取费用类别的通俗描述
 */
function getPlainCategoryDescription(category: CategoryEnum): string {
  const descriptions: Record<CategoryEnum, string> = {
    [CategoryEnum.MEDICATION]: '这是药品费用',
    [CategoryEnum.EXAMINATION]: '这是检查费用',
    [CategoryEnum.SURGERY]: '这是手术费用',
    [CategoryEnum.BED]: '这是床位费用',
    [CategoryEnum.NURSING]: '这是护理费用',
    [CategoryEnum.MATERIAL]: '这是材料费用',
    [CategoryEnum.TCM]: '这是中医治疗费用',
    [CategoryEnum.LAB]: '这是化验费用',
    [CategoryEnum.IMAGING]: '这是影像检查费用',
    [CategoryEnum.ANESTHESIA]: '这是麻醉费用',
    [CategoryEnum.TREATMENT]: '这是治疗费用',
    [CategoryEnum.OTHER]: '这是其他费用',
    [CategoryEnum.UNKNOWN]: '这是未分类费用'
  };

  return descriptions[category] || '这是医疗费用';
}

/**
 * 同步版本的翻译（仅使用术语字典，不调用LLM）
 * 适用于不需要LLM调用的场景
 */
export function translateLineSync(
  line: StatementLine,
  glossary: Glossary
): TranslatedLine {
  // 1. 查术语字典获取通俗名称
  const glossaryResult = lookupGlossary(line.itemName);
  const plainItemName = glossaryResult
    ? glossaryResult.plain
    : expandGlossary(line.itemName) || line.itemName;

  // 2. 获取术语解释
  const glossaryExplanation = glossaryResult || undefined;

  // 3. 翻译费用类别
  const plainCategory = getPlainCategoryDescription(line.category);

  // 4. 格式化金额
  const formattedAmount = formatCurrency(line.amount);

  // 5. 生成金额口头描述
  const plainAmountDescriptionText = plainAmountDescription(line.amount);

  return {
    originalLine: line,
    plainItemName,
    plainCategory,
    formattedAmount,
    plainAmountDescription: plainAmountDescriptionText,
    glossaryExplanation
  };
}
