/**
 * 规则报告构建（PRD 8.5 / 9.4）：不接 AI 时也能生成完整报告。
 * 所有文案基于真实分数与配置中的预设解释，不编造用户经历、不用绝对化表述。
 */
import type { Answers, QuestionSnapshot, ReportData, ThemeConfig } from '../types'
import { computeDimensionScores, matchDirections, SCORING_VERSION } from './scoring'

/** PRD 8.5.9 固定免责声明文案。 */
export const DISCLAIMER =
  '本测评结果仅用于自我探索、兴趣了解和决策参考，不构成心理诊断、职业录用依据、医疗建议或人生决策结论。测评结果不能替代专业职业咨询、心理咨询、真实实践体验以及个人对现实条件的综合判断。'

/** PRD 8.5.6 "不建议直接下结论的部分"。 */
export const CAUTIONS = [
  '兴趣不等于能力：喜欢某个方向不代表已经具备胜任它所需的技能。',
  '性格不等于职业胜任力：测评反映的是倾向，不是能力水平或绩效预测。',
  '测评结果不能预测人生成败，也不构成任何录用或选拔依据。',
  '重要选择还受收入、成本、家庭、行业机会与现实条件影响，需要一并纳入判断。',
  '结果会随经历和价值观变化，建议隔一段时间重新测评并对比。',
  '重大决策请结合真实体验与专业咨询，不要把本报告当作唯一依据。',
]

interface BuildReportInput {
  config: ThemeConfig
  snapshot: QuestionSnapshot
  answers: Answers
  seed: number | null
  startedAt: string
}

export function buildReport(input: BuildReportInput): ReportData {
  const { config, snapshot, answers, seed, startedAt } = input
  const completedAt = new Date().toISOString()
  const dimensions = computeDimensionScores(config, snapshot, answers)
  const directions = matchDirections(config, dimensions)

  const byPercent = dimensions.slice().sort((a, b) => b.percent - a.percent)
  const top = byPercent[0]
  const bottom = byPercent[byPercent.length - 1]
  const topDirection = directions[0]

  // 摘要只用实际分数和匹配结果生成，3-5 句，留出需要注意的部分（PRD 8.5.2）。
  const summaryParts: string[] = []
  if (top && bottom && topDirection) {
    summaryParts.push(
      `在本次测评中，你的「${top.dimensionName}」维度相对突出（${top.percent} 分，倾向${top.levelLabel}），「${bottom.dimensionName}」维度相对靠后（${bottom.percent} 分，倾向${bottom.levelLabel}）。`,
    )
    summaryParts.push(
      `综合多个维度的加权结果，你与「${topDirection.directionName}」的相对匹配度为 ${topDirection.percent} 分，可以作为进一步探索的起点。`,
    )
    summaryParts.push(
      '这些分数是依据题目规则得到的相对得分，不代表标准化心理测量结果；倾向靠近某一端，只说明当前作答呈现出的偏好。',
    )
    summaryParts.push('建议把报告中的方向当作待验证的假设，通过真实体验和进一步了解来检验。')
  } else {
    summaryParts.push('本次测评未能生成完整的维度结果，请重新测评后再参考报告内容。')
  }

  const traitAnalysis = config.dimensions.map((dimension) => {
    const score = dimensions.find((d) => d.dimensionId === dimension.dimensionId)
    const level = score?.level ?? 'medium'
    const textByLevel = {
      high: dimension.copy.high,
      mediumHigh: dimension.copy.high,
      medium: dimension.copy.medium,
      mediumLow: dimension.copy.low,
      low: dimension.copy.low,
    }
    return {
      dimensionId: dimension.dimensionId,
      dimensionName: dimension.dimensionName,
      level,
      text: textByLevel[level],
      advantage: dimension.copy.advantage,
      risk: dimension.copy.risk,
    }
  })

  const startedMs = Date.parse(startedAt)
  const durationMs = Number.isFinite(startedMs) ? Math.max(0, Date.parse(completedAt) - startedMs) : 0

  return {
    reportId: `r_${snapshot.assessmentId}`,
    themeId: config.themeId,
    themeName: config.themeName,
    completedAt,
    durationMs,
    versions: {
      theme: config.version,
      bank: snapshot.bankVersion,
      scoring: SCORING_VERSION,
    },
    seed,
    summary: summaryParts.join(''),
    dimensions,
    directions,
    traitAnalysis,
    cautions: CAUTIONS,
    actions: config.actions,
    disclaimer: DISCLAIMER,
  }
}
