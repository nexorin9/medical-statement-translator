/**
 * 结算单全文翻译器
 * 将完整结算单翻译为通俗语言
 */

import {
  StatementDocument,
  StatementLine,
  PaymentTypeEnum,
  paymentTypeToChinese
} from '../types/statement';
import {
  TranslatedLine,
  translateLine,
  translateLineSync,
  formatCurrency,
  plainAmountDescription
} from './lineTranslator';

// Re-export TranslatedLine for use by other modules
export { TranslatedLine } from './lineTranslator';
import {
  LLMTranslator,
  createLLMTranslator
} from './llmInterface';
import { Glossary, MEDICAL_GLOSSARY } from './glossary';

/**
 * 翻译后的结算单元数据
 */
export interface TranslatedMetadata {
  /** 结算单号 */
  statementNumber?: string;
  /** 医院名称 */
  hospitalName?: string;
  /** 科室名称 */
  departmentName?: string;
  /** 入院日期 */
  admissionDate?: string;
  /** 出院日期 */
  dischargeDate?: string;
  /** 结算日期 */
  settlementDate?: string;
  /** 住院天数 */
  hospitalDays?: number;
  /** 通俗化描述 */
  plainDescription: string;
}

/**
 * 翻译后的患者信息
 */
export interface TranslatedPatient {
  /** 患者姓名（脱敏） */
  name?: string;
  /** 性别 */
  gender?: string;
  /** 年龄 */
  age?: number;
  /** 住院/门诊号 */
  medicalRecordNumber?: string;
  /** 通俗化描述 */
  plainDescription: string;
}

/**
 * 费用类别统计
 */
export interface CategoryStatistic {
  /** 费用类别 */
  category: string;
  /** 类别中文名 */
  categoryChinese: string;
  /** 总金额 */
  totalAmount: number;
  /** 格式化金额 */
  formattedAmount: string;
  /** 记录条数 */
  lineCount: number;
  /** 占比 */
  percentage: number;
}

/**
 * 支付类型统计
 */
export interface PaymentTypeStatistic {
  /** 支付类型 */
  paymentType: PaymentTypeEnum;
  /** 支付类型中文名 */
  paymentTypeChinese: string;
  /** 总金额 */
  totalAmount: number;
  /** 格式化金额 */
  formattedAmount: string;
  /** 占比 */
  percentage: number;
}

/**
 * 翻译后的汇总统计
 */
export interface TranslatedSummary {
  /** 总费用 */
  totalAmount: number;
  /** 格式化总费用 */
  formattedTotalAmount: string;
  /** 自费总额 */
  selfPayAmount: number;
  /** 格式化自费金额 */
  formattedSelfPayAmount: string;
  /** 医保报销总额 */
  medicalInsuranceAmount: number;
  /** 格式化医保金额 */
  formattedMedicalInsuranceAmount: string;
  /** 个人自付总额 */
  outOfPocketAmount: number;
  /** 格式化自付金额 */
  formattedOutOfPocketAmount: string;
  /** 政府补贴总额 */
  governmentSubsidyAmount: number;
  /** 格式化补贴金额 */
  formattedGovernmentSubsidyAmount: string;
  /** 费用记录总数 */
  lineCount: number;
  /** 费用类别统计 */
  categoryStatistics: CategoryStatistic[];
  /** 支付类型统计 */
  paymentTypeStatistics: PaymentTypeStatistic[];
}

/**
 * 完整翻译后的结算单
 */
export interface TranslatedDocument {
  /** 原始结算单 */
  originalDocument: StatementDocument;
  /** 翻译后的元数据 */
  metadata: TranslatedMetadata;
  /** 翻译后的患者信息 */
  patient: TranslatedPatient;
  /** 翻译后的费用明细 */
  lines: TranslatedLine[];
  /** 翻译后的汇总统计 */
  summary: TranslatedSummary;
  /** 通俗语言总结 */
  plainLanguageSummary: string;
  /** 使用的翻译器名称 */
  translatorName: string;
}

/**
 * 生成结算单元数据的通俗描述
 */
function generateMetadataPlainDescription(doc: StatementDocument): string {
  const parts: string[] = [];

  if (doc.metadata.hospitalName) {
    parts.push(`在${doc.metadata.hospitalName}`);
  }

  if (doc.metadata.departmentName) {
    parts.push(`${doc.metadata.departmentName}科`);
  }

  if (doc.metadata.admissionDate && doc.metadata.dischargeDate) {
    parts.push(`于${doc.metadata.admissionDate}至${doc.metadata.dischargeDate}`);
  } else if (doc.metadata.settlementDate) {
    parts.push(`于${doc.metadata.settlementDate}结算`);
  }

  if (doc.metadata.hospitalDays) {
    parts.push(`共住院${doc.metadata.hospitalDays}天`);
  }

  return parts.length > 0 ? parts.join('，') : '医保结算单';
}

/**
 * 生成患者信息的通俗描述
 */
function generatePatientPlainDescription(patient: StatementDocument['patient']): string {
  const parts: string[] = [];

  if (patient.name) {
    parts.push(`患者${patient.name}`);
  }

  if (patient.gender && patient.age) {
    parts.push(`，${patient.gender}性，${patient.age}岁`);
  } else if (patient.gender) {
    parts.push(`，${patient.gender}性`);
  } else if (patient.age) {
    parts.push(`，${patient.age}岁`);
  }

  if (patient.medicalRecordNumber) {
    parts.push(`，病案号${patient.medicalRecordNumber}`);
  }

  return parts.length > 0 ? parts.join('') : '患者信息';
}

/**
 * 计算费用类别统计
 */
function calculateCategoryStatistics(lines: StatementLine[], totalAmount: number): CategoryStatistic[] {
  const categoryMap = new Map<string, { amount: number; count: number }>();

  for (const line of lines) {
    const categoryKey = line.category;
    const existing = categoryMap.get(categoryKey) || { amount: 0, count: 0 };
    existing.amount += line.amount;
    existing.count += 1;
    categoryMap.set(categoryKey, existing);
  }

  const statistics: CategoryStatistic[] = [];
  const categoryChineseMap: Record<string, string> = {
    'MEDICATION': '药品费',
    'EXAMINATION': '检查费',
    'SURGERY': '手术费',
    'BED': '床位费',
    'NURSING': '护理费',
    'MATERIAL': '材料费',
    'TCM': '中医治疗',
    'LAB': '化验费',
    'IMAGING': '影像检查',
    'ANESTHESIA': '麻醉费',
    'TREATMENT': '治疗费',
    'OTHER': '其他',
    'UNKNOWN': '未知'
  };

  for (const [category, data] of categoryMap.entries()) {
    statistics.push({
      category,
      categoryChinese: categoryChineseMap[category] || category,
      totalAmount: data.amount,
      formattedAmount: formatCurrency(data.amount),
      lineCount: data.count,
      percentage: totalAmount > 0 ? (data.amount / totalAmount) * 100 : 0
    });
  }

  // 按金额降序排列
  return statistics.sort((a, b) => b.totalAmount - a.totalAmount);
}

/**
 * 计算支付类型统计
 */
function calculatePaymentTypeStatistics(lines: StatementLine[], totalAmount: number): PaymentTypeStatistic[] {
  const typeMap = new Map<PaymentTypeEnum, number>();

  for (const line of lines) {
    const existing = typeMap.get(line.paymentType) || 0;
    typeMap.set(line.paymentType, existing + line.amount);
  }

  const statistics: PaymentTypeStatistic[] = [];

  for (const [paymentType, amount] of typeMap.entries()) {
    statistics.push({
      paymentType,
      paymentTypeChinese: paymentTypeToChinese(paymentType),
      totalAmount: amount,
      formattedAmount: formatCurrency(amount),
      percentage: totalAmount > 0 ? (amount / totalAmount) * 100 : 0
    });
  }

  // 按金额降序排列
  return statistics.sort((a, b) => b.totalAmount - a.totalAmount);
}

/**
 * 生成通俗语言总结
 */
function generatePlainLanguageSummary(
  totalAmount: number,
  selfPayAmount: number,
  medicalInsuranceAmount: number,
  outOfPocketAmount: number,
  governmentSubsidyAmount: number,
  lineCount: number
): string {
  const parts: string[] = [];

  // 总费用描述
  if (totalAmount > 0) {
    parts.push(`本次医疗费用总计${formatCurrency(totalAmount)}（${plainAmountDescription(totalAmount)}）`);
  }

  // 医保报销描述
  if (medicalInsuranceAmount > 0) {
    parts.push(`其中医保报销${formatCurrency(medicalInsuranceAmount)}`);
  }

  // 自付描述
  if (outOfPocketAmount > 0) {
    parts.push(`个人自付${formatCurrency(outOfPocketAmount)}`);
  }

  // 自费描述
  if (selfPayAmount > 0) {
    parts.push(`自费${formatCurrency(selfPayAmount)}`);
  }

  // 政府补贴描述
  if (governmentSubsidyAmount > 0) {
    parts.push(`政府补贴${formatCurrency(governmentSubsidyAmount)}`);
  }

  // 费用明细条数
  if (lineCount > 0) {
    parts.push(`，共${lineCount}项费用明细`);
  }

  // 生成一句话总结
  if (medicalInsuranceAmount > 0 && outOfPocketAmount > 0) {
    const actualPaid = outOfPocketAmount + selfPayAmount;
    return `本次住院总费用${formatCurrency(totalAmount)}，其中医保报销${formatCurrency(medicalInsuranceAmount)}，` +
      `您个人需支付${formatCurrency(actualPaid)}（含自付${formatCurrency(outOfPocketAmount)}和自费${formatCurrency(selfPayAmount)}）。`;
  } else if (medicalInsuranceAmount > 0) {
    return `本次住院总费用${formatCurrency(totalAmount)}，由医保全额报销，您无需自付任何费用。`;
  } else if (selfPayAmount > 0) {
    return `本次住院总费用${formatCurrency(totalAmount)}，需全额自费。`;
  }

  return parts.join('，') + '。';
}

/**
 * 翻译完整结算单（异步版本，使用LLM）
 * @param doc 原始结算单
 * @param llm LLM翻译器实例
 * @param glossary 术语字典
 * @returns 翻译后的结算单
 */
export async function translateDocument(
  doc: StatementDocument,
  llm: LLMTranslator,
  glossary: Glossary = MEDICAL_GLOSSARY
): Promise<TranslatedDocument> {
  // 1. 翻译元数据
  const metadata: TranslatedMetadata = {
    statementNumber: doc.metadata.statementNumber,
    hospitalName: doc.metadata.hospitalName,
    departmentName: doc.metadata.departmentName,
    admissionDate: doc.metadata.admissionDate,
    dischargeDate: doc.metadata.dischargeDate,
    settlementDate: doc.metadata.settlementDate,
    hospitalDays: doc.metadata.hospitalDays,
    plainDescription: generateMetadataPlainDescription(doc)
  };

  // 2. 翻译患者信息
  const patient: TranslatedPatient = {
    name: doc.patient.name,
    gender: doc.patient.gender ? (doc.patient.gender === '男' ? '男' : doc.patient.gender === '女' ? '女' : '未知') : undefined,
    age: doc.patient.age,
    medicalRecordNumber: doc.patient.medicalRecordNumber,
    plainDescription: generatePatientPlainDescription(doc.patient)
  };

  // 3. 翻译每条费用记录
  const translatedLines: TranslatedLine[] = [];
  for (const line of doc.lines) {
    const translatedLine = await translateLine(line, glossary, llm);
    translatedLines.push(translatedLine);
  }

  // 4. 计算汇总统计
  const summary = doc.summary;
  const categoryStatistics = calculateCategoryStatistics(doc.lines, summary.totalAmount);
  const paymentTypeStatistics = calculatePaymentTypeStatistics(doc.lines, summary.totalAmount);

  const translatedSummary: TranslatedSummary = {
    totalAmount: summary.totalAmount,
    formattedTotalAmount: formatCurrency(summary.totalAmount),
    selfPayAmount: summary.selfPayAmount,
    formattedSelfPayAmount: formatCurrency(summary.selfPayAmount),
    medicalInsuranceAmount: summary.medicalInsuranceAmount,
    formattedMedicalInsuranceAmount: formatCurrency(summary.medicalInsuranceAmount),
    outOfPocketAmount: summary.outOfPocketAmount,
    formattedOutOfPocketAmount: formatCurrency(summary.outOfPocketAmount),
    governmentSubsidyAmount: summary.governmentSubsidyAmount,
    formattedGovernmentSubsidyAmount: formatCurrency(summary.governmentSubsidyAmount),
    lineCount: summary.lineCount,
    categoryStatistics,
    paymentTypeStatistics
  };

  // 5. 生成通俗语言总结
  const plainLanguageSummary = generatePlainLanguageSummary(
    summary.totalAmount,
    summary.selfPayAmount,
    summary.medicalInsuranceAmount,
    summary.outOfPocketAmount,
    summary.governmentSubsidyAmount,
    summary.lineCount
  );

  return {
    originalDocument: doc,
    metadata,
    patient,
    lines: translatedLines,
    summary: translatedSummary,
    plainLanguageSummary,
    translatorName: llm.getName()
  };
}

/**
 * 翻译完整结算单（同步版本，仅使用术语字典）
 * 适用于不需要LLM调用的场景
 * @param doc 原始结算单
 * @param glossary 术语字典
 * @returns 翻译后的结算单
 */
export function translateDocumentSync(
  doc: StatementDocument,
  glossary: Glossary = MEDICAL_GLOSSARY
): TranslatedDocument {
  // 1. 翻译元数据
  const metadata: TranslatedMetadata = {
    statementNumber: doc.metadata.statementNumber,
    hospitalName: doc.metadata.hospitalName,
    departmentName: doc.metadata.departmentName,
    admissionDate: doc.metadata.admissionDate,
    dischargeDate: doc.metadata.dischargeDate,
    settlementDate: doc.metadata.settlementDate,
    hospitalDays: doc.metadata.hospitalDays,
    plainDescription: generateMetadataPlainDescription(doc)
  };

  // 2. 翻译患者信息
  const patient: TranslatedPatient = {
    name: doc.patient.name,
    gender: doc.patient.gender ? (doc.patient.gender === '男' ? '男' : doc.patient.gender === '女' ? '女' : '未知') : undefined,
    age: doc.patient.age,
    medicalRecordNumber: doc.patient.medicalRecordNumber,
    plainDescription: generatePatientPlainDescription(doc.patient)
  };

  // 3. 翻译每条费用记录（同步版本）
  const translatedLines: TranslatedLine[] = [];
  for (const line of doc.lines) {
    const translatedLine = translateLineSync(line, glossary);
    translatedLines.push(translatedLine);
  }

  // 4. 计算汇总统计
  const summary = doc.summary;
  const categoryStatistics = calculateCategoryStatistics(doc.lines, summary.totalAmount);
  const paymentTypeStatistics = calculatePaymentTypeStatistics(doc.lines, summary.totalAmount);

  const translatedSummary: TranslatedSummary = {
    totalAmount: summary.totalAmount,
    formattedTotalAmount: formatCurrency(summary.totalAmount),
    selfPayAmount: summary.selfPayAmount,
    formattedSelfPayAmount: formatCurrency(summary.selfPayAmount),
    medicalInsuranceAmount: summary.medicalInsuranceAmount,
    formattedMedicalInsuranceAmount: formatCurrency(summary.medicalInsuranceAmount),
    outOfPocketAmount: summary.outOfPocketAmount,
    formattedOutOfPocketAmount: formatCurrency(summary.outOfPocketAmount),
    governmentSubsidyAmount: summary.governmentSubsidyAmount,
    formattedGovernmentSubsidyAmount: formatCurrency(summary.governmentSubsidyAmount),
    lineCount: summary.lineCount,
    categoryStatistics,
    paymentTypeStatistics
  };

  // 5. 生成通俗语言总结
  const plainLanguageSummary = generatePlainLanguageSummary(
    summary.totalAmount,
    summary.selfPayAmount,
    summary.medicalInsuranceAmount,
    summary.outOfPocketAmount,
    summary.governmentSubsidyAmount,
    summary.lineCount
  );

  return {
    originalDocument: doc,
    metadata,
    patient,
    lines: translatedLines,
    summary: translatedSummary,
    plainLanguageSummary,
    translatorName: '本地术语字典（同步模式）'
  };
}

/**
 * 创建默认的翻译器实例
 */
export function createDefaultDocumentTranslator(): LLMTranslator {
  return createLLMTranslator();
}