/**
 * HTML可读报告生成器
 * 生成格式良好的HTML可读报告，包含费用分层表格、术语解释弹窗、汇总统计图表、打印友好样式
 */

import {
  TranslatedDocument,
  TranslatedLine,
  PaymentTypeStatistic,
  CategoryStatistic
} from '../translator/documentTranslator';
import { PaymentTypeEnum } from '../types/statement';

/**
 * 生成HTML可读报告
 * @param translatedDoc 翻译后的结算单
 * @returns HTML字符串
 */
export function generateHTMLReport(translatedDoc: TranslatedDocument): string {
  const { metadata, patient, lines, summary, plainLanguageSummary, translatorName } = translatedDoc;

  // 获取支付类型颜色
  const getPaymentTypeColor = (type: PaymentTypeEnum): string => {
    const colors: Record<PaymentTypeEnum, string> = {
      [PaymentTypeEnum.MEDICAL_INSURANCE]: '#1890ff', // 蓝色 - 医保
      [PaymentTypeEnum.SELF_PAY]: '#ff4d4f',          // 红色 - 自费
      [PaymentTypeEnum.OUT_OF_POCKET]: '#fa8c16',      // 橙色 - 自付
      [PaymentTypeEnum.GOVERNMENT_SUBSIDY]: '#52c41a', // 绿色 - 政府补贴
      [PaymentTypeEnum.UNKNOWN]: '#999999'             // 灰色 - 未知
    };
    return colors[type] || '#999999';
  };

  // 获取支付类型标签
  const getPaymentTypeLabel = (type: PaymentTypeEnum): string => {
    const labels: Record<PaymentTypeEnum, string> = {
      [PaymentTypeEnum.MEDICAL_INSURANCE]: '医保报销',
      [PaymentTypeEnum.SELF_PAY]: '自费',
      [PaymentTypeEnum.OUT_OF_POCKET]: '个人自付',
      [PaymentTypeEnum.GOVERNMENT_SUBSIDY]: '政府补贴',
      [PaymentTypeEnum.UNKNOWN]: '未知'
    };
    return labels[type] || '未知';
  };

  // 生成汇总卡片HTML
  const generateSummaryCards = (): string => {
    const cards: string[] = [];
    const paymentStats = summary.paymentTypeStatistics;

    // 总费用卡片
    cards.push(`
      <div class="summary-card total">
        <div class="card-label">总费用</div>
        <div class="card-amount">${summary.formattedTotalAmount}</div>
        <div class="card-desc">${plainLanguageDescription(summary.totalAmount)}</div>
      </div>
    `);

    // 各支付类型卡片
    for (const stat of paymentStats) {
      const color = getPaymentTypeColor(stat.paymentType);
      cards.push(`
        <div class="summary-card" style="border-left: 4px solid ${color};">
          <div class="card-label">${getPaymentTypeLabel(stat.paymentType)}</div>
          <div class="card-amount" style="color: ${color};">${stat.formattedAmount}</div>
          <div class="card-percentage">${stat.percentage.toFixed(1)}%</div>
          <div class="card-desc">${plainLanguageDescription(stat.totalAmount)}</div>
        </div>
      `);
    }

    return cards.join('');
  };

  // 生成费用明细表格行HTML
  const generateTableRows = (): string => {
    const rows: string[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const { originalLine } = line;
      const color = getPaymentTypeColor(originalLine.paymentType);
      const zebraClass = i % 2 === 0 ? 'even-row' : 'odd-row';

      // 术语解释tooltip
      const glossaryTip = line.glossaryExplanation
        ? `<span class="glossary-tip" data-explanation="${escapeHtml(line.glossaryExplanation.plain)}">ℹ️</span>`
        : '';

      rows.push(`
        <tr class="${zebraClass}">
          <td class="col-index">${i + 1}</td>
          <td class="col-name">
            <span class="item-name">${escapeHtml(line.plainItemName)}</span>
            ${glossaryTip}
          </td>
          <td class="col-category">${escapeHtml(line.plainCategory)}</td>
          <td class="col-payment" style="color: ${color};">
            <span class="payment-badge" style="background: ${color}20; color: ${color};">
              ${getPaymentTypeLabel(originalLine.paymentType)}
            </span>
          </td>
          <td class="col-amount">${line.formattedAmount}</td>
          <td class="col-plain-amount">${line.plainAmountDescription}</td>
        </tr>
      `);
    }

    return rows.join('');
  };

  // 生成费用类别统计条形图HTML
  const generateCategoryBars = (): string => {
    const bars: string[] = [];
    const maxAmount = Math.max(...summary.categoryStatistics.map(s => s.totalAmount), 1);

    for (const stat of summary.categoryStatistics) {
      const barWidth = (stat.totalAmount / maxAmount) * 100;
      bars.push(`
        <div class="category-bar-item">
          <div class="category-bar-label">
            <span>${escapeHtml(stat.categoryChinese)}</span>
            <span>${stat.formattedAmount}</span>
          </div>
          <div class="category-bar-track">
            <div class="category-bar-fill" style="width: ${barWidth}%;"></div>
          </div>
          <div class="category-bar-percentage">${stat.percentage.toFixed(1)}%</div>
        </div>
      `);
    }

    return bars.join('');
  };

  // 生成术语解释区块HTML
  const generateGlossarySection = (): string => {
    // 收集所有有解释的术语
    const glossaryItems = lines
      .filter(line => line.glossaryExplanation)
      .map(line => ({
        term: line.originalLine.itemName,
        explanation: line.glossaryExplanation!
      }));

    if (glossaryItems.length === 0) {
      return '';
    }

    const items = glossaryItems.map(item => `
      <div class="glossary-item">
        <div class="glossary-term">${escapeHtml(item.term)}</div>
        <div class="glossary-plain">${escapeHtml(item.explanation.plain)}</div>
        ${item.explanation.example ? `<div class="glossary-example">例如：${escapeHtml(item.explanation.example)}</div>` : ''}
      </div>
    `).join('');

    return `
      <section class="glossary-section">
        <h2>📖 术语解释</h2>
        <div class="glossary-grid">
          ${items}
        </div>
      </section>
    `;
  };

  // 组装完整HTML
  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>医保结算单 - ${metadata.hospitalName || '医疗费用明细'}</title>
  <style>
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }

    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Hiragino Sans GB',
                   'Microsoft YaHei', 'Helvetica Neue', Helvetica, Arial, sans-serif;
      line-height: 1.6;
      color: #333;
      background: #f5f5f5;
      padding: 20px;
    }

    .container {
      max-width: 1000px;
      margin: 0 auto;
      background: #fff;
      border-radius: 8px;
      box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
      overflow: hidden;
    }

    /* 页眉 */
    .header {
      background: linear-gradient(135deg, #1890ff 0%, #096dd9 100%);
      color: white;
      padding: 30px;
      text-align: center;
    }

    .header h1 {
      font-size: 24px;
      margin-bottom: 10px;
    }

    .header-meta {
      font-size: 14px;
      opacity: 0.9;
    }

    /* 患者信息 */
    .patient-info {
      padding: 20px 30px;
      background: #fafafa;
      border-bottom: 1px solid #eee;
    }

    .patient-info h2 {
      font-size: 16px;
      color: #666;
      margin-bottom: 10px;
    }

    .patient-details {
      display: flex;
      flex-wrap: wrap;
      gap: 20px;
    }

    .patient-detail {
      font-size: 14px;
    }

    .patient-detail span {
      color: #999;
    }

    /* 汇总卡片 */
    .summary-cards {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 16px;
      padding: 20px 30px;
    }

    .summary-card {
      background: #fff;
      border: 1px solid #e8e8e8;
      border-radius: 8px;
      padding: 16px;
      transition: box-shadow 0.3s;
    }

    .summary-card:hover {
      box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
    }

    .summary-card.total {
      background: linear-gradient(135deg, #f0f5ff 0%, #e6f0ff 100%);
      border: 2px solid #1890ff;
    }

    .card-label {
      font-size: 12px;
      color: #999;
      margin-bottom: 8px;
    }

    .card-amount {
      font-size: 24px;
      font-weight: 600;
      margin-bottom: 4px;
    }

    .card-percentage {
      font-size: 12px;
      color: #666;
    }

    .card-desc {
      font-size: 12px;
      color: #999;
      margin-top: 4px;
    }

    /* 通俗总结 */
    .plain-summary {
      margin: 0 30px 20px;
      padding: 16px;
      background: #fffbe6;
      border: 1px solid #ffe58f;
      border-radius: 8px;
      font-size: 14px;
      color: #8c6d1f;
    }

    /* 费用明细表格 */
    .detail-section {
      padding: 20px 30px;
    }

    .detail-section h2 {
      font-size: 16px;
      color: #333;
      margin-bottom: 16px;
    }

    .table-wrapper {
      overflow-x: auto;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 14px;
    }

    th {
      background: #f5f5f5;
      padding: 12px 8px;
      text-align: left;
      font-weight: 600;
      color: #666;
      border-bottom: 2px solid #e8e8e8;
    }

    td {
      padding: 12px 8px;
      border-bottom: 1px solid #f0f0f0;
    }

    .even-row {
      background: #fff;
    }

    .odd-row {
      background: #fafafa;
    }

    tr:hover {
      background: #f0f7ff;
    }

    .col-index {
      width: 50px;
      color: #999;
    }

    .col-name {
      min-width: 150px;
    }

    .item-name {
      font-weight: 500;
    }

    .col-category {
      width: 120px;
      color: #666;
    }

    .col-payment {
      width: 100px;
    }

    .payment-badge {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 4px;
      font-size: 12px;
    }

    .col-amount {
      width: 100px;
      text-align: right;
      font-weight: 500;
    }

    .col-plain-amount {
      width: 150px;
      color: #999;
      font-size: 12px;
    }

    /* 术语提示 */
    .glossary-tip {
      display: inline-block;
      margin-left: 4px;
      cursor: help;
      color: #1890ff;
      font-size: 12px;
    }

    .glossary-tip:hover::after {
      content: attr(data-explanation);
      position: absolute;
      background: #fff;
      border: 1px solid #ddd;
      border-radius: 4px;
      padding: 8px 12px;
      font-size: 12px;
      color: #333;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15);
      z-index: 100;
      max-width: 200px;
      white-space: normal;
    }

    /* 费用类别统计 */
    .category-section {
      padding: 20px 30px;
      border-top: 1px solid #f0f0f0;
    }

    .category-section h2 {
      font-size: 16px;
      color: #333;
      margin-bottom: 16px;
    }

    .category-bar-item {
      margin-bottom: 12px;
    }

    .category-bar-label {
      display: flex;
      justify-content: space-between;
      font-size: 13px;
      margin-bottom: 4px;
    }

    .category-bar-track {
      height: 8px;
      background: #f0f0f0;
      border-radius: 4px;
      overflow: hidden;
    }

    .category-bar-fill {
      height: 100%;
      background: linear-gradient(90deg, #1890ff 0%, #69c0ff 100%);
      border-radius: 4px;
      transition: width 0.5s ease;
    }

    .category-bar-percentage {
      font-size: 11px;
      color: #999;
      text-align: right;
      margin-top: 2px;
    }

    /* 术语解释区块 */
    .glossary-section {
      padding: 20px 30px;
      background: #fafafa;
      border-top: 1px solid #f0f0f0;
    }

    .glossary-section h2 {
      font-size: 16px;
      color: #333;
      margin-bottom: 16px;
    }

    .glossary-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
      gap: 12px;
    }

    .glossary-item {
      background: #fff;
      border: 1px solid #e8e8e8;
      border-radius: 6px;
      padding: 12px;
    }

    .glossary-term {
      font-weight: 600;
      color: #1890ff;
      margin-bottom: 4px;
    }

    .glossary-plain {
      font-size: 13px;
      color: #333;
    }

    .glossary-example {
      font-size: 12px;
      color: #999;
      margin-top: 4px;
    }

    /* 页脚 */
    .footer {
      padding: 20px 30px;
      background: #f5f5f5;
      text-align: center;
      font-size: 12px;
      color: #999;
    }

    /* 打印样式 */
    @media print {
      body {
        background: #fff;
        padding: 0;
      }

      .container {
        box-shadow: none;
        border-radius: 0;
      }

      .summary-cards {
        grid-template-columns: repeat(3, 1fr);
      }

      .category-section,
      .glossary-section {
        page-break-inside: avoid;
      }

      .glossary-tip:hover::after {
        display: none;
      }
    }

    /* 响应式 */
    @media (max-width: 768px) {
      body {
        padding: 10px;
      }

      .header {
        padding: 20px;
      }

      .summary-cards {
        padding: 15px;
        grid-template-columns: repeat(2, 1fr);
      }

      .detail-section,
      .category-section,
      .glossary-section {
        padding: 15px;
      }

      table {
        font-size: 12px;
      }

      th, td {
        padding: 8px 4px;
      }

      .col-plain-amount {
        display: none;
      }
    }
  </style>
</head>
<body>
  <div class="container">
    <!-- 页眉 -->
    <header class="header">
      <h1>🏥 医保结算单</h1>
      <div class="header-meta">
        ${metadata.hospitalName ? `${escapeHtml(metadata.hospitalName)} · ` : ''}
        ${metadata.departmentName ? `${escapeHtml(metadata.departmentName)} · ` : ''}
        ${metadata.settlementDate || new Date().toLocaleDateString('zh-CN')}
      </div>
    </header>

    <!-- 患者信息 -->
    <section class="patient-info">
      <h2>👤 患者信息</h2>
      <div class="patient-details">
        ${patient.name ? `<div class="patient-detail"><span>姓名：</span>${escapeHtml(patient.name)}</div>` : ''}
        ${patient.gender ? `<div class="patient-detail"><span>性别：</span>${escapeHtml(patient.gender)}</div>` : ''}
        ${patient.age ? `<div class="patient-detail"><span>年龄：</span>${patient.age}岁</div>` : ''}
        ${patient.medicalRecordNumber ? `<div class="patient-detail"><span>病案号：</span>${escapeHtml(patient.medicalRecordNumber)}</div>` : ''}
        ${metadata.hospitalDays ? `<div class="patient-detail"><span>住院天数：</span>${metadata.hospitalDays}天</div>` : ''}
        ${metadata.admissionDate && metadata.dischargeDate
          ? `<div class="patient-detail"><span>住院时间：</span>${escapeHtml(metadata.admissionDate)} 至 ${escapeHtml(metadata.dischargeDate)}</div>`
          : ''}
      </div>
    </section>

    <!-- 汇总卡片 -->
    <section class="summary-cards">
      ${generateSummaryCards()}
    </section>

    <!-- 通俗语言总结 -->
    <div class="plain-summary">
      💡 ${escapeHtml(plainLanguageSummary)}
    </div>

    <!-- 费用明细 -->
    <section class="detail-section">
      <h2>📋 费用明细</h2>
      <div class="table-wrapper">
        <table>
          <thead>
            <tr>
              <th class="col-index">#</th>
              <th class="col-name">项目名称</th>
              <th class="col-category">费用类别</th>
              <th class="col-payment">支付类型</th>
              <th class="col-amount">金额</th>
              <th class="col-plain-amount">金额说明</th>
            </tr>
          </thead>
          <tbody>
            ${generateTableRows()}
          </tbody>
        </table>
      </div>
    </section>

    <!-- 费用类别统计 -->
    <section class="category-section">
      <h2>📊 费用类别分布</h2>
      ${generateCategoryBars()}
    </section>

    <!-- 术语解释 -->
    ${generateGlossarySection()}

    <!-- 页脚 -->
    <footer class="footer">
      <p>由 ${escapeHtml(translatorName)} 生成 · ${new Date().toLocaleString('zh-CN')}</p>
      <p>本报告仅供参考，如有疑问请咨询医院医保办</p>
    </footer>
  </div>
</body>
</html>`;

  return html;
}

/**
 * 将数字金额转换为中文口语描述
 */
function plainLanguageDescription(amount: number): string {
  if (amount <= 0) return '零元';

  const units = ['', '万', '千', '百', '十', '元'];
  const digits = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

  const integerPart = Math.floor(amount);
  const intStr = integerPart.toString();
  let result = '';

  for (let i = 0; i < intStr.length; i++) {
    const digit = parseInt(intStr[i]);
    const pos = intStr.length - i;
    const unitIndex = Math.min(pos, units.length - 1);

    if (digit === 0) {
      if (result.length > 0 && result[result.length - 1] !== '零') {
        result += '零';
      }
    } else {
      result += digits[digit] + units[unitIndex];
    }
  }

  result = result.replace(/零+/g, '零').replace(/零$/, '').replace(/^一十/, '十');

  return result || '零元';
}

/**
 * HTML特殊字符转义
 */
function escapeHtml(text: string | undefined): string {
  if (!text) return '';
  const map: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  };
  return text.replace(/[&<>"']/g, char => map[char]);
}
