/** PRD 4.1 / 5.1 定义的领域模型，集中在此避免各模块各写一套造成幻觉。 */

export type ScaleType = 'likert_5'

export interface ScaleOption {
  value: number
  label: string
}

export interface ScaleConfig {
  type: ScaleType
  options: ScaleOption[]
}

/** 倾向等级：PRD 8.3 */
export type LevelKey = 'low' | 'mediumLow' | 'medium' | 'mediumHigh' | 'high'

export interface LevelRange {
  key: LevelKey
  label: string
  min: number
  max: number
}

/** 维度解释文案：报告"核心特质解析"用，来源于配置而非编造。 */
export interface DimensionCopy {
  what: string
  high: string
  medium: string
  low: string
  advantage: string
  risk: string
}

export interface Dimension {
  dimensionId: string
  dimensionName: string
  weight: number
  description: string
  copy: DimensionCopy
}

/** 候选方向：PRD 8.4 */
export interface Direction {
  directionId: string
  directionName: string
  description: string
  dimensionWeights: Record<string, number>
  suitableEnvironment: string
  requiredSkills: string
  realExperience: string
}

export interface ThemeConfig {
  themeId: string
  themeName: string
  description: string
  estimatedMinutes: number
  questionCount: number
  scale: ScaleConfig
  dimensions: Dimension[]
  directions: Direction[]
  levels: LevelRange[]
  actions: string[]
  reportTemplateId: string
  version: string
}

export interface Question {
  questionId: string
  themeId: string
  dimensionId: string
  questionText: string
  scaleType: ScaleType
  reverseScored: boolean
  weight: number
  tags: string[]
  version: string
}

export interface QuestionBank {
  themeId: string
  version: string
  questions: Question[]
}

export interface ThemeRegistryItem {
  themeId: string
  configPath: string
  questionBankPath: string
}

export interface ThemeRegistry {
  themes: ThemeRegistryItem[]
}

/** 题目快照：PRD 6.5，提交时只用快照计分。 */
export interface QuestionSnapshot {
  assessmentId: string
  themeId: string
  seed: number
  startedAt: string
  configVersion: string
  bankVersion: string
  questions: Question[]
  /** 题库不足等降级信息，写入快照便于追溯（PRD 6.3）。 */
  warnings: string[]
}

export type Answers = Record<string, number>

export interface DimensionScore {
  dimensionId: string
  dimensionName: string
  average: number
  percent: number
  level: LevelKey
  levelLabel: string
  questionCount: number
}

export interface DirectionMatch {
  directionId: string
  directionName: string
  score: number
  percent: number
  description: string
  suitableEnvironment: string
  requiredSkills: string
  realExperience: string
}

export interface ReportData {
  reportId: string
  themeId: string
  themeName: string
  completedAt: string
  durationMs: number
  versions: {
    theme: string
    bank: string
    scoring: string
  }
  seed: number | null
  summary: string
  dimensions: DimensionScore[]
  directions: DirectionMatch[]
  traitAnalysis: Array<{
    dimensionId: string
    dimensionName: string
    level: LevelKey
    text: string
    advantage: string
    risk: string
  }>
  cautions: string[]
  actions: string[]
  disclaimer: string
}

export interface AssessmentRecord {
  assessmentId: string
  themeId: string
  themeName: string
  seed: number | null
  startedAt: string
  updatedAt: string
  status: 'in_progress' | 'completed'
  answers: Answers
  snapshot: QuestionSnapshot | null
  report: ReportData | null
}
