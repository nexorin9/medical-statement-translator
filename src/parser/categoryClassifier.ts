/**
 * 费用类别规则分类器
 * 基于关键词和规则对医疗费用项目进行分类
 * 不依赖LLM，使用确定性规则
 */

import { CategoryEnum } from '../types/statement';

/**
 * 类别关键词规则库
 * 每个类别对应一组关键词，用于匹配项目名称
 */
const CATEGORY_KEYWORDS: Record<CategoryEnum, string[]> = {
  [CategoryEnum.MEDICATION]: [
    // 西药
    '西药', '药品', '药费', '药', '针剂', '片剂', '胶囊', '口服液', '注射液', '输液',
    '抗生素', '消炎药', '止痛药', '退烧药', '感冒药', '降压药', '降糖药', '降脂药',
    '抗病毒', '抗肿瘤', '免疫', '激素', '维生素', '钙片', '铁剂',
    // 中成药
    '中成药', '颗粒', '冲剂', '膏方', '丸', '散', '丹', '片', '胶囊',
    // 中药饮片
    '中药', '饮片', '草药', '方剂', '煎药',
    // 常见药品关键词
    '氯化钠', '葡萄糖', '生理盐水', '头孢', '阿莫西林', '阿奇霉素', '左氧氟沙星',
    '布洛芬', '对乙酰氨基酚', '氨溴索', '奥美拉唑', '泮托拉唑', '雷贝拉唑',
    '二甲双胍', '格列齐特', '胰岛素', '阿司匹林', '氯吡格雷', '他汀', '贝那普利',
  ],
  [CategoryEnum.LAB]: [
    // 化验/检验
    '化验', '检验', '血常规', '尿常规', '便常规', '生化', '肝功能', '肾功能',
    '血糖', '血脂', '电解质', '凝血', '血型', '配血', '血沉', 'CRP', 'PCT',
    '乙肝', '丙肝', '梅毒', 'HIV', '抗体', '抗原', '肿瘤标志物', '甲功', '甲状腺',
    '性激素', '孕酮', 'HCG', '唐筛', '无创DNA', '基因检测',
    '血培养', '痰培养', '尿培养', '分泌物培养', '药敏',
    '免疫球蛋白', '补体', '自身抗体', 'ANA', 'ENA',
  ],
  [CategoryEnum.IMAGING]: [
    // 影像检查
    '影像', 'X光', 'X线', '胸片', '腹片', '骨片',
    'CT', '核磁', 'MRI', '磁共振', '平扫', '增强',
    '超声', 'B超', '彩超', '多普勒', '心超', '心脏彩超', '腹部B超', '甲状腺B超',
    '乳腺B超', '血管B超', '颈部B超',
    '心电图', '心电', '动态心电图', 'Holter', 'ECG', 'EEG', '脑电图',
    '肺功能', '呼吸功能', 'FeNO',
    '胃镜', '肠镜', '结肠镜', '胃窦镜', '气管镜', '纤支镜', '喉镜',
    '膀胱镜', '腹腔镜', '宫腔镜', '关节镜',
  ],
  [CategoryEnum.EXAMINATION]: [
    // 一般检查费（不含影像和化验）
    '检查', '诊查', '挂号', '会诊', '疑难病例讨论',
    '心功能', '心排血量', '射血分数',
    '脑功能', '认知功能',
    '眼底检查', '视力', '眼压', '裂隙灯',
    '听力', '声阻抗',
    '皮试', '过敏原',
  ],
  [CategoryEnum.SURGERY]: [
    // 手术费用
    '手术', '外科', '切开', '缝合', '引流', '换药',
    '清创', '扩创', '减张', '拆线',
    '腹腔镜手术', '开腹手术', '微创手术', '腔镜手术',
    '肿物切除', '病灶切除', '切除术', '根治术', '姑息术',
    '探查术', '探查', '切开引流',
    '介入', '支架', '造影', '栓塞', '灌注', '消融',
    '穿刺', '活检', '取活检', '细胞学',
    '透析', '血液透析', '腹膜透析', 'CRRT',
    '刮宫', '人流', '引产',
  ],
  [CategoryEnum.ANESTHESIA]: [
    // 麻醉费
    '麻醉', '全麻', '半麻', '局麻', '硬膜外', '腰麻', '骶麻',
    '吸入麻醉', '静脉麻醉', '复合麻醉', '基础麻醉',
    '镇痛', '术后镇痛', '分娩镇痛', '无痛',
    '气管插管', '喉罩', '心肺复苏', '复苏',
  ],
  [CategoryEnum.BED]: [
    // 床位费
    '床位', '床位费', '住院', '房费', '陪床', '留观',
    '特需病房', 'VIP病房', '单人间', '双人间', '三人间', '多人间',
    '抢救室', '观察室', 'ICU', 'CCU', 'NICU', 'PICU',
    '急诊', '留观费',
  ],
  [CategoryEnum.NURSING]: [
    // 护理费
    '护理', '特级护理', '一级护理', '二级护理', '三级护理',
    '会阴护理', '口腔护理', '皮肤护理', '晨间护理', '晚间护理',
    '导尿', '留置导尿', '膀胱冲洗', '胃管', '留置胃管', '鼻饲',
    '吸痰', '雾化', '氧疗', '持续吸氧', '面罩吸氧', '鼻导管',
    '静脉输液', '注射', '皮内注射', '皮下注射', '肌肉注射', '皮试',
    '输液泵', '注射泵', '微量泵',
    '压疮护理', '翻身', '物理降温', '冰敷', '热敷',
  ],
  [CategoryEnum.MATERIAL]: [
    // 材料费
    '材料', '耗材', '卫生材料', '医用材料',
    '纱布', '绷带', '棉球', '棉签', '棉垫', '纱布垫',
    '输液器', '注射器', '针头', '输液贴', '敷贴', '留置针', '中心静脉',
    '手套', '口罩', '帽子', '手术衣', '洞巾', '中单',
    '导尿管', '引流袋', '引流管', '胃管', '吸痰管', '气管插管',
    '心电监护', '电极片', '血氧探头', '体温探头', '血压袖带',
    '缝线', '吻合器', '闭合器', '止血钳', '手术刀', '刀片',
    '人工关节', '假体', '植入物', '内固定', '钢板', '螺钉', '髓内钉',
    '冠脉支架', '球囊', '导丝', '导管', '起搏器', 'ICD',
    '血液滤过器', '透析器', '透析管', '腹膜透析液',
    '造影剂', '对比剂', '钡剂', '泛影葡胺',
    '麻醉包', '穿刺包', '换药包', '导尿包', '会阴包', '手术包',
  ],
  [CategoryEnum.TCM]: [
    // 中医治疗
    '中医', '中药', '针灸', '推拿', '正骨', '整脊', '拔罐', '刮痧', '艾灸', '熏蒸',
    '理疗', '康复', '功能训练', '运动治疗', '作业治疗', '言语治疗',
    '中频', '低频', '高频', '超声波', '冲击波', '牵引', '光疗', '蜡疗', '热疗',
    '针刀', '小针刀', '浮针', '刃针', '银质针',
    '穴位注射', '穴位贴敷', '三伏贴', '三九贴', '耳穴', '埋线',
    '中医正骨', '推拿治疗', '针灸治疗', '拔罐治疗',
  ],
  [CategoryEnum.TREATMENT]: [
    // 治疗费（不属于其他类别的治疗服务）
    '治疗', '处置', '换药', '拆线', '引流', '冲洗',
    '热敷', '冷敷', '湿敷', '擦浴', '坐浴',
    '烤灯', '红外线', '紫外线', '激光',
    '体外震波', '体外冲击波', '短波', '超短波', '微波',
    '高压氧', '氧舱',
    '放疗', '化疗', '靶向', '免疫治疗', '细胞治疗',
    '血液治疗', '自体血', '臭氧', '三氧', '大自血',
    '碎石', '体外碎石', '体内碎石',
  ],
  [CategoryEnum.OTHER]: [
    // 其他费用
    '其他', '杂项', '其他费用', '诊疗', '报告', '病历', '证明',
    '取暖', '空调', '陪护', '护工', '营养', '膳食', '伙食',
    '遗体', '太平间', '殡仪',
  ],
  [CategoryEnum.UNKNOWN]: []
};

/**
 * 金额异常阈值配置
 * 用于检测异常金额以辅助分类
 */
const AMOUNT_THRESHOLDS = {
  /** 单价异常高（可能为大手术或特殊材料） */
  VERY_HIGH: 10000,
  /** 单价较高（可能为特殊检查或材料） */
  HIGH: 5000,
  /** 单价较低（可能为药品或小型处置） */
  LOW: 1,
};

/**
 * 根据项目名称进行类别分类
 * @param itemName 项目名称
 * @returns 分类后的费用类别
 */
export function classifyByKeywords(itemName: string): CategoryEnum {
  if (!itemName || typeof itemName !== 'string') {
    return CategoryEnum.UNKNOWN;
  }

  const normalizedName = itemName.trim().toUpperCase();
  const scores: Record<string, number> = {};

  // 遍历所有类别关键词，计算匹配分数
  for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
    if (category === CategoryEnum.UNKNOWN) continue;

    let score = 0;
    for (const keyword of keywords) {
      if (normalizedName.includes(keyword.toUpperCase())) {
        // 精确匹配得分更高
        if (normalizedName === keyword.toUpperCase()) {
          score += 10;
        } else if (normalizedName.startsWith(keyword.toUpperCase())) {
          score += 5;
        } else {
          score += 1;
        }
      }
    }
    if (score > 0) {
      scores[category] = score;
    }
  }

  // 返回得分最高的类别
  if (Object.keys(scores).length === 0) {
    return CategoryEnum.UNKNOWN;
  }

  let maxScore = 0;
  let bestCategory = CategoryEnum.UNKNOWN;
  for (const [category, score] of Object.entries(scores)) {
    if (score > maxScore) {
      maxScore = score;
      bestCategory = category as CategoryEnum;
    }
  }

  return bestCategory;
}

/**
 * 根据金额辅助判断类别
 * 用于检测异常金额可能对应的类别
 * @param amount 金额（元）
 * @returns 可能的费用类别（仅作为辅助参考）
 */
export function classifyByAmount(amount: number): CategoryEnum {
  if (typeof amount !== 'number' || isNaN(amount)) {
    return CategoryEnum.UNKNOWN;
  }

  const absAmount = Math.abs(amount);

  // 极高金额通常为手术或特殊材料
  if (absAmount >= AMOUNT_THRESHOLDS.VERY_HIGH) {
    // 需要结合关键词判断，这里返回最可能的类别
    return CategoryEnum.SURGERY;
  }

  // 较高金额可能是特殊检查、手术或材料
  if (absAmount >= AMOUNT_THRESHOLDS.HIGH) {
    return CategoryEnum.MATERIAL;
  }

  // 极低金额可能是药品或小型处置
  if (absAmount <= AMOUNT_THRESHOLDS.LOW) {
    return CategoryEnum.MEDICATION;
  }

  return CategoryEnum.UNKNOWN;
}

/**
 * 综合分类函数
 * 结合关键词匹配和金额判断，返回最可能的类别
 * @param itemName 项目名称
 * @param amount 金额（元）- 可选，用于辅助判断
 * @returns 分类后的费用类别
 */
export function classifyCategory(itemName: string, amount?: number): CategoryEnum {
  // 首先使用关键词分类
  const keywordCategory = classifyByKeywords(itemName);

  // 如果关键词分类已知，直接返回
  if (keywordCategory !== CategoryEnum.UNKNOWN) {
    return keywordCategory;
  }

  // 如果关键词无法分类，尝试用金额辅助判断
  if (typeof amount === 'number' && !isNaN(amount)) {
    const amountCategory = classifyByAmount(amount);
    if (amountCategory !== CategoryEnum.UNKNOWN) {
      return amountCategory;
    }
  }

  return CategoryEnum.UNKNOWN;
}

/**
 * 分类结果详情
 */
export interface ClassificationResult {
  /** 分类类别 */
  category: CategoryEnum;
  /** 类别中文名 */
  categoryChinese: string;
  /** 匹配分数 */
  score: number;
  /** 匹配的关键词 */
  matchedKeywords: string[];
  /** 是否为金额辅助判断 */
  isAmountBased: boolean;
}

/**
 * 获取详细分类结果
 * @param itemName 项目名称
 * @param amount 金额（元）- 可选
 * @returns 详细分类结果
 */
export function classifyWithDetails(itemName: string, amount?: number): ClassificationResult {
  const category = classifyCategory(itemName, amount);

  if (category === CategoryEnum.UNKNOWN) {
    return {
      category: CategoryEnum.UNKNOWN,
      categoryChinese: '未知',
      score: 0,
      matchedKeywords: [],
      isAmountBased: false,
    };
  }

  // 收集匹配的关键词
  const matchedKeywords: string[] = [];
  const normalizedName = itemName.trim().toUpperCase();
  const keywords = CATEGORY_KEYWORDS[category] || [];

  for (const keyword of keywords) {
    if (normalizedName.includes(keyword.toUpperCase())) {
      matchedKeywords.push(keyword);
    }
  }

  // 计算匹配分数
  let score = 0;
  for (const kw of matchedKeywords) {
    if (normalizedName === kw.toUpperCase()) {
      score += 10;
    } else if (normalizedName.startsWith(kw.toUpperCase())) {
      score += 5;
    } else {
      score += 1;
    }
  }

  return {
    category,
    categoryChinese: categoryToChineseLocal(category),
    score,
    matchedKeywords,
    isAmountBased: matchedKeywords.length === 0 && typeof amount === 'number',
  };
}

/**
 * 费用类别转中文（本地函数，避免循环依赖）
 */
function categoryToChineseLocal(category: CategoryEnum): string {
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
    [CategoryEnum.UNKNOWN]: '未知',
  };
  return map[category] || '未知';
}

/**
 * 测试分类准确性
 * 对常见医疗项目名称进行分类测试
 */
export function testClassification(): void {
  const testCases: Array<{ name: string; expected: CategoryEnum }> = [
    // 药品类
    { name: '注射用头孢唑肟钠', expected: CategoryEnum.MEDICATION },
    { name: '氯化钠注射液', expected: CategoryEnum.MEDICATION },
    { name: '阿莫西林胶囊', expected: CategoryEnum.MEDICATION },
    { name: '中药饮片', expected: CategoryEnum.MEDICATION },
    { name: '胰岛素注射液', expected: CategoryEnum.MEDICATION },

    // 化验类
    { name: '血常规检查', expected: CategoryEnum.LAB },
    { name: '肝功能组合', expected: CategoryEnum.LAB },
    { name: '血糖测定', expected: CategoryEnum.LAB },
    { name: '甲功五项', expected: CategoryEnum.LAB },
    { name: '乙肝五项', expected: CategoryEnum.LAB },

    // 影像类
    { name: 'CT平扫', expected: CategoryEnum.IMAGING },
    { name: '磁共振增强', expected: CategoryEnum.IMAGING },
    { name: '腹部B超', expected: CategoryEnum.IMAGING },
    { name: '胸部X线', expected: CategoryEnum.IMAGING },
    { name: '心电图', expected: CategoryEnum.IMAGING },

    // 手术类
    { name: '腹腔镜胆囊切除术', expected: CategoryEnum.SURGERY },
    { name: '阑尾切除术', expected: CategoryEnum.SURGERY },
    { name: '介入治疗', expected: CategoryEnum.SURGERY },
    { name: '冠状动脉支架植入术', expected: CategoryEnum.SURGERY },

    // 麻醉类
    { name: '全身麻醉', expected: CategoryEnum.ANESTHESIA },
    { name: '硬膜外麻醉', expected: CategoryEnum.ANESTHESIA },
    { name: '术后镇痛', expected: CategoryEnum.ANESTHESIA },

    // 床位类
    { name: '普通病房床位费', expected: CategoryEnum.BED },
    { name: 'ICU床位费', expected: CategoryEnum.BED },
    { name: '单人病房', expected: CategoryEnum.BED },

    // 护理类
    { name: '一级护理', expected: CategoryEnum.NURSING },
    { name: '静脉输液', expected: CategoryEnum.NURSING },
    { name: '肌肉注射', expected: CategoryEnum.NURSING },
    { name: '导尿护理', expected: CategoryEnum.NURSING },

    // 材料类
    { name: '一次性注射器', expected: CategoryEnum.MATERIAL },
    { name: '留置针', expected: CategoryEnum.MATERIAL },
    { name: '冠脉支架', expected: CategoryEnum.MATERIAL },
    { name: '输液器', expected: CategoryEnum.MATERIAL },

    // 中医类
    { name: '针灸治疗', expected: CategoryEnum.TCM },
    { name: '推拿按摩', expected: CategoryEnum.TCM },
    { name: '拔罐疗法', expected: CategoryEnum.TCM },
    { name: '中频理疗', expected: CategoryEnum.TCM },

    // 治疗类
    { name: '体外冲击波治疗', expected: CategoryEnum.TREATMENT },
    { name: '雾化吸入', expected: CategoryEnum.TREATMENT },
    { name: '换药处置', expected: CategoryEnum.TREATMENT },
  ];

  let correct = 0;
  let total = testCases.length;

  console.log('=== 费用类别分类测试 ===\n');

  for (const tc of testCases) {
    const result = classifyCategory(tc.name);
    const isCorrect = result === tc.expected;
    if (isCorrect) correct++;

    const status = isCorrect ? '✓' : '✗';
    console.log(`${status} "${tc.name}"`);
    console.log(`   期望: ${tc.expected}, 实际: ${result}`);
    if (!isCorrect) {
      const details = classifyWithDetails(tc.name);
      console.log(`   详情: ${JSON.stringify(details)}`);
    }
    console.log();
  }

  console.log(`\n正确率: ${correct}/${total} (${(correct / total * 100).toFixed(1)}%)`);
}

// 运行测试
if (require.main === module) {
  testClassification();
}
