# Education Curricula, Exam Syllabi & EdTech Engineering Reference Pack

Use this pack alongside `ai-edu-forge` to prevent outdated textbook editions, stale exam syllabi, or obsolete EdTech/ML frameworks.

## 1. Mandatory Curriculum & Exam Freshness Rules
Never rely on training memory for current-year textbook revisions, provincial Gaokao/Zhongkao policies, or exam blueprint weights:
- **China National Standards & Official Textbooks (`search_web`)**:
  - Ministry of Education curriculum standards (义务教育课程方案和课程标准 / 普通高中课程标准修订): `site:moe.gov.cn`
  - People's Education Press (人教版最新修订教材目录与课标变化): `site:pep.com.cn`
  - National Education Examinations Authority (中国教育考试院 / 高考命题评价报告 / 考纲政策): `site:neea.edu.cn`
- **International / University / Certification Exams**:
  - Pin exact exam year & syllabus version (e.g., AP/IB/A-Level/SAT/GRE/考研大纲/软考大纲) from the official exam board before drafting predictions or lesson plans.

## 2. EdTech & Knowledge Tracing Engineering Sniff Targets
- **Knowledge Tracing & Psychometrics (`sniff.js`)**:
  - `node "<skill_dir>/scripts/sniff.js" "pykt-toolkit" pypi` (Deep Knowledge Tracing / BKT / AKT / DKT benchmarks)
  - `node "<skill_dir>/scripts/sniff.js" "pyBKT" pypi` / `"girth"` (Item Response Theory — 1PL/2PL/3PL IRT)
  - `node "<skill_dir>/scripts/sniff.js" "knowledge tracing LLM adaptive education" arxiv --sort=date`
- **Symbolic & Math Verification Engines**:
  - `node "<skill_dir>/scripts/sniff.js" "sympy" pypi` / `"z3-solver"` (mandatory programmatic verification of generated math/physics/chemistry problems and solutions!).

## 3. High-Risk EdTech Pitfalls
- **Textbook Edition Drift**: China 2024–2026 compulsory education textbooks (义务教育新教材, e.g., 七年级/八年级/一年级新课标版) reorganized units, vocabulary, and math/physics progressions compared to pre-2022 editions. Always confirm grade + publisher (人教版/北师大版/苏教版/沪科版/外研版) + province.
- **Exam Policy Drift**: "新高考" provinces use `3+1+2` or `3+3` with provincial/national unified papers (新课标 I/II 卷, 全国甲/乙卷退役变动); verify the target province's latest year paper structure before analyzing exam trends.
- **LLM Math/Science Solution Hallucinations**: Never trust unverified LLM mental arithmetic for STEM problem sets—always verify answers and distractors via Python (`sympy`/`numpy`/`scipy`).
