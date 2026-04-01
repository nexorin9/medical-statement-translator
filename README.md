# Medical Statement Translator（医保结算单可读翻译器）

将专业医保结算单翻译为患者可读版本，自费/医保/自付分层标注，生成患者看得懂的费用说明。

## 功能特性

- 支持 CSV/Excel 格式医保结算单解析
- 自动识别费用类别（药品、检查、手术、床位、护理等）
- 支付类型自动分类（自费/医保/自付）
- 医学术语通俗翻译（本地词库+可选LLM增强）
- 生成 HTML 可读报告（打印友好）
- CLI 彩色摘要输出

---

## 安装

### 环境要求

- Node.js >= 16.x
- npm >= 8.x

### 安装步骤

```bash
# 克隆项目
git clone <repository-url>
cd medical-statement-translator

# 安装依赖
npm install
```

### 可选：配置 LLM 翻译

如需使用 LLM 增强翻译功能，复制 `.env.example` 为 `.env` 并配置：

```bash
cp .env.example .env
```

编辑 `.env`：

```env
LLM_API_KEY=your_api_key_here
LLM_ENDPOINT=https://api.openai.com/v1/chat/completions
LLM_MODEL=gpt-3.5-turbo
```

**注意**：不配置 LLM 时，程序使用本地术语字典进行基础翻译，功能可正常使用。

---

## 编译

```bash
# 编译 TypeScript
npm run build

# 编译并运行（如已配置 LLM，需先配置 .env）
npm run dev
```

---

## 使用方法

### 命令行参数

```bash
node dist/cli.js --input <file> [选项]
```

#### 必需参数

| 参数 | 说明 |
|------|------|
| `--input <file>` | 输入的结算单文件路径（CSV 或 Excel） |

#### 可选参数

| 参数 | 说明 | 默认值 |
|------|------|--------|
| `--output <dir>` | 输出目录 | 当前目录 |
| `--format <type>` | 输出格式：`html`、`text`、`both` | `both` |
| `--verbose` | 显示详细处理日志 | false |

#### 示例命令

```bash
# 基本用法（生成 HTML + 文本摘要）
node dist/cli.js --input data/sample_statement.csv

# 仅生成 HTML 报告
node dist/cli.js --input data/sample_statement.csv --format html

# 仅生成文本摘要
node dist/cli.js --input data/sample_statement.csv --format text

# 指定输出目录
node dist/cli.js --input data/sample_statement.csv --output ./output

# 显示详细日志
node dist/cli.js --input data/sample_statement.csv --verbose

# 使用 Excel 文件
node dist/cli.js --input data/sample_statement.xlsx --format both
```

#### 查看帮助

```bash
node dist/cli.js --help
```

---

## 输入文件格式

### 支持的列名（自动识别）

| 字段 | 支持的列名别名 |
|------|----------------|
| 项目名称 | `项目名称`、`项目`、`明细`、`费用名称`、`项目名称` |
| 金额 | `金额`、`费用`、`单价`、`总金额`、`合计` |
| 支付类型 | `支付类型`、`付款方式`、`自费/医保`、`支付方式` |
| 类别 | `类别`、`费用类别`、`项目类别` |
| 单位 | `单位` |
| 数量 | `数量`、`数量` |
| 单价 | `单价` |
| 规格 | `规格`、`型号` |

### 示例 CSV 文件

`data/sample_statement.csv` 内容示例：

```csv
项目名称,金额,支付类型,类别,单位,数量,单价,规格
注射用头孢呋辛钠,45.50,医保,药品,支,1,45.50,0.75g
氯化钠注射液,12.80,医保,药品,瓶,1,12.80,100ml
血糖试纸,85.00,自费,材料,盒,1,85.00,50片装
常规心电图,35.00,医保,检查,次,1,35.00,
腹腔镜胆囊切除术,2850.00,医保,手术,次,1,2850.00,
```

---

## 输出示例

### HTML 报告

生成的 HTML 报告包含：

- **费用分层卡片**：红色（自费）、蓝色（医保）、橙色（自付）
- **明细表格**：包含原始名称、通俗名称、金额、支付类型
- **术语解释**：鼠标悬停显示专业术语通俗解释
- **汇总统计**：各类别总额、总费用
- **打印友好**：支持浏览器打印

### CLI 彩色摘要

```
========================================
   医保结算单翻译 - 费用汇总
========================================

总费用: ¥7,892.30

【自费】  ¥170.00  (2.2%)
  - 血糖试纸: ¥85.00
  - 一次性输液器: ¥15.00
  - 胰岛素笔用针头: ¥65.00
  - 破伤风免疫球蛋白: ¥185.00

【医保】  ¥6,731.50  (85.3%)
  - 腹腔镜胆囊切除术: ¥2,850.00
  - CT扫描(多层螺旋): ¥420.00
  - 磁共振成像(MRI): ¥680.00
  - 彩色多普勒超声检查: ¥186.00
  ...

【自付】  ¥990.80  (12.6%)
  - 血液制品(人血白蛋白): ¥520.00 x 2

----------------------------------------
费用最高的 5 个项目:
  1. 腹腔镜胆囊切除术: ¥2,850.00
  2. 血液制品(人血白蛋白): ¥1,040.00
  3. 重症监护病房床位费: ¥560.00
  ...
========================================
```

---

## 项目结构

```
medical-statement-translator/
├── src/
│   ├── parser/           # 解析器模块
│   │   ├── csvParser.ts         # CSV 解析
│   │   ├── excelParser.ts        # Excel 解析
│   │   ├── autoParser.ts         # 自动格式检测
│   │   ├── categoryClassifier.ts  # 费用类别分类
│   │   └── paymentTypeClassifier.ts  # 支付类型分类
│   ├── translator/       # 翻译引擎
│   │   ├── glossary.ts           # 本地术语字典
│   │   ├── llmInterface.ts       # LLM 接口
│   │   ├── lineTranslator.ts     # 单条记录翻译
│   │   └── documentTranslator.ts  # 整文档翻译
│   ├── report/            # 报告生成
│   │   └── htmlReportGenerator.ts  # HTML 报告
│   ├── cli/              # 命令行工具
│   │   ├── index.ts              # CLI 入口
│   │   └── summaryPrinter.ts     # 彩色摘要输出
│   ├── types/             # 类型定义
│   │   └── statement.ts          # 结算单类型
│   ├── utils/             # 工具函数
│   │   └── fileManager.ts        # 文件管理
│   └── main.ts            # 主程序入口
├── data/
│   └── sample_statement.csv      # 示例数据
├── templates/
│   └── report.html               # HTML 报告模板
├── .env.example          # 环境变量示例
├── .gitignore
├── package.json
├── tsconfig.json
└── README.md
```

---

## 常见问题

### Q: 支持哪些文件格式？

支持 CSV（.csv）和 Excel（.xlsx、.xls）格式。程序会根据文件扩展名自动选择解析器。

### Q: 必须配置 LLM 才能使用吗？

不需要。本地术语字典已包含 50+ 常见医学术语，可独立完成基础翻译。配置 LLM 可获得更自然、更详细的通俗解释。

### Q: 输入文件列名不匹配怎么办？

程序支持多种列名别名映射，如「项目名称」「项目」「明细」都会映射到 `itemName`。如遇特殊列名，可提交 Issue。

### Q: 如何处理异常金额？

`categoryClassifier.ts` 包含异常金额检测规则，可识别：
- 异常高的单项金额（可能是材料费/手术费）
- 异常低的单项金额（可能是计费单位问题）

### Q: 输出文件命名规则？

- HTML 报告：`原始文件名_translated.html`
- 文本摘要：`原始文件名_summary.txt`

例如：`sample_statement.csv` → `sample_statement_translated.html`、`sample_statement_summary.txt`

### Q: 支持批量处理多个文件吗？

当前版本支持单文件处理。如需批量处理，可使用 shell 脚本循环调用：

```bash
for f in data/*.csv; do
  node dist/cli.js --input "$f"
done
```

### Q: 日志文件在哪里？

运行时日志位于 `logs/translation_YYYYMMDD.log`。如遇解析异常，可查看日志定位问题。

---

## 技术栈

- **语言**: TypeScript
- **解析库**: xlsx（支持 CSV/Excel）
- **类型系统**: TypeScript 内置
- **CLI**: 原生 commander-style 参数解析

---

## 许可证

MIT License

---

## 支持作者

如果您觉得这个项目对您有帮助，欢迎打赏支持！
Wechat:gdgdmp
![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| 币种 | 地址 |
|------|------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
