/**
 * PRD 8 评分逻辑。全部纯函数，输入快照+答案，输出分数。
 * 只用快照中的题目计分（PRD 6.5），不重新读题库。
 */
import type {
  Answers,
  DimensionScore,
  DirectionMatch,
  LevelRange,
  Question,
  QuestionSnapshot,
  ThemeConfig,
} from '../types'

export const SCORING_VERSION = '1.0.0'

/** 反向题转换：6 - 原始分（PRD 5.3）。 */
export function finalScore(question: Question, raw: number): number {
  return question.reverseScored ? 6 - raw : raw
}

export function isValidAnswer(raw: unknown): raw is number {
  return typeof raw === 'number' && Number.isInteger(raw) && raw >= 1 && raw <= 5
}

/** 提交前校验：缺失与非法答案分别列出，便于定位第一道未答题（PRD 7.3 / 12.2）。 */
export function validateAnswers(
  snapshot: QuestionSnapshot,
  answers: Answers,
): { ok: boolean; missing: string[]; invalid: string[] } {
  const missing: string[] = []
  const invalid: string[] = []
  for (const q of snapshot.questions) {
    const raw = answers[q.questionId]
    if (raw === undefined) missing.push(q.questionId)
    else if (!isValidAnswer(raw)) invalid.push(q.questionId)
  }
  return { ok: missing.length === 0 && invalid.length === 0, missing, invalid }
}

/** 等级判定：按 max 升序匹配，用 1e-9 容忍浮点边界（PRD 8.3）。 */
export function resolveLevel(average: number, levels: readonly LevelRange[]): LevelRange | null {
  if (levels.length === 0) return null
  const ordered = levels.slice().sort((a, b) => a.max - b.max)
  for (const level of ordered) {
    if (average <= level.max + 1e-9) return level
  }
  return ordered[ordered.length - 1]
}

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

/** 维度最终分 = Σ(题目最终分 × 题目权重) ÷ Σ(题目权重)（PRD 8.2）。 */
export function computeDimensionScores(
  config: ThemeConfig,
  snapshot: QuestionSnapshot,
  answers: Answers,
): DimensionScore[] {
  return config.dimensions.map((dimension) => {
    const questions = snapshot.questions.filter((q) => q.dimensionId === dimension.dimensionId)
    let weightedSum = 0
    let weightTotal = 0
    let counted = 0

    for (const q of questions) {
      const raw = answers[q.questionId]
      if (!isValidAnswer(raw)) continue
      const weight = Number.isFinite(q.weight) && q.weight > 0 ? q.weight : 1
      weightedSum += finalScore(q, raw) * weight
      weightTotal += weight
      counted += 1
    }

    const average = weightTotal > 0 ? weightedSum / weightTotal : 3
    const percent = round2(((average - 1) / 4) * 100)
    const level = resolveLevel(average, config.levels)
    return {
      dimensionId: dimension.dimensionId,
      dimensionName: dimension.dimensionName,
      average: round2(average),
      percent,
      level: level?.key ?? 'medium',
      levelLabel: level?.label ?? '中等',
      questionCount: counted,
    }
  })
}

/**
 * 多维度加权匹配（PRD 8.4 / 6.7.5）：
 * 方向匹配分 = Σ(维度百分制分 × 方向权重) ÷ Σ(方向权重)，得到 0-100 的相对匹配度。
 */
export function matchDirections(
  config: ThemeConfig,
  dimensions: readonly DimensionScore[],
): DirectionMatch[] {
  const scoreById = new Map(dimensions.map((d) => [d.dimensionId, d.percent]))
  return config.directions
    .map((direction) => {
      let weighted = 0
      let weightTotal = 0
      for (const [dimensionId, weight] of Object.entries(direction.dimensionWeights)) {
        const score = scoreById.get(dimensionId)
        if (score === undefined || !Number.isFinite(weight) || weight <= 0) continue
        weighted += score * weight
        weightTotal += weight
      }
      const score = weightTotal > 0 ? weighted / weightTotal : 0
      return {
        directionId: direction.directionId,
        directionName: direction.directionName,
        score: round2(score),
        percent: round2(score),
        description: direction.description,
        suitableEnvironment: direction.suitableEnvironment,
        requiredSkills: direction.requiredSkills,
        realExperience: direction.realExperience,
      }
    })
    .sort((a, b) => b.score - a.score || a.directionId.localeCompare(b.directionId))
}
