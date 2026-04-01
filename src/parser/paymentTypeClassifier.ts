/**
 * 支付类型规则分类器
 * 基于规则识别费用支付类型（自费/医保/自付）
 * 不依赖LLM，使用确定性规则
 */

import * as fs from 'fs';
import * as path from 'path';
import { PaymentTypeEnum } from '../types/statement';

/**
 * logs目录路径
 */
const LOGS_DIR = path.join(__dirname, '..', '..', 'logs');

/**
 * 未知支付类型日志文件路径
 */
const UNKNOWN_PAYMENT_TYPES_LOG = path.join(LOGS_DIR, 'unknown_payment_types.json');

/**
 * 支付类型关键词映射表
 * 将各种可能的支付类型字符串映射到枚举值
 */
const PAYMENT_TYPE_KEYWORDS: Record<string, PaymentTypeEnum> = {
  // 医保相关
  '医保': PaymentTypeEnum.MEDICAL_INSURANCE,
  '医疗保险': PaymentTypeEnum.MEDICAL_INSURANCE,
  '基本医保': PaymentTypeEnum.MEDICAL_INSURANCE,
  '职工医保': PaymentTypeEnum.MEDICAL_INSURANCE,
  '居民医保': PaymentTypeEnum.MEDICAL_INSURANCE,
  '新农合': PaymentTypeEnum.MEDICAL_INSURANCE,
  '农村合作医疗': PaymentTypeEnum.MEDICAL_INSURANCE,
  '统筹支付': PaymentTypeEnum.MEDICAL_INSURANCE,
  '基金支付': PaymentTypeEnum.MEDICAL_INSURANCE,
  '报销': PaymentTypeEnum.MEDICAL_INSURANCE,
  '医保报销': PaymentTypeEnum.MEDICAL_INSURANCE,
  '社保': PaymentTypeEnum.MEDICAL_INSURANCE,

  // 自付相关（医保报销后个人支付部分）
  '自付': PaymentTypeEnum.OUT_OF_POCKET,
  '个人自付': PaymentTypeEnum.OUT_OF_POCKET,
  '自付一': PaymentTypeEnum.OUT_OF_POCKET,
  '自付二': PaymentTypeEnum.OUT_OF_POCKET,
  '自付比例': PaymentTypeEnum.OUT_OF_POCKET,
  '个人负担': PaymentTypeEnum.OUT_OF_POCKET,
  '个人支付': PaymentTypeEnum.OUT_OF_POCKET,
  '共付': PaymentTypeEnum.OUT_OF_POCKET,
  '按比例自付': PaymentTypeEnum.OUT_OF_POCKET,

  // 自费相关（不在医保范围内）
  '自费': PaymentTypeEnum.SELF_PAY,
  '全自费': PaymentTypeEnum.SELF_PAY,
  '自费项目': PaymentTypeEnum.SELF_PAY,
  '非医保': PaymentTypeEnum.SELF_PAY,
  '不报销': PaymentTypeEnum.SELF_PAY,
  '现金': PaymentTypeEnum.SELF_PAY,
  '个人现金': PaymentTypeEnum.SELF_PAY,
  '账户支付': PaymentTypeEnum.SELF_PAY,

  // 政府补贴
  '政府补贴': PaymentTypeEnum.GOVERNMENT_SUBSIDY,
  '财政补贴': PaymentTypeEnum.GOVERNMENT_SUBSIDY,
  '专项补贴': PaymentTypeEnum.GOVERNMENT_SUBSIDY,
  '民政补贴': PaymentTypeEnum.GOVERNMENT_SUBSIDY,
  '救助': PaymentTypeEnum.GOVERNMENT_SUBSIDY,
  '医疗救助': PaymentTypeEnum.GOVERNMENT_SUBSIDY,
  '优抚': PaymentTypeEnum.GOVERNMENT_SUBSIDY,
};

/**
 * 全额自费项目关键词
 * 常见不在医保报销范围内的项目
 */
const SELF_PAY_ITEM_KEYWORDS = [
  // 特殊药品
  '进口', '原研', '合资', '特效', '高档',
  // 美容整形
  '美容', '整形', '美白', '脱毛', '植发', '抽脂',
  // 口腔美容
  '烤瓷', '种植牙', '正畸', '隐形矫正', '牙贴面',
  // 康复保健
  '保健', '健身', '按摩', 'spa', '养生',
  // 特殊服务
  '特需', 'VIP', '贵宾', '专家特需', '高端病房',
  // 辅助生殖
  '试管婴儿', '人工受精', '胚胎移植', '辅助生殖',
  // 第三方服务
  '陪护', '护工', '家政', '转运', '救护车',
  // 其他自费
  '病历复印', '会诊费', '点名费', '空调费', '取暖费',
];

/**
 * 医保优先项目关键词
 * 通常在医保范围内的项目
 */
const INSURANCE_PRIORITY_KEYWORDS = [
  // 基本医疗
  '检查', '检验', '化验', '影像', '心电', '超声',
  '手术', '治疗', '护理', '床位', '诊查',
  '药品', '西药', '中成药', '中药饮片',
  '麻醉', '输血', '吸氧', '注射', '输液',
  '介入', '穿刺', '活检', '换药', '拆线',
  // 住院基本
  '住院', '病房', 'ICU', 'CCU', '急救',
];

/**
 * 确保logs目录存在
 */
function ensureLogsDir(): void {
  if (!fs.existsSync(LOGS_DIR)) {
    fs.mkdirSync(LOGS_DIR, { recursive: true });
  }
}

/**
 * 记录未知支付类型到日志文件
 */
function logUnknownPaymentType(value: string, itemName: string): void {
  ensureLogsDir();

  let unknownTypes: Array<{ value: string; itemName: string; timestamp: string }> = [];

  try {
    if (fs.existsSync(UNKNOWN_PAYMENT_TYPES_LOG)) {
      const content = fs.readFileSync(UNKNOWN_PAYMENT_TYPES_LOG, 'utf-8');
      unknownTypes = JSON.parse(content);
    }
  } catch (error) {
    // 文件不存在或解析失败，从头开始
  }

  // 检查是否已存在相同记录
  const exists = unknownTypes.some(
    (item) => item.value === value && item.itemName === itemName
  );

  if (!exists) {
    unknownTypes.push({
      value,
      itemName,
      timestamp: new Date().toISOString(),
    });

    // 限制日志大小，最多保留100条
    if (unknownTypes.length > 100) {
      unknownTypes = unknownTypes.slice(-100);
    }

    try {
      fs.writeFileSync(
        UNKNOWN_PAYMENT_TYPES_LOG,
        JSON.stringify(unknownTypes, null, 2),
        'utf-8'
      );
    } catch (error) {
      console.error(`[支付类型分类器] 记录未知支付类型失败: ${error}`);
    }
  }
}

/**
 * 根据支付类型字符串解析为枚举值
 * @param rawValue 原始支付类型字符串
 * @returns 支付类型枚举
 */
export function parsePaymentType(rawValue: string): PaymentTypeEnum {
  if (!rawValue || typeof rawValue !== 'string') {
    return PaymentTypeEnum.UNKNOWN;
  }

  const normalized = rawValue.trim();

  if (!normalized) {
    return PaymentTypeEnum.UNKNOWN;
  }

  // 精确匹配关键词映射
  const upperNormalized = normalized.toUpperCase();
  const lowerNormalized = normalized.toLowerCase();

  // 遍历关键词映射表进行匹配
  for (const [keyword, paymentType] of Object.entries(PAYMENT_TYPE_KEYWORDS)) {
    if (
      upperNormalized.includes(keyword.toUpperCase()) ||
      lowerNormalized.includes(keyword.toLowerCase())
    ) {
      return paymentType;
    }
  }

  // 无法识别，记录到日志
  logUnknownPaymentType(normalized, '');

  return PaymentTypeEnum.UNKNOWN;
}

/**
 * 根据项目名称推断支付类型
 * @param itemName 项目名称
 * @returns 推断的支付类型枚举
 */
export function inferPaymentTypeByItemName(itemName: string): PaymentTypeEnum {
  if (!itemName || typeof itemName !== 'string') {
    return PaymentTypeEnum.UNKNOWN;
  }

  const normalized = itemName.trim();

  if (!normalized) {
    return PaymentTypeEnum.UNKNOWN;
  }

  const upperNormalized = normalized.toUpperCase();
  const lowerNormalized = normalized.toLowerCase();

  // 检查是否全额自费项目
  for (const keyword of SELF_PAY_ITEM_KEYWORDS) {
    if (
      upperNormalized.includes(keyword.toUpperCase()) ||
      lowerNormalized.includes(keyword.toLowerCase())
    ) {
      return PaymentTypeEnum.SELF_PAY;
    }
  }

  // 医保优先项目，保持UNKNOWN（由原始数据决定）
  // 这里不做正向判断，只在全额自费场景下做排除
  for (const keyword of INSURANCE_PRIORITY_KEYWORDS) {
    if (
      upperNormalized.includes(keyword.toUpperCase()) ||
      lowerNormalized.includes(keyword.toLowerCase())
    ) {
      // 医保优先项目不直接推断，保持UNKNOWN让外部决定
      return PaymentTypeEnum.UNKNOWN;
    }
  }

  return PaymentTypeEnum.UNKNOWN;
}

/**
 * 综合解析支付类型
 * 结合原始值和项目名称推断
 * @param rawValue 原始支付类型字符串
 * @param itemName 项目名称（可选，用于辅助推断）
 * @returns 支付类型枚举
 */
export function classifyPaymentType(
  rawValue: string,
  itemName?: string
): PaymentTypeEnum {
  // 首先尝试直接解析原始值
  const directParse = parsePaymentType(rawValue);

  if (directParse !== PaymentTypeEnum.UNKNOWN) {
    return directParse;
  }

  // 如果原始值无法解析，尝试根据项目名称推断
  if (itemName) {
    const inferred = inferPaymentTypeByItemName(itemName);

    if (inferred !== PaymentTypeEnum.UNKNOWN) {
      return inferred;
    }
  }

  // 无法确定，记录未知
  if (rawValue && rawValue.trim()) {
    logUnknownPaymentType(rawValue.trim(), itemName || '');
  }

  return PaymentTypeEnum.UNKNOWN;
}

/**
 * 获取支付类型的中文描述
 */
export function getPaymentTypeDescription(type: PaymentTypeEnum): string {
  const descriptions: Record<PaymentTypeEnum, string> = {
    [PaymentTypeEnum.SELF_PAY]: '自费（不在医保报销范围）',
    [PaymentTypeEnum.MEDICAL_INSURANCE]: '医保报销（由医保基金支付）',
    [PaymentTypeEnum.OUT_OF_POCKET]: '自付（医保报销后需个人支付的部分）',
    [PaymentTypeEnum.GOVERNMENT_SUBSIDY]: '政府补贴（政府专项补贴支付）',
    [PaymentTypeEnum.UNKNOWN]: '未知',
  };
  return descriptions[type] || '未知';
}

/**
 * 获取支付类型简称
 */
export function getPaymentTypeShortName(type: PaymentTypeEnum): string {
  const shortNames: Record<PaymentTypeEnum, string> = {
    [PaymentTypeEnum.SELF_PAY]: '自费',
    [PaymentTypeEnum.MEDICAL_INSURANCE]: '医保',
    [PaymentTypeEnum.OUT_OF_POCKET]: '自付',
    [PaymentTypeEnum.GOVERNMENT_SUBSIDY]: '补贴',
    [PaymentTypeEnum.UNKNOWN]: '未知',
  };
  return shortNames[type] || '未知';
}

/**
 * 解析支付金额字符串
 * 处理各种可能的金额格式
 */
export function parsePaymentAmount(value: string | number): number {
  if (typeof value === 'number') {
    return isNaN(value) ? 0 : Math.abs(value);
  }

  if (!value || typeof value !== 'string') {
    return 0;
  }

  // 移除货币符号、千分位分隔符、空格
  const cleaned = value.replace(/[¥￥$,\s，、]/g, '');

  // 处理负数（可能表示退款）
  const isNegative = cleaned.startsWith('-') || cleaned.startsWith('(');
  const absCleaned = cleaned.replace(/^-|^\(|\)$/g, '');

  const num = parseFloat(absCleaned);
  const result = isNaN(num) ? 0 : Math.abs(num);

  return isNegative ? -result : result;
}

/**
 * 支付类型分类结果详情
 */
export interface PaymentTypeClassificationResult {
  /** 分类结果 */
  paymentType: PaymentTypeEnum;
  /** 分类类型中文名 */
  paymentTypeChinese: string;
  /** 是否通过原始值解析 */
  fromRawValue: boolean;
  /** 是否通过项目名称推断 */
  fromItemInference: boolean;
  /** 匹配的原始值 */
  matchedRawValue?: string;
  /** 推断使用的项目名称 */
  inferredFromItem?: string;
}

/**
 * 获取详细分类结果
 */
export function classifyPaymentTypeWithDetails(
  rawValue: string,
  itemName?: string
): PaymentTypeClassificationResult {
  // 首先尝试直接解析
  const directParse = parsePaymentType(rawValue);

  if (directParse !== PaymentTypeEnum.UNKNOWN) {
    return {
      paymentType: directParse,
      paymentTypeChinese: getPaymentTypeDescription(directParse),
      fromRawValue: true,
      fromItemInference: false,
      matchedRawValue: rawValue,
    };
  }

  // 尝试根据项目名称推断
  if (itemName) {
    const inferred = inferPaymentTypeByItemName(itemName);

    if (inferred !== PaymentTypeEnum.UNKNOWN) {
      return {
        paymentType: inferred,
        paymentTypeChinese: getPaymentTypeDescription(inferred),
        fromRawValue: false,
        fromItemInference: true,
        inferredFromItem: itemName,
      };
    }
  }

  // 无法确定
  return {
    paymentType: PaymentTypeEnum.UNKNOWN,
    paymentTypeChinese: getPaymentTypeDescription(PaymentTypeEnum.UNKNOWN),
    fromRawValue: false,
    fromItemInference: false,
  };
}

/**
 * 测试支付类型识别
 */
export function testPaymentTypeClassification(): void {
  const testCases: Array<{ rawValue: string; itemName?: string; expected: PaymentTypeEnum }> = [
    // 医保相关
    { rawValue: '医保', expected: PaymentTypeEnum.MEDICAL_INSURANCE },
    { rawValue: '医疗保险', expected: PaymentTypeEnum.MEDICAL_INSURANCE },
    { rawValue: '基本医保', expected: PaymentTypeEnum.MEDICAL_INSURANCE },
    { rawValue: '职工医保', expected: PaymentTypeEnum.MEDICAL_INSURANCE },
    { rawValue: '居民医保', expected: PaymentTypeEnum.MEDICAL_INSURANCE },
    { rawValue: '新农合', expected: PaymentTypeEnum.MEDICAL_INSURANCE },
    { rawValue: '统筹支付', expected: PaymentTypeEnum.MEDICAL_INSURANCE },
    { rawValue: '报销', expected: PaymentTypeEnum.MEDICAL_INSURANCE },

    // 自付相关
    { rawValue: '自付', expected: PaymentTypeEnum.OUT_OF_POCKET },
    { rawValue: '个人自付', expected: PaymentTypeEnum.OUT_OF_POCKET },
    { rawValue: '自付一', expected: PaymentTypeEnum.OUT_OF_POCKET },
    { rawValue: '自付二', expected: PaymentTypeEnum.OUT_OF_POCKET },
    { rawValue: '个人负担', expected: PaymentTypeEnum.OUT_OF_POCKET },
    { rawValue: '个人支付', expected: PaymentTypeEnum.OUT_OF_POCKET },

    // 自费相关
    { rawValue: '自费', expected: PaymentTypeEnum.SELF_PAY },
    { rawValue: '全自费', expected: PaymentTypeEnum.SELF_PAY },
    { rawValue: '非医保', expected: PaymentTypeEnum.SELF_PAY },
    { rawValue: '不报销', expected: PaymentTypeEnum.SELF_PAY },
    { rawValue: '现金', expected: PaymentTypeEnum.SELF_PAY },

    // 项目名称推断
    { rawValue: '', itemName: '进口药品', expected: PaymentTypeEnum.SELF_PAY },
    { rawValue: '', itemName: '种植牙', expected: PaymentTypeEnum.SELF_PAY },
    { rawValue: '', itemName: '美容手术', expected: PaymentTypeEnum.SELF_PAY },
    { rawValue: '', itemName: '特需病房', expected: PaymentTypeEnum.SELF_PAY },

    // 未知
    { rawValue: '', itemName: '', expected: PaymentTypeEnum.UNKNOWN },
    { rawValue: '未知类型', itemName: '', expected: PaymentTypeEnum.UNKNOWN },
  ];

  console.log('=== 支付类型分类测试 ===\n');

  let correct = 0;
  const results: Array<{ pass: boolean; test: typeof testCases[0]; actual: PaymentTypeEnum }> = [];

  for (const tc of testCases) {
    const actual = classifyPaymentType(tc.rawValue, tc.itemName);
    const isCorrect = actual === tc.expected;
    if (isCorrect) correct++;

    results.push({ pass: isCorrect, test: tc, actual });

    const status = isCorrect ? '✓' : '✗';
    const itemInfo = tc.itemName ? ` (项目: ${tc.itemName})` : '';
    console.log(`${status} "${tc.rawValue}"${itemInfo}`);
    console.log(`   期望: ${tc.expected}, 实际: ${actual}`);
    if (!isCorrect) {
      const details = classifyPaymentTypeWithDetails(tc.rawValue, tc.itemName);
      console.log(`   详情: ${JSON.stringify(details, null, 2)}`);
    }
    console.log();
  }

  console.log(`\n正确率: ${correct}/${testCases.length} (${(correct / testCases.length * 100).toFixed(1)}%)`);

  // 测试金额解析
  console.log('\n=== 支付金额解析测试 ===\n');

  const amountTests = [
    { input: '1234.56', expected: 1234.56 },
    { input: '¥1,234.56', expected: 1234.56 },
    { input: '¥1234.56', expected: 1234.56 },
    { input: '1,234.56', expected: 1234.56 },
    { input: '(100.00)', expected: -100 },
    { input: '-50', expected: -50 },
    { input: '', expected: 0 },
  ];

  for (const at of amountTests) {
    const result = parsePaymentAmount(at.input);
    const pass = Math.abs(result - at.expected) < 0.01;
    console.log(`${pass ? '✓' : '✗'} "${at.input}" => ${result} (期望: ${at.expected})`);
  }
}

// 运行测试
if (require.main === module) {
  testPaymentTypeClassification();
}
