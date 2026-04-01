/**
 * 费用类别枚举
 * 定义医疗费用的主要分类
 */
export enum CategoryEnum {
  /** 药品费 - 西药、中成药、中药饮片等 */
  MEDICATION = 'MEDICATION',
  /** 检查费 - 影像、化验、心电等诊断检查 */
  EXAMINATION = 'EXAMINATION',
  /** 手术费 - 各类手术治疗费用 */
  SURGERY = 'SURGERY',
  /** 床位费 - 住院床位租用费 */
  BED = 'BED',
  /** 护理费 - 各级护理服务费用 */
  NURSING = 'NURSING',
  /** 材料费 - 医用耗材、植入物等 */
  MATERIAL = 'MATERIAL',
  /** 中医治疗 - 针灸、推拿、正骨等 */
  TCM = 'TCM',
  /** 化验费 - 各类检验项目 */
  LAB = 'LAB',
  /** 影像检查 - X光、CT、MRI、超声等 */
  IMAGING = 'IMAGING',
  /** 麻醉费 - 手术麻醉相关费用 */
  ANESTHESIA = 'ANESTHESIA',
  /** 治疗费 - 各类治疗服务 */
  TREATMENT = 'TREATMENT',
  /** 其他费用 - 无法归类的其他费用 */
  OTHER = 'OTHER',
  /** 未知类别 - 无法识别的费用 */
  UNKNOWN = 'UNKNOWN'
}

/**
 * 支付类型枚举
 * 定义费用的支付方类型
 */
export enum PaymentTypeEnum {
  /** 全额自费 - 不在医保报销范围内 */
  SELF_PAY = 'SELF_PAY',
  /** 医保报销 - 由医保基金支付 */
  MEDICAL_INSURANCE = 'MEDICAL_INSURANCE',
  /** 个人自付 - 医保报销后需个人支付的部分 */
  OUT_OF_POCKET = 'OUT_OF_POCKET',
  /** 政府补贴 - 政府专项补贴支付 */
  GOVERNMENT_SUBSIDY = 'GOVERNMENT_SUBSIDY',
  /** 未知支付类型 */
  UNKNOWN = 'UNKNOWN'
}

/**
 * 单条费用记录接口
 * 代表结算单中的每一行费用明细
 */
export interface StatementLine {
  /** 项目名称 */
  itemName: string;
  /** 费用类别 */
  category: CategoryEnum;
  /** 金额（元） */
  amount: number;
  /** 支付类型 */
  paymentType: PaymentTypeEnum;
  /** 单位（如：盒、次、床日） */
  unit?: string;
  /** 数量 */
  quantity?: number;
  /** 单价（元）- 可选，部分结算单有此字段 */
  unitPrice?: number;
  /** 规格/型号 - 可选，如药品规格 */
  specification?: string;
  /** 原始支付类型值（用于处理未识别的类型） */
  rawPaymentType?: string;
  /** 原始类别值（用于处理未识别的类别） */
  rawCategory?: string;
}

/**
 * 患者信息接口
 */
export interface PatientInfo {
  /** 患者姓名 */
  name?: string;
  /** 性别 */
  gender?: '男' | '女' | '未知';
  /** 年龄 */
  age?: number;
  /** 身份证号（脱敏） */
  idNumber?: string;
  /** 医保卡号 */
  insuranceCardNumber?: string;
  /** 住院/门诊号 */
  medicalRecordNumber?: string;
}

/**
 * 结算单元数据接口
 */
export interface StatementMetadata {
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
}

/**
 * 汇总统计接口
 */
export interface StatementSummary {
  /** 总费用 */
  totalAmount: number;
  /** 自费总额 */
  selfPayAmount: number;
  /** 医保报销总额 */
  medicalInsuranceAmount: number;
  /** 个人自付总额 */
  outOfPocketAmount: number;
  /** 政府补贴总额 */
  governmentSubsidyAmount: number;
  /** 费用记录总数 */
  lineCount: number;
}

/**
 * 完整结算单接口
 * 代表一份完整的医保结算单
 */
export interface StatementDocument {
  /** 元数据信息 */
  metadata: StatementMetadata;
  /** 患者信息 */
  patient: PatientInfo;
  /** 费用明细列表 */
  lines: StatementLine[];
  /** 汇总统计 */
  summary: StatementSummary;
  /** 原始文件名 */
  sourceFile?: string;
  /** 解析是否成功 */
  parseSuccess: boolean;
  /** 解析错误信息（如有） */
  parseError?: string;
}

/**
 * 创建空结算单摘要的工厂函数
 */
export function createEmptySummary(): StatementSummary {
  return {
    totalAmount: 0,
    selfPayAmount: 0,
    medicalInsuranceAmount: 0,
    outOfPocketAmount: 0,
    governmentSubsidyAmount: 0,
    lineCount: 0
  };
}

/**
 * 创建空结算单文档的工厂函数
 */
export function createEmptyDocument(sourceFile?: string): StatementDocument {
  return {
    metadata: {},
    patient: {},
    lines: [],
    summary: createEmptySummary(),
    sourceFile,
    parseSuccess: true
  };
}

/**
 * 支付类型转换为中文描述
 */
export function paymentTypeToChinese(type: PaymentTypeEnum): string {
  const map: Record<PaymentTypeEnum, string> = {
    [PaymentTypeEnum.SELF_PAY]: '自费',
    [PaymentTypeEnum.MEDICAL_INSURANCE]: '医保',
    [PaymentTypeEnum.OUT_OF_POCKET]: '自付',
    [PaymentTypeEnum.GOVERNMENT_SUBSIDY]: '政府补贴',
    [PaymentTypeEnum.UNKNOWN]: '未知'
  };
  return map[type] || '未知';
}

/**
 * 费用类别转换为中文描述
 */
export function categoryToChinese(category: CategoryEnum): string {
  const map: Record<CategoryEnum, string> = {
    [CategoryEnum.MEDICATION]: '药品费',
    [CategoryEnum.EXAMINATION]: '检查费',
    [CategoryEnum.SURGERY]: '手术费',
    [CategoryEnum.BED]: '床位费',
    [CategoryEnum.NURSING]: '护理费',
    [CategoryEnum.MATERIAL]: '材料费',
    [CategoryEnum.TCM]: '中医治疗',
    [CategoryEnum.LAB]: '化验费',
    [CategoryEnum.IMAGING]: '影像检查',
    [CategoryEnum.ANESTHESIA]: '麻醉费',
    [CategoryEnum.TREATMENT]: '治疗费',
    [CategoryEnum.OTHER]: '其他',
    [CategoryEnum.UNKNOWN]: '未知'
  };
  return map[category] || '未知';
}