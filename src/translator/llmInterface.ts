/**
 * LLM翻译服务接口
 * 定义翻译服务接口，支持可选的LLM调用（若无API key则用本地术语字典作为fallback）
 */

import { StatementLine, PaymentTypeEnum } from '../types/statement';
import { lookupGlossary, expandGlossary, PlainExplanation } from './glossary';

/**
 * 翻译上下文
 * 包含翻译时需要的额外信息
 */
export interface TranslationContext {
  /** 项目名称 */
  itemName: string;
  /** 费用类别 */
  category: string;
  /** 支付类型 */
  paymentType: PaymentTypeEnum;
  /** 金额 */
  amount: number;
  /** 是否为verbose模式 */
  verbose?: boolean;
}

/**
 * LLM翻译结果
 */
export interface LLMTranslationResult {
  /** 原文 */
  original: string;
  /** 通俗化翻译 */
  plain: string;
  /** 是否使用了LLM（true）或本地字典（false） */
  usedLLM: boolean;
  /** 额外解释（可选） */
  explanation?: string;
}

/**
 * LLM翻译服务接口
 */
export interface LLMTranslator {
  /**
   * 将专业术语翻译为通俗语言
   * @param text 原始文本
   * @param context 翻译上下文
   * @returns 翻译结果
   */
  translateToPlain(text: string, context: TranslationContext): Promise<LLMTranslationResult>;

  /**
   * 检查翻译服务是否可用
   * @returns 是否可用
   */
  isAvailable(): boolean;

  /**
   * 获取翻译服务名称
   * @returns 服务名称
   */
  getName(): string;
}

/**
 * Mock LLM翻译器
 * 使用本地术语字典作为翻译，不依赖外部LLM服务
 */
export class MockLLMTranslator implements LLMTranslator {
  private name: string = 'MockLLMTranslator（本地术语字典）';

  /**
   * 将项目名称翻译为通俗语言
   * 使用本地术语字典进行匹配
   */
  async translateToPlain(
    text: string,
    context: TranslationContext
  ): Promise<LLMTranslationResult> {
    // 1. 先查术语字典
    const glossaryResult = lookupGlossary(text);

    if (glossaryResult) {
      return {
        original: text,
        plain: glossaryResult.plain,
        usedLLM: false,
        explanation: glossaryResult.example
      };
    }

    // 2. 尝试用expandGlossary处理更长的文本
    const expanded = expandGlossary(text);
    if (expanded !== text) {
      return {
        original: text,
        plain: expanded,
        usedLLM: false
      };
    }

    // 3. 如果都匹配不上，返回"原文[通俗解释]"格式
    const plainText = this.generateFallbackTranslation(context);
    return {
      original: text,
      plain: plainText,
      usedLLM: false
    };
  }

  /**
   * 生成兜底翻译
   * 根据上下文信息生成通俗解释
   */
  private generateFallbackTranslation(context: TranslationContext): string {
    const { itemName, category, paymentType, amount } = context;

    // 支付类型描述
    const paymentDesc = this.getPaymentTypeDescription(paymentType);

    // 金额描述
    const amountDesc = this.formatAmount(amount);

    // 返回组合描述
    if (category && category !== 'UNKNOWN') {
      return `${itemName}（${category}），${paymentDesc}，费用${amountDesc}`;
    }

    return `${itemName}，${paymentDesc}，费用${amountDesc}`;
  }

  /**
   * 获取支付类型描述
   */
  private getPaymentTypeDescription(paymentType: PaymentTypeEnum): string {
    switch (paymentType) {
      case PaymentTypeEnum.SELF_PAY:
        return '全额自费';
      case PaymentTypeEnum.MEDICAL_INSURANCE:
        return '医保报销';
      case PaymentTypeEnum.OUT_OF_POCKET:
        return '个人自付';
      case PaymentTypeEnum.GOVERNMENT_SUBSIDY:
        return '政府补贴';
      default:
        return '费用类别未知';
    }
  }

  /**
   * 格式化金额为中文描述
   */
  private formatAmount(amount: number): string {
    if (amount < 0) {
      return '负数（需核实）';
    }

    if (amount === 0) {
      return '零元';
    }

    // 简化显示：如果是整数，直接显示"X元"，否则显示小数
    if (Number.isInteger(amount)) {
      return `${amount}元`;
    }

    return `${amount.toFixed(2)}元`;
  }

  /**
   * Mock翻译器始终可用（不依赖外部服务）
   */
  isAvailable(): boolean {
    return true;
  }

  /**
   * 获取翻译器名称
   */
  getName(): string {
    return this.name;
  }
}

/**
 * 可配置的LLM翻译器
 * 支持连接外部LLM服务（如 OpenAI、Claude 等）
 */
export class ConfigurableLLMTranslator implements LLMTranslator {
  private apiKey: string;
  private endpoint: string;
  private model: string;
  private name: string;

  constructor(config: {
    apiKey?: string;
    endpoint?: string;
    model?: string;
  }) {
    this.apiKey = config.apiKey || process.env.LLM_API_KEY || '';
    this.endpoint = config.endpoint || process.env.LLM_ENDPOINT || '';
    this.model = config.model || 'gpt-3.5-turbo';
    this.name = `ConfigurableLLMTranslator（${this.model}）`;
  }

  /**
   * 使用外部LLM进行翻译
   */
  async translateToPlain(
    text: string,
    context: TranslationContext
  ): Promise<LLMTranslationResult> {
    // 如果没有配置API key，降级到Mock
    if (!this.apiKey || !this.endpoint) {
      const mock = new MockLLMTranslator();
      if (context.verbose) {
        console.warn('[LLM] 未配置API_KEY或ENDPOINT，降级到本地术语字典');
      }
      return mock.translateToPlain(text, context);
    }

    try {
      // 构建提示词
      const prompt = this.buildPrompt(text, context);

      // 调用LLM API
      const response = await this.callLLM(prompt);

      return {
        original: text,
        plain: response,
        usedLLM: true
      };
    } catch (error) {
      // LLM调用失败时降级到Mock
      if (context.verbose) {
        console.error(`[LLM] 调用失败，降级到本地术语字典:`, error);
      }
      const mock = new MockLLMTranslator();
      return mock.translateToPlain(text, context);
    }
  }

  /**
   * 构建LLM提示词
   */
  private buildPrompt(text: string, context: TranslationContext): string {
    const paymentDesc = this.getPaymentTypeDescription(context.paymentType);
    const categoryDesc = context.category || '未知类别';

    return `请将以下医疗费用项目名称翻译为普通患者能理解的大白话。

项目名称：${text}
费用类别：${categoryDesc}
支付类型：${paymentDesc}
金额：${context.amount}元

要求：
1. 通俗易懂，不使用专业术语或减少专业术语
2. 如"西药费"应翻译为"药品费用（化学药品）"
3. 如"CT检查费"应翻译为"CT检查费用（详细查看身体内部结构）"
4. 直接返回翻译结果，不要加前缀或解释`;
  }

  /**
   * 调用LLM API
   */
  private async callLLM(prompt: string): Promise<string> {
    // 注意：这是一个示例实现，实际使用时需要根据不同的LLM服务调整
    const response = await fetch(this.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`
      },
      body: JSON.stringify({
        model: this.model,
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.3,
        max_tokens: 100
      })
    });

    if (!response.ok) {
      throw new Error(`LLM API调用失败: ${response.status}`);
    }

    const data = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
    return data.choices?.[0]?.message?.content || prompt;
  }

  /**
   * 获取支付类型描述
   */
  private getPaymentTypeDescription(paymentType: PaymentTypeEnum): string {
    switch (paymentType) {
      case PaymentTypeEnum.SELF_PAY:
        return '全额自费（不在医保报销范围内）';
      case PaymentTypeEnum.MEDICAL_INSURANCE:
        return '医保报销（由医保基金支付）';
      case PaymentTypeEnum.OUT_OF_POCKET:
        return '个人自付（医保报销后需个人支付的部分）';
      case PaymentTypeEnum.GOVERNMENT_SUBSIDY:
        return '政府补贴';
      default:
        return '未知';
    }
  }

  /**
   * 检查LLM服务是否可用
   */
  isAvailable(): boolean {
    return Boolean(this.apiKey && this.endpoint);
  }

  /**
   * 获取翻译器名称
   */
  getName(): string {
    return this.name;
  }
}

/**
 * 翻译服务工厂函数
 * 根据环境变量或配置创建合适的翻译器
 */
export function createLLMTranslator(config?: {
  apiKey?: string;
  endpoint?: string;
  model?: string;
  forceMock?: boolean;
}): LLMTranslator {
  // 如果强制使用Mock
  if (config?.forceMock) {
    return new MockLLMTranslator();
  }

  // 如果提供了API key和endpoint，尝试使用ConfigurableLLMTranslator
  if (config?.apiKey && config?.endpoint) {
    return new ConfigurableLLMTranslator(config);
  }

  // 如果环境变量配置了LLM
  if (process.env.LLM_API_KEY && process.env.LLM_ENDPOINT) {
    return new ConfigurableLLMTranslator({
      apiKey: process.env.LLM_API_KEY,
      endpoint: process.env.LLM_ENDPOINT,
      model: process.env.LLM_MODEL
    });
  }

  // 默认使用MockLLMTranslator
  return new MockLLMTranslator();
}

/**
 * 导出默认翻译器实例
 */
export const defaultTranslator = createLLMTranslator();
