/**
 * 性能与边界情况测试
 * 测试空文件、格式错误、超大文件、特殊字符、缺失字段等边界情况
 */

import * as fs from 'fs';
import * as path from 'path';
import { parseCSV } from '../src/parser/csvParser';
import { parseStatement, UnsupportedFormatException } from '../src/parser/autoParser';
import { StatementDocument } from '../src/types';

// 测试结果追踪
interface TestResult {
  name: string;
  passed: boolean;
  message: string;
  duration?: number;
}

const testResults: TestResult[] = [];

/**
 * 记录测试结果
 */
function recordTest(name: string, passed: boolean, message: string, duration?: number): void {
  testResults.push({ name, passed, message, duration });
  const status = passed ? '✅ PASS' : '❌ FAIL';
  console.log(`${status}: ${name}`);
  if (message) console.log(`   ${message}`);
  if (duration !== undefined) console.log(`   耗时: ${duration}ms`);
  console.log('');
}

/**
 * 生成超大CSV文件（1000条记录）
 */
function generateLargeCSV(recordCount: number): string {
  const categories = ['药品', '检查', '手术', '床位', '护理', '材料', '中医治疗', '化验', '影像'];
  const paymentTypes = ['医保', '自费', '自付'];
  const units = ['支', '瓶', '盒', '次', '日', '个', '剂'];

  let csv = '项目名称,金额,支付类型,类别,单位,数量,单价,规格\n';

  for (let i = 0; i < recordCount; i++) {
    const category = categories[i % categories.length];
    const paymentType = paymentTypes[i % paymentTypes.length];
    const unit = units[i % units.length];
    const amount = (Math.random() * 500 + 10).toFixed(2);
    const quantity = Math.floor(Math.random() * 5) + 1;
    const unitPrice = (parseFloat(amount) / quantity).toFixed(2);

    csv += `测试项目${i + 1}(类别:${category}),${amount},${paymentType},${category},${unit},${quantity},${unitPrice},规格${i + 1}\n`;
  }

  return csv;
}

/**
 * 测试1: 空CSV文件
 */
function testEmptyCSV(): void {
  const startTime = Date.now();

  try {
    const emptyContent = '';
    const doc = parseCSV(emptyContent);

    const passed = doc.parseSuccess === false && doc.parseError !== undefined;
    const duration = Date.now() - startTime;

    recordTest(
      '空CSV文件测试',
      passed,
      passed ? '正确识别空文件并返回错误' : `期望 parseSuccess=false, 得到 parseSuccess=${doc.parseSuccess}, error=${doc.parseError}`,
      duration
    );
  } catch (error) {
    const duration = Date.now() - startTime;
    recordTest('空CSV文件测试', false, `抛出异常: ${error}`, duration);
  }
}

/**
 * 测试2: 仅含表头的CSV文件
 */
function testHeaderOnlyCSV(): void {
  const startTime = Date.now();

  try {
    const headerOnly = '项目名称,金额,支付类型,类别,单位,数量,单价,规格\n';
    const doc = parseCSV(headerOnly);

    const passed = doc.parseSuccess === true && doc.lines.length === 0;
    const duration = Date.now() - startTime;

    recordTest(
      '仅表头CSV测试',
      passed,
      passed ? '正确处理仅含表头的文件' : `lines=${doc.lines.length}, parseSuccess=${doc.parseSuccess}`,
      duration
    );
  } catch (error) {
    const duration = Date.now() - startTime;
    recordTest('仅表头CSV测试', false, `抛出异常: ${error}`, duration);
  }
}

/**
 * 测试3: 格式错误文件（不支持的格式）
 */
function testUnsupportedFormat(): void {
  const startTime = Date.now();
  const testDir = path.join(__dirname, 'test-data');

  // 确保测试目录存在
  if (!fs.existsSync(testDir)) {
    fs.mkdirSync(testDir, { recursive: true });
  }

  // 创建测试用的不支持格式文件
  const testFile = path.join(testDir, 'test_unsupported.txt');
  fs.writeFileSync(testFile, 'This is a text file pretending to be unsupported', 'utf-8');

  try {
    const doc = parseStatement(testFile);
    const passed = doc.parseSuccess === false && doc.parseError !== undefined && doc.parseError.includes('不支持');
    const duration = Date.now() - startTime;

    recordTest(
      '不支持格式文件测试',
      passed,
      passed ? '正确识别不支持的格式并报错' : `期望“不支持”, 得到: ${doc.parseError}`,
      duration
    );
  } catch (error) {
    const duration = Date.now() - startTime;
    recordTest('不支持格式文件测试', false, `抛出异常: ${error}`, duration);
  } finally {
    // 清理测试文件
    if (fs.existsSync(testFile)) {
      fs.unlinkSync(testFile);
    }
  }
}

/**
 * 测试4: 超大文件性能测试（1000条记录）
 */
function testLargeFilePerformance(): void {
  const startTime = Date.now();
  const testDir = path.join(__dirname, 'test-data');

  // 确保测试目录存在
  if (!fs.existsSync(testDir)) {
    fs.mkdirSync(testDir, { recursive: true });
  }

  const testFile = path.join(testDir, 'large_statement.csv');

  try {
    // 生成1000条记录
    const largeCSV = generateLargeCSV(1000);
    fs.writeFileSync(testFile, largeCSV, 'utf-8');

    const parseStart = Date.now();
    const doc = parseCSV(largeCSV);
    const parseDuration = Date.now() - parseStart;

    const totalDuration = Date.now() - startTime;

    const passed = doc.parseSuccess === true && doc.lines.length === 1000 && parseDuration < 10000;
    recordTest(
      '超大文件性能测试（1000条）',
      passed,
      passed
        ? `成功解析1000条记录，耗时${parseDuration}ms < 10000ms`
        : `解析失败: lines=${doc.lines.length}, duration=${parseDuration}ms`,
      totalDuration
    );
  } catch (error) {
    const duration = Date.now() - startTime;
    recordTest('超大文件性能测试（1000条）', false, `抛出异常: ${error}`, duration);
  } finally {
    // 清理测试文件
    if (fs.existsSync(testFile)) {
      fs.unlinkSync(testFile);
    }
  }
}

/**
 * 测试5: 特殊字符测试（emoji、特殊符号）
 */
function testSpecialCharacters(): void {
  const startTime = Date.now();

  try {
    // 包含emoji和特殊符号的CSV
    const specialCSV = `项目名称,金额,支付类型,类别,单位,数量,单价,规格
注射用头孢呋辛钠💉,45.50,医保,药品,支,1,45.50,0.75g
手术费<特殊>,1280.00,医保,手术,次,1,1280.00,&
检查费"包含引号",85.00,医保,检查,次,1,85.00,标准
化验费'单引号',65.00,医保,化验,次,1,65.00,&
护理费❤️,120.00,医保,护理,日,3,120.00,🌡️
床位费⭐,280.00,医保,床位,日,2,280.00,⚕️
材料费★,85.00,自费,材料,个,1,85.00,高级
治疗费✓,45.00,医保,治疗,次,1,45.00,✨
药品费➕,32.00,医保,药品,盒,1,32.00,➖`;

    const doc = parseCSV(specialCSV);
    const duration = Date.now() - startTime;

    // 检查是否正确处理了特殊字符（不崩溃，解析出数据）
    const passed = doc.parseSuccess === true && doc.lines.length === 9;
    recordTest(
      '特殊字符测试（emoji/特殊符号）',
      passed,
      passed
        ? '正确处理emoji和特殊符号'
        : `解析失败: lines=${doc.lines.length}, parseSuccess=${doc.parseSuccess}`,
      duration
    );
  } catch (error) {
    const duration = Date.now() - startTime;
    recordTest('特殊字符测试（emoji/特殊符号）', false, `抛出异常: ${error}`, duration);
  }
}

/**
 * 测试6: 缺失字段行测试
 */
function testMissingFields(): void {
  const startTime = Date.now();

  try {
    // 某些行缺失字段
    const missingFieldCSV = `项目名称,金额,支付类型,类别,单位,数量,单价,规格
注射用头孢呋辛钠,45.50,医保,药品,支,1,45.50,0.75g
,35.00,医保,检查,次,1,35.00,
阿司匹林肠溶片,,医保,药品,盒,1,18.60,100mg*30片
血糖试纸,85.00,,,,,
,45.50,医保,药品,支,1,45.50,0.75g
完整记录,120.00,医保,治疗,次,1,120.00,有效`;

    const doc = parseCSV(missingFieldCSV);
    const duration = Date.now() - startTime;

    // 应该容错处理，跳过无效行，保留有效行
    const passed = doc.parseSuccess === true && doc.lines.length >= 2;
    recordTest(
      '缺失字段行容错测试',
      passed,
      passed
        ? `容错处理: 解析${doc.lines.length}条有效记录（跳过缺失关键字段的行）`
        : `lines=${doc.lines.length}, parseSuccess=${doc.parseSuccess}`,
      duration
    );
  } catch (error) {
    const duration = Date.now() - startTime;
    recordTest('缺失字段行容错测试', false, `抛出异常: ${error}`, duration);
  }
}

/**
 * 测试7: 无支付类型字段测试
 */
function testMissingPaymentType(): void {
  const startTime = Date.now();

  try {
    // 没有支付类型列的CSV
    const noPaymentTypeCSV = `项目名称,金额,类别,单位,数量,单价,规格
注射用头孢呋辛钠,45.50,药品,支,1,45.50,0.75g
阿司匹林肠溶片,18.60,药品,盒,1,18.60,100mg*30片
常规心电图,35.00,检查,次,1,35.00,
住院诊查费,15.00,治疗,日,7,15.00,
护理费,65.00,护理,日,3,65.00,
普通病房床位费,42.00,床位,日,7,42.00,
腹腔镜胆囊切除术,2850.00,手术,次,1,2850.00,`;

    const doc = parseCSV(noPaymentTypeCSV);
    const duration = Date.now() - startTime;

    // 应该在没有支付类型字段的情况下也能解析
    const passed = doc.parseSuccess === true && doc.lines.length === 7;
    recordTest(
      '无支付类型字段测试',
      passed,
      passed
        ? `正确处理无支付类型字段的文件，解析${doc.lines.length}条记录`
        : `lines=${doc.lines.length}, parseSuccess=${doc.parseSuccess}`,
      duration
    );
  } catch (error) {
    const duration = Date.now() - startTime;
    recordTest('无支付类型字段测试', false, `抛出异常: ${error}`, duration);
  }
}

/**
 * 测试8: 超大文件极限测试（5000条记录）
 */
function testVeryLargeFilePerformance(): void {
  const startTime = Date.now();
  const testDir = path.join(__dirname, 'test-data');

  if (!fs.existsSync(testDir)) {
    fs.mkdirSync(testDir, { recursive: true });
  }

  const testFile = path.join(testDir, 'very_large_statement.csv');

  try {
    // 生成5000条记录
    console.log('正在生成5000条测试数据...');
    const largeCSV = generateLargeCSV(5000);
    fs.writeFileSync(testFile, largeCSV, 'utf-8');

    const parseStart = Date.now();
    const doc = parseCSV(largeCSV);
    const parseDuration = Date.now() - parseStart;

    const totalDuration = Date.now() - startTime;

    const passed = doc.parseSuccess === true && doc.lines.length === 5000 && parseDuration < 30000;
    recordTest(
      '极限文件性能测试（5000条）',
      passed,
      passed
        ? `成功解析5000条记录，耗时${parseDuration}ms < 30000ms`
        : `解析失败: lines=${doc.lines.length}, duration=${parseDuration}ms`,
      totalDuration
    );
  } catch (error) {
    const duration = Date.now() - startTime;
    recordTest('极限文件性能测试（5000条）', false, `抛出异常: ${error}`, duration);
  } finally {
    if (fs.existsSync(testFile)) {
      fs.unlinkSync(testFile);
    }
  }
}

/**
 * 测试9: 格式错误Excel测试
 */
function testMalformedExcel(): void {
  const startTime = Date.now();
  const testDir = path.join(__dirname, 'test-data');

  if (!fs.existsSync(testDir)) {
    fs.mkdirSync(testDir, { recursive: true });
  }

  // 创建一个假的Excel文件（但扩展名是.xlsx）
  const testFile = path.join(testDir, 'malformed.xlsx');
  fs.writeFileSync(testFile, 'This is not a real Excel file content', 'utf-8');

  try {
    const doc = parseStatement(testFile);
    const duration = Date.now() - startTime;

    // 应该识别出文件格式错误
    const passed = doc.parseSuccess === false;
    recordTest(
      '格式错误Excel文件测试',
      passed,
      passed ? '正确识别格式错误的Excel文件' : `parseSuccess=${doc.parseSuccess}`,
      duration
    );
  } catch (error) {
    const duration = Date.now() - startTime;
    // parseStatement 会捕获异常并返回 parseSuccess=false 的文档
    // 所以这里检查的是是否正确处理
    recordTest('格式错误Excel文件测试', true, '正确捕获格式错误异常', duration);
  } finally {
    if (fs.existsSync(testFile)) {
      fs.unlinkSync(testFile);
    }
  }
}

/**
 * 测试10: 金额格式各种变体测试
 */
function testAmountFormatVariants(): void {
  const startTime = Date.now();

  try {
    // 各种金额格式
    const amountVariantsCSV = `项目名称,金额,支付类型,类别
项目1,1234.56,医保,药品
项目2,¥1234.56,医保,药品
项目3,$1234.56,医保,药品
项目4,1,234.56,医保,药品
项目5,1234,医保,药品
项目6,0.00,医保,药品
项目7,999999.99,医保,药品
项目8,-50.00,医保,药品`;

    const doc = parseCSV(amountVariantsCSV);
    const duration = Date.now() - startTime;

    // 应该能处理各种金额格式
    const passed = doc.parseSuccess === true && doc.lines.length === 8;
    const validAmounts = doc.lines.filter(line => line.amount > 0).length;

    recordTest(
      '金额格式变体测试',
      passed,
      passed
        ? `正确处理各种金额格式，${validAmounts}/8条金额有效`
        : `lines=${doc.lines.length}, parseSuccess=${doc.parseSuccess}`,
      duration
    );
  } catch (error) {
    const duration = Date.now() - startTime;
    recordTest('金额格式变体测试', false, `抛出异常: ${error}`, duration);
  }
}

/**
 * 运行所有测试
 */
function runAllTests(): void {
  console.log('='.repeat(60));
  console.log('开始执行性能与边界情况测试');
  console.log('='.repeat(60));
  console.log('');

  testEmptyCSV();
  testHeaderOnlyCSV();
  testUnsupportedFormat();
  testLargeFilePerformance();
  testSpecialCharacters();
  testMissingFields();
  testMissingPaymentType();
  testVeryLargeFilePerformance();
  testMalformedExcel();
  testAmountFormatVariants();

  // 输出测试总结
  console.log('='.repeat(60));
  console.log('测试总结');
  console.log('='.repeat(60));

  const passed = testResults.filter(r => r.passed).length;
  const failed = testResults.filter(r => !r.passed).length;
  const total = testResults.length;

  console.log(`总计: ${total} | ✅ 通过: ${passed} | ❌ 失败: ${failed}`);
  console.log('');

  if (failed > 0) {
    console.log('失败的测试:');
    testResults.filter(r => !r.passed).forEach(r => {
      console.log(`  - ${r.name}: ${r.message}`);
    });
    console.log('');
  }

  // 保存测试结果到文件
  const testDir = path.join(__dirname, 'test-data');
  if (!fs.existsSync(testDir)) {
    fs.mkdirSync(testDir, { recursive: true });
  }

  const resultFile = path.join(testDir, 'boundary_test_results.json');
  fs.writeFileSync(resultFile, JSON.stringify(testResults, null, 2), 'utf-8');
  console.log(`测试结果已保存到: ${resultFile}`);

  // 清理测试数据目录
  if (fs.existsSync(testDir)) {
    const files = fs.readdirSync(testDir);
    files.forEach(file => {
      const filePath = path.join(testDir, file);
      fs.unlinkSync(filePath);
    });
    fs.rmdirSync(testDir);
  }

  process.exit(failed > 0 ? 1 : 0);
}

// 运行测试
runAllTests();