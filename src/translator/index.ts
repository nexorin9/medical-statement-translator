/**
 * 翻译模块导出
 */

// 术语字典
export {
  lookupGlossary,
  expandGlossary,
  getAllGlossaryTerms,
  getGlossarySize,
  PlainExplanation,
  MEDICAL_GLOSSARY
} from './glossary';

// LLM翻译服务接口
export {
  LLMTranslator,
  LLMTranslationResult,
  TranslationContext,
  MockLLMTranslator,
  ConfigurableLLMTranslator,
  createLLMTranslator,
  defaultTranslator
} from './llmInterface';

// 单条费用记录翻译
export {
  TranslatedLine,
  translateLine,
  translateLineSync,
  plainAmountDescription,
  formatCurrency
} from './lineTranslator';

// 结算单全文翻译
export {
  TranslatedDocument,
  TranslatedMetadata,
  TranslatedPatient,
  TranslatedSummary,
  CategoryStatistic,
  PaymentTypeStatistic,
  translateDocument,
  translateDocumentSync,
  createDefaultDocumentTranslator
} from './documentTranslator';
