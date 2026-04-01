/**
 * 医学术语字典 - 将专业术语映射为通俗解释
 * 无需LLM即可做基础翻译
 */

export interface PlainExplanation {
  /** 原始术语 */
  term: string;
  /** 通俗解释 */
  plain: string;
  /** 使用场景或举例（可选） */
  example?: string;
}

/**
 * 医学术语字典项
 */
interface GlossaryEntry {
  term: string;
  plain: string;
  example?: string;
}

/**
 * 医学术语字典
 * key: 小写化术语（用于匹配）
 * value: 术语解释
 */
export type Glossary = Map<string, GlossaryEntry>;
const MEDICAL_GLOSSARY: Map<string, GlossaryEntry> = new Map([
  // ========== 药品类 ==========
  ['西药费', { term: '西药费', plain: '西药费用（化学药品、生物制品等）', example: '如抗生素、降压药等' }],
  ['中成药费', { term: '中成药费', plain: '中成药费用（现代中药制剂）', example: '如感冒灵颗粒、板蓝根冲剂等' }],
  ['中药饮片费', { term: '中药饮片费', plain: '中药饮片费用（抓方配药）', example: '如枸杞、黄芪、当归等' }],
  ['草药费', { term: '草药费', plain: '中草药费用', example: '中医师开具的草药处方' }],
  ['中草药费', { term: '中草药费', plain: '中草药费用', example: '中医师开具的草药处方' }],
  ['药品费', { term: '药品费', plain: '药品费用（西药、中成药、中药）', example: '包括口服药、注射药、外用药等' }],
  ['药费', { term: '药费', plain: '药品费用', example: '医生开具的药品' }],
  ['胰岛素', { term: '胰岛素', plain: '降血糖药物，用于治疗糖尿病', example: '糖尿病患者使用的皮下注射药物' }],
  ['抗生素', { term: '抗生素', plain: '杀菌消炎药物，用于治疗细菌感染', example: '头孢、阿莫西林等' }],
  ['降压药', { term: '降压药', plain: '降低血压的药物', example: '用于治疗高血压' }],
  ['降糖药', { term: '降糖药', plain: '降低血糖的药物', example: '用于治疗糖尿病' }],
  ['止痛药', { term: '止痛药', plain: '缓解疼痛的药物', example: '如布洛芬、对乙酰氨基酚等' }],
  ['麻醉药', { term: '麻醉药', plain: '用于手术时使患者失去痛觉的药物', example: '全麻或局麻用药' }],

  // ========== 检查类 ==========
  ['检查费', { term: '检查费', plain: '诊断检查费用（非手术类）', example: '各种仪器检查、实验室检验等' }],
  ['化验费', { term: '化验费', plain: '实验室检验费用', example: '血液、尿液等样本检测' }],
  ['检验费', { term: '检验费', plain: '实验室检验费用', example: '血液、尿液等样本检测' }],
  ['影像检查费', { term: '影像检查费', plain: '影像学检查费用', example: 'X光、CT、MRI、超声等' }],
  ['放射费', { term: '放射费', plain: '放射线检查费用', example: 'X光片、透视等' }],
  ['CT检查费', { term: 'CT检查费', plain: '计算机断层扫描费用', example: '可详细查看身体内部结构' }],
  ['MRI检查费', { term: 'MRI检查费', plain: '磁共振成像检查费用', example: '无辐射的精密检查' }],
  ['核磁共振', { term: '核磁共振', plain: '磁共振成像检查（无辐射）', example: '常用于脑部、关节等检查' }],
  ['B超费', { term: 'B超费', plain: 'B型超声波检查费用', example: '常用于腹部、妇产科检查' }],
  ['彩超费', { term: '彩超费', plain: '彩色多普勒超声检查费用', example: '可观察血流情况' }],
  ['心电图费', { term: '心电图费', plain: '心电图检查费用', example: '检测心脏电活动' }],
  ['动态心电图', { term: '动态心电图', plain: '24小时心电监测', example: '便携式心电记录仪' }],
  ['脑电图费', { term: '脑电图费', plain: '脑电图检查费用', example: '检测大脑电活动' }],
  ['胃镜检查费', { term: '胃镜检查费', plain: '胃镜检查费用', example: '经口插入胃镜直接观察' }],
  ['肠镜检查费', { term: '肠镜检查费', plain: '肠镜检查费用', example: '经肛门插入肠镜检查' }],
  ['超声检查费', { term: '超声检查费', plain: '超声波检查费用', example: 'B超、彩超等' }],
  ['心电监测', { term: '心电监测', plain: '心脏电活动监测', example: 'ICU常用持续监测' }],
  ['血常规', { term: '血常规', plain: '血液常规检验', example: '检测红细胞、白细胞、血小板等' }],
  ['尿常规', { term: '尿常规', plain: '尿液常规检验', example: '检测尿蛋白、尿糖等' }],
  ['生化检验', { term: '生化检验', plain: '血液生化检验', example: '检测肝功能、肾功能、血糖等' }],

  // ========== 手术类 ==========
  ['手术费', { term: '手术费', plain: '手术治疗费用', example: '各类外科手术操作费用' }],
  ['手术操作费', { term: '手术操作费', plain: '手术操作费用', example: '外科手术操作本身费用' }],
  ['麻醉费', { term: '麻醉费', plain: '麻醉服务费用', example: '手术时使患者失去痛觉的服务' }],
  ['全身麻醉', { term: '全身麻醉', plain: '全麻，让患者完全睡过去的麻醉方式', example: '大手术时使用' }],
  ['局部麻醉', { term: '局部麻醉', plain: '局麻，只麻醉身体某一部位', example: '小手术时使用' }],
  ['椎管内麻醉', { term: '椎管内麻醉', plain: '半麻，从背部注射麻醉下半身', example: '剖宫产、下肢手术常用' }],
  ['麻醉监护费', { term: '麻醉监护费', plain: '麻醉期间生命体征监测费用', example: '血压、心率、血氧等' }],
  ['腔镜手术', { term: '腔镜手术', plain: '微创手术（打孔做手术）', example: '腹部打几个小孔进行手术' }],
  ['微创手术', { term: '微创手术', plain: '微小切口的手术方式', example: '创伤小、恢复快的手术' }],
  ['介入治疗', { term: '介入治疗', plain: '不开刀的手术治疗', example: '导管插入血管进行治疗' }],
  ['清创费', { term: '清创费', plain: '伤口清洁处理费用', example: '清洗伤口、去除坏死组织' }],
  ['换药费', { term: '换药费', plain: '更换伤口敷料费用', example: '手术后或外伤后定期换药' }],

  // ========== 床位与护理类 ==========
  ['床位费', { term: '床位费', plain: '住院床位租用费用', example: '每天住院的床位费用' }],
  ['住院床位费', { term: '住院床位费', plain: '住院期间床位租用费', example: '按天计算' }],
  ['护理费', { term: '护理费', plain: '护理服务费用', example: '护士提供的护理服务' }],
  ['一般护理费', { term: '一般护理费', plain: '常规护理服务费用', example: '日常护理、翻身、口腔护理等' }],
  ['专项护理费', { term: '专项护理费', plain: '专项护理服务费用', example: '如压疮护理、吸痰护理等' }],
  ['重症监护费', { term: '重症监护费', plain: 'ICU护理费用', example: '危重病人集中监护' }],
  ['ICU护理费', { term: 'ICU护理费', plain: '重症监护室护理费用', example: '24小时密切监护' }],
  ['特级护理费', { term: '特级护理费', plain: '最高级别护理费用', example: '一对一专人护理' }],
  ['等级护理费', { term: '等级护理费', plain: '分级护理费用', example: '根据护理级别收费' }],
  ['导尿费', { term: '导尿费', plain: '导尿操作及材料费用', example: '留置导尿管' }],
  ['留置导尿', { term: '留置导尿', plain: '长期放置导尿管', example: '无法自行排尿时使用' }],
  ['吸氧费', { term: '吸氧费', plain: '氧气吸入费用', example: '纠正缺氧状态' }],
  ['氧气费', { term: '氧气费', plain: '氧气治疗费用', example: '呼吸困难时供氧' }],
  ['雾化吸入费', { term: '雾化吸入费', plain: '雾化治疗费用', example: '呼吸道疾病雾化治疗' }],
  ['静脉输液费', { term: '静脉输液费', plain: '输液治疗费用', example: '打点滴' }],
  ['输液费', { term: '输液费', plain: '输液治疗费用', example: '打点滴' }],
  ['注射费', { term: '注射费', plain: '注射操作费用', example: '肌肉注射、皮下注射等' }],
  ['肌肉注射', { term: '肌肉注射', plain: '肌注，打针到肌肉里', example: '屁股针或胳膊针' }],
  ['皮下注射', { term: '皮下注射', plain: '皮下注射，打到皮肤下', example: '胰岛素注射等' }],
  ['皮内注射', { term: '皮内注射', plain: '皮试，打到皮肤浅层', example: '青霉素皮试' }],
  ['静脉注射', { term: '静脉注射', plain: '静注，直接打到血管里', example: '推注药物' }],

  // ========== 材料类 ==========
  ['材料费', { term: '材料费', plain: '医用耗材费用', example: '纱布、棉球、注射器等' }],
  ['卫生材料费', { term: '卫生材料费', plain: '卫生耗材费用', example: '一次性耗材' }],
  ['医用材料费', { term: '医用材料费', plain: '医用材料费用', example: '各类医用消耗材料' }],
  ['高值耗材', { term: '高值耗材', plain: '高价医用耗材', example: '如心脏支架、人工关节等' }],
  ['植入物费', { term: '植入物费', plain: '植入体内的材料费用', example: '如假体、钢板、支架等' }],
  ['人工晶体', { term: '人工晶体', plain: '人工制造的眼内晶状体', example: '白内障手术时替换' }],
  ['心脏支架', { term: '心脏支架', plain: '扩张血管的网状支架', example: '冠心病介入治疗' }],
  ['钢板费', { term: '钢板费', plain: '骨折固定用钢板费用', example: '骨科手术用内固定材料' }],
  ['钢钉费', { term: '钢钉费', plain: '骨折固定用钢钉费用', example: '骨科手术用内固定材料' }],
  ['石膏费', { term: '石膏费', plain: '石膏外固定费用', example: '骨折保守治疗用' }],
  ['绷带费', { term: '绷带费', plain: '绷带包扎费用', example: '伤口包扎用' }],
  ['外科缝线', { term: '外科缝线', plain: '手术缝合用线', example: '缝合伤口用' }],
  ['手术手套', { term: '手术手套', plain: '手术操作手套费用', example: '无菌手术手套' }],
  ['一次性材料', { term: '一次性材料', plain: '一次性使用的医用耗材', example: '用完即弃' }],

  // ========== 治疗类 ==========
  ['治疗费', { term: '治疗费', plain: '各类治疗服务费用', example: '非手术的临床治疗' }],
  ['一般治疗费', { term: '一般治疗费', plain: '常规治疗服务费用', example: '打针、换药等' }],
  ['物理治疗费', { term: '物理治疗费', plain: '物理疗法费用', example: '理疗、康复训练等' }],
  ['康复治疗费', { term: '康复治疗费', plain: '康复医学治疗费用', example: '功能训练、理疗等' }],
  ['中医治疗费', { term: '中医治疗费', plain: '中医治疗方法费用', example: '针灸、推拿等' }],
  ['针灸费', { term: '针灸费', plain: '针灸治疗费用', example: '中医针刺和艾灸' }],
  ['推拿费', { term: '推拿费', plain: '中医推拿治疗费用', example: '手法按摩治疗' }],
  ['拔罐费', { term: '拔罐费', plain: '拔罐治疗费用', example: '中医拔罐疗法' }],
  ['艾灸费', { term: '艾灸费', plain: '艾灸治疗费用', example: '中医艾绒灸疗' }],
  ['刮痧费', { term: '刮痧费', plain: '刮痧治疗费用', example: '中医刮痧疗法' }],
  ['牵引费', { term: '牵引费', plain: '牵引治疗费用', example: '颈椎或腰椎牵引' }],
  ['理疗费', { term: '理疗费', plain: '物理因子治疗费用', example: '电疗、光疗、热疗等' }],
  ['高压氧舱', { term: '高压氧舱', plain: '高压氧治疗费用', example: '用于煤气中毒、脑损伤等' }],
  ['血液透析', { term: '血液透析', plain: '人工肾治疗（洗肾）', example: '肾功能衰竭时替代肾脏' }],
  ['腹膜透析', { term: '腹膜透析', plain: '腹腔透析治疗', example: '另一种肾脏替代治疗' }],
  ['体外震波碎石', { term: '体外震波碎石', plain: '体外冲击波碎石费用', example: '肾结石、输尿管结石' }],

  // ========== 其他 ==========
  ['诊查费', { term: '诊查费', plain: '医生诊疗费用', example: '挂号后医生为您看病的费用' }],
  ['挂号费', { term: '挂号费', plain: '医院挂号费用', example: '就诊第一步' }],
  ['会诊费', { term: '会诊费', plain: '多学科会诊费用', example: '多个专科医生一起讨论病情' }],
  ['陪护费', { term: '陪护费', plain: '专业陪护服务费用', example: '护工照护' }],
  ['膳食费', { term: '膳食费', plain: '医院提供餐饮费用', example: '住院期间订餐' }],
  ['空调费', { term: '空调费', plain: '病房空调使用费用', example: '中央空调病房' }],
  ['取暖费', { term: '取暖费', plain: '病房取暖费用', example: '冬季暖气费' }],
  ['氧气费', { term: '氧气费', plain: '氧气治疗费用', example: '呼吸困难时供氧治疗' }],
  ['婴儿保温费', { term: '婴儿保温费', plain: '新生儿保温箱费用', example: '早产儿或低体重儿' }],
  ['母婴同室费', { term: '母婴同室费', plain: '母婴同室床位费用', example: '产后母子同室' }]
]);

/**
 * 查询术语的通俗解释
 * @param term 原始术语
 * @returns 通俗解释，未找到返回null
 */
export function lookupGlossary(term: string): PlainExplanation | null {
  if (!term) return null;

  // 精确匹配
  const lowerTerm = term.toLowerCase();
  const entry = MEDICAL_GLOSSARY.get(lowerTerm);
  if (entry) {
    return { term: entry.term, plain: entry.plain, example: entry.example };
  }

  // 模糊匹配 - 检查是否包含某个已知的术语
  for (const [key, value] of MEDICAL_GLOSSARY.entries()) {
    if (lowerTerm.includes(key) || key.includes(lowerTerm)) {
      return { term: value.term, plain: value.plain, example: value.example };
    }
  }

  return null;
}

/**
 * 替换文本中的术语为通俗解释
 * @param text 原始文本
 * @returns 替换后的文本
 */
export function expandGlossary(text: string): string {
  if (!text) return text;

  let result = text;

  // 遍历所有术语，替换匹配的内容
  for (const [key, value] of MEDICAL_GLOSSARY.entries()) {
    // 使用正则进行大小写不敏感替换
    const regex = new RegExp(key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
    result = result.replace(regex, value.plain);
  }

  return result;
}

/**
 * 获取所有已收录的术语列表
 * @returns 术语解释对列表
 */
export function getAllGlossaryTerms(): PlainExplanation[] {
  const terms: PlainExplanation[] = [];
  for (const [, value] of MEDICAL_GLOSSARY.entries()) {
    terms.push({ term: value.term, plain: value.plain, example: value.example });
  }
  return terms;
}

/**
 * 获取字典中术语的数量
 * @returns 术语数量
 */
export function getGlossarySize(): number {
  return MEDICAL_GLOSSARY.size;
}

// 导出字典本身用于直接访问
export { MEDICAL_GLOSSARY };
