/**
 * PRD 6 分层抽题：按维度分配题数、维度内随机抽取、整体随机排序。
 * 关键约束：相同 theme+seed 结果完全一致；每个维度尽量被覆盖；题库不足时降级而非无题。
 */
import type { Dimension, Question, QuestionBank, ThemeConfig } from '../types'
import { createRng, shuffle } from './seededRandom'

export interface DrawResult {
  questions: Question[]
  warnings: string[]
}

/**
 * 最大余数法（PRD 6.3）：把 total 按 weights 分配，保证各份之和恰好等于 total。
 * 例：total=10, weights=[1,1,1] -> [4,3,3]（余数相同时靠前的维度优先）。
 */
export function allocateByLargestRemainder(total: number, weights: readonly number[]): number[] {
  const safeTotal = Math.max(0, Math.floor(total))
  if (weights.length === 0) return []
  const safeWeights = weights.map((w) => (Number.isFinite(w) && w > 0 ? w : 0))
  const sum = safeWeights.reduce((a, b) => a + b, 0)
  if (sum <= 0) {
    // 权重全无效时退回均分，仍然保证总数正确。
    const base = Math.floor(safeTotal / weights.length)
    const result = weights.map(() => base)
    let rest = safeTotal - base * weights.length
    for (let i = 0; rest > 0; i = (i + 1) % weights.length, rest -= 1) result[i] += 1
    return result
  }

  const raw = safeWeights.map((w) => (safeTotal * w) / sum)
  const result = raw.map((v) => Math.floor(v))
  let remaining = safeTotal - result.reduce((a, b) => a + b, 0)
  const byFraction = raw
    .map((v, index) => ({ index, fraction: v - Math.floor(v) }))
    .sort((a, b) => b.fraction - a.fraction || a.index - b.index)
  for (let i = 0; remaining > 0; i = (i + 1) % byFraction.length, remaining -= 1) {
    result[byFraction[i].index] += 1
  }
  return result
}

interface DimDrawState {
  dimension: Dimension
  pool: Question[]
  picked: Question[]
  cursor: number
}

/**
 * 执行分层抽题。
 * 顺序固定：维度内洗牌 -> 按配额取题 -> 缺口从富余维度调剂 -> 全部题目整体洗牌。
 * 所有随机都来自同一个 seed 派生的 rng，保证可复现。
 */
export function drawQuestions(
  config: ThemeConfig,
  bank: QuestionBank,
  options: { seed: number },
): DrawResult {
  const warnings: string[] = []
  const rng = createRng(options.seed)
  const validDimensionIds = new Set(config.dimensions.map((d) => d.dimensionId))

  // 过滤脏数据：主题/维度不匹配或量表类型错误的题目不进入抽题池。
  const clean = bank.questions.filter((q) => {
    const ok = q.themeId === config.themeId && validDimensionIds.has(q.dimensionId) && q.scaleType === 'likert_5'
    if (!ok) warnings.push(`题目 ${q.questionId} 数据不匹配，已跳过`)
    return ok
  })

  const states: DimDrawState[] = config.dimensions.map((dimension) => ({
    dimension,
    pool: shuffle(
      clean.filter((q) => q.dimensionId === dimension.dimensionId),
      rng,
    ),
    picked: [],
    cursor: 0,
  }))

  const targets = allocateByLargestRemainder(
    config.questionCount,
    config.dimensions.map((d) => d.weight),
  )

  // 第一轮：按目标题数抽取。
  states.forEach((state, index) => {
    const need = targets[index]
    const take = Math.min(need, state.pool.length)
    for (let i = 0; i < take; i += 1) {
      state.picked.push(state.pool[state.cursor])
      state.cursor += 1
    }
    if (state.pool.length < need) {
      warnings.push(
        `维度「${state.dimension.dimensionName}」题库不足：需要 ${need} 题，实际 ${state.pool.length} 题，已从其他维度调剂`,
      )
    }
  })

  // 第二轮：把缺口从仍有余量的维度补上，每次从余量最多的维度取，维持维度均衡（PRD 6.3）。
  let deficit = targets.reduce((sum, n, i) => sum + Math.max(0, n - states[i].picked.length), 0)
  const totalAvailable = clean.length
  const alreadyPicked = states.reduce((sum, s) => sum + s.picked.length, 0)
  deficit = Math.min(deficit, Math.max(0, totalAvailable - alreadyPicked))

  while (deficit > 0) {
    const donor = states
      .filter((s) => s.cursor < s.pool.length)
      .sort((a, b) => b.pool.length - b.cursor - (a.pool.length - a.cursor))[0]
    if (!donor) break
    donor.picked.push(donor.pool[donor.cursor])
    donor.cursor += 1
    deficit -= 1
  }

  const collected = states.flatMap((s) => s.picked)
  if (collected.length < config.questionCount) {
    warnings.push(
      `题库总量不足：期望 ${config.questionCount} 题，实际生成 ${collected.length} 题；系统已降级运行，不影响已完成题目的评分`,
    )
  }

  return { questions: shuffle(collected, rng), warnings }
}
