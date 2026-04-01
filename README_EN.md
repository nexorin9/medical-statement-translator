# Medical Statement Translator

Translates professional medical insurance settlement statements into patient-readable versions, with clear categorization of self-pay/insurance/self-coverage, generating fee explanations that patients can understand.

## Features

- Supports CSV/Excel format medical settlement statement parsing
- Auto-identifies fee categories (medications, examinations, surgeries, bed charges, nursing, etc.)
- Auto-classifies payment types (self-pay/insurance/self-coverage)
- Medical terminology plain-language translation (local glossary + optional LLM enhancement)
- Generates HTML readable reports (print-friendly)
- CLI colorful summary output

---

## Installation

### Requirements

- Node.js >= 16.x
- npm >= 8.x

### Installation Steps

```bash
# Clone the project
git clone <repository-url>
cd medical-statement-translator

# Install dependencies
npm install
```

### Optional: Configure LLM Translation

To use LLM-enhanced translation, copy `.env.example` to `.env` and configure:

```bash
cp .env.example .env
```

Edit `.env`:

```env
LLM_API_KEY=your_api_key_here
LLM_ENDPOINT=https://api.openai.com/v1/chat/completions
LLM_MODEL=gpt-3.5-turbo
```

**Note**: Without LLM configuration, the program uses the local terminology dictionary for basic translation, and the functionality works normally.

---

## Build

```bash
# Compile TypeScript
npm run build

# Compile and run (if LLM is configured, set up .env first)
npm run dev
```

---

## Usage

### Command Line Arguments

```bash
node dist/cli.js --input <file> [options]
```

#### Required Arguments

| Argument | Description |
|----------|-------------|
| `--input <file>` | Path to the settlement statement file (CSV or Excel) |

#### Optional Arguments

| Argument | Description | Default |
|----------|-------------|---------|
| `--output <dir>` | Output directory | Current directory |
| `--format <type>` | Output format: `html`, `text`, `both` | `both` |
| `--verbose` | Show detailed processing logs | false |

#### Example Commands

```bash
# Basic usage (generate HTML + text summary)
node dist/cli.js --input data/sample_statement.csv

# Generate HTML report only
node dist/cli.js --input data/sample_statement.csv --format html

# Generate text summary only
node dist/cli.js --input data/sample_statement.csv --format text

# Specify output directory
node dist/cli.js --input data/sample_statement.csv --output ./output

# Show detailed logs
node dist/cli.js --input data/sample_statement.csv --verbose

# Use Excel file
node dist/cli.js --input data/sample_statement.xlsx --format both
```

#### View Help

```bash
node dist/cli.js --help
```

---

## Input File Format

### Supported Column Names (Auto-detected)

| Field | Supported Column Aliases |
|-------|-------------------------|
| Item Name | `项目名称`, `项目`, `明细`, `费用名称`, `项目名称` |
| Amount | `金额`, `费用`, `单价`, `总金额`, `合计` |
| Payment Type | `支付类型`, `付款方式`, `自费/医保`, `支付方式` |
| Category | `类别`, `费用类别`, `项目类别` |
| Unit | `单位` |
| Quantity | `数量`, `数量` |
| Unit Price | `单价` |
| Specification | `规格`, `型号` |

### Sample CSV File

`data/sample_statement.csv` example content:

```csv
项目名称,金额,支付类型,类别,单位,数量,单价,规格
注射用头孢呋辛钠,45.50,医保,药品,支,1,45.50,0.75g
氯化钠注射液,12.80,医保,药品,瓶,1,12.80,100ml
血糖试纸,85.00,自费,材料,盒,1,85.00,50片装
常规心电图,35.00,医保,检查,次,1,35.00,
腹腔镜胆囊切除术,2850.00,医保,手术,次,1,2850.00,
```

---

## Output Examples

### HTML Report

Generated HTML report includes:

- **Fee Category Cards**: Red (self-pay), Blue (insurance), Orange (self-coverage)
- **Detail Table**: Original name, plain-language name, amount, payment type
- **Term Explanations**: Hover for professional terminology explanations
- **Summary Statistics**: Category totals, total fees
- **Print-friendly**: Browser print support

### CLI Colorful Summary

```
========================================
   Medical Statement Translator - Fee Summary
========================================

Total: ¥7,892.30

【Self-Pay】  ¥170.00  (2.2%)
  - Blood Glucose Test Strips: ¥85.00
  - Disposable Infusion Set: ¥15.00
  - Insulin Pen Needles: ¥65.00
  - Tetanus Immunoglobulin: ¥185.00

【Insurance】  ¥6,731.50  (85.3%)
  - Laparoscopic Cholecystectomy: ¥2,850.00
  - CT Scan (Multi-slice Spiral): ¥420.00
  - MRI: ¥680.00
  - Color Doppler Ultrasound: ¥186.00
  ...

【Self-Coverage】  ¥990.80  (12.6%)
  - Blood Products (Human Albumin): ¥520.00 x 2

----------------------------------------
Top 5 Highest Fee Items:
  1. Laparoscopic Cholecystectomy: ¥2,850.00
  2. Blood Products (Human Albumin): ¥1,040.00
  3. ICU Bed Fee: ¥560.00
  ...
========================================
```

---

## Project Structure

```
medical-statement-translator/
├── src/
│   ├── parser/           # Parser module
│   │   ├── csvParser.ts         # CSV parsing
│   │   ├── excelParser.ts        # Excel parsing
│   │   ├── autoParser.ts         # Auto format detection
│   │   ├── categoryClassifier.ts  # Fee category classification
│   │   └── paymentTypeClassifier.ts  # Payment type classification
│   ├── translator/       # Translation engine
│   │   ├── glossary.ts           # Local terminology dictionary
│   │   ├── llmInterface.ts       # LLM interface
│   │   ├── lineTranslator.ts     # Single record translation
│   │   └── documentTranslator.ts  # Full document translation
│   ├── report/            # Report generation
│   │   └── htmlReportGenerator.ts  # HTML report
│   ├── cli/              # Command line tool
│   │   ├── index.ts              # CLI entry
│   │   └── summaryPrinter.ts     # Colorful summary output
│   ├── types/             # Type definitions
│   │   └── statement.ts          # Settlement statement types
│   ├── utils/             # Utilities
│   │   └── fileManager.ts        # File management
│   └── main.ts            # Main entry point
├── data/
│   └── sample_statement.csv      # Sample data
├── templates/
│   └── report.html               # HTML report template
├── .env.example          # Environment variables example
├── .gitignore
├── package.json
├── tsconfig.json
└── README.md
```

---

## FAQ

### Q: What file formats are supported?

Supports CSV (.csv) and Excel (.xlsx, .xls) formats. The program automatically selects the appropriate parser based on file extension.

### Q: Is LLM configuration required?

No. The local terminology dictionary includes 50+ common medical terms and can independently complete basic translation. Configuring LLM provides more natural and detailed plain-language explanations.

### Q: What if column names don't match?

The program supports multiple column name alias mappings. For example, `项目名称`, `项目`, `明细` all map to `itemName`. For special column names, please submit an Issue.

### Q: How are abnormal amounts handled?

`categoryClassifier.ts` includes abnormal amount detection rules that can identify:
- Abnormally high individual amounts (may be materials/surgery fees)
- Abnormally low individual amounts (may be billing unit issues)

### Q: What are the output file naming rules?

- HTML report: `original_filename_translated.html`
- Text summary: `original_filename_summary.txt`

For example: `sample_statement.csv` → `sample_statement_translated.html`, `sample_statement_summary.txt`

### Q: Does it support batch processing multiple files?

Current version supports single file processing. For batch processing, you can use shell scripts:

```bash
for f in data/*.csv; do
  node dist/cli.js --input "$f"
done
```

### Q: Where are the log files?

Runtime logs are located at `logs/translation_YYYYMMDD.log`. Check logs for parsing exceptions.

---

## Tech Stack

- **Language**: TypeScript
- **Parsing Library**: xlsx (supports CSV/Excel)
- **Type System**: TypeScript built-in
- **CLI**: Native commander-style argument parsing

---

## License

MIT License

---

## Support the Author

If you find this project helpful, feel free to buy me a coffee! ☕

![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| Chain | Address |
|-------|---------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
