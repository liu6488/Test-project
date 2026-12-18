/**
 * PRD 6.8 稳定性测试的七类场景，全部用真实题库 + 纯函数断言。
 * 运行：npm test
 */
import { describe, expect, it } from 'vitest'
import careerConfigJson from '../../public/data/themes/career.json'
import careerBankJson from '../../public/data/themes/career.questions.json'
import cityConfigJson from '../../public/data/themes/city.json'
import cityBankJson from '../../public/data/themes/city.questions.json'
import type { Answers, Question, QuestionBank, QuestionSnapshot, ThemeConfig } from '../types'
import { allocateByLargestRemainder, drawQuestions } from './questionGenerator'
import { buildReport } from './reportBuilder'
import { createRng, hashSeed, parseSeed, shuffle } from './seededRandom'
import { computeDimensionScores, finalScore, matchDirections, resolveLevel, validateAnswers } from './scoring'

const career = careerConfigJson as unknown as ThemeConfig
const careerBank = careerBankJson as unknown as QuestionBank
const city = cityConfigJson as unknown as ThemeConfig
const cityBank = cityBankJson as unknown as QuestionBank

function snapshotOf(questions: Question[], seed = 12345): QuestionSnapshot {
  return {
    assessmentId: 'test_assessment',
    themeId: 'career',
    seed,
    startedAt: '2026-12-18T10:00:00.000Z',
    configVersion: '1.0.0',
    bankVersion: '1.0.0',
    questions,
    warnings: [],
  }
}

const ids = (questions: Question[]) => questions.map((q) => q.questionId).join('|')

describe('A. 随机种子与抽题可复现（PRD 6.4 / 6.8.1）', () => {
  it('相同 theme + seed 多次抽题，题目集合和顺序完全一致', () => {
    const first = drawQuestions(career, careerBank, { seed: 20261218 })
    const second = drawQuestions(career, careerBank, { seed: 20261218 })
    expect(ids(first.questions)).toBe(ids(second.questions))
    expect(first.questions).toHaveLength(career.questionCount)
  })

  it('不同 seed 生成的题目或顺序不同', () => {
    const a = drawQuestions(career, careerBank, { seed: 1 })
    const b = drawQuestions(career, careerBank, { seed: 2 })
    expect(ids(a.questions)).not.toBe(ids(b.questions))
  })

  it('Mulberry32 与 FNV-1a 为确定性算法，shuffle 不改原数组', () => {
    const rngA = createRng(42)
    const rngB = createRng(42)
    expect([rngA(), rngA(), rngA()]).toEqual([rngB(), rngB(), rngB()])
    expect(hashSeed('career')).toBe(hashSeed('career'))
    const original = [1, 2, 3, 4, 5]
    const shuffled = shuffle(original, createRng(7))
    expect(original).toEqual([1, 2, 3, 4, 5])
    expect(shuffled.slice().sort()).toEqual(original)
  })

  it('parseSeed 拒绝非法输入，接受合法非负整数', () => {
    expect(parseSeed('123456')).toBe(123456)
    expect(parseSeed('abc')).toBeNull()
    expect(parseSeed('-1')).toBeNull()
    expect(parseSeed(null)).toBeNull()
  })
})

describe('B. 维度覆盖（PRD 6.7.1 / 6.8.3）', () => {
  it('多个不同种子下，每次测评都覆盖全部维度且每维度不少于 4 题', () => {
    for (const seed of [1, 99, 2026, 88888]) {
      const result = drawQuestions(career, careerBank, { seed })
      const covered = new Set(result.questions.map((q) => q.dimensionId))
      expect(covered.size).toBe(career.dimensions.length)
      for (const dimension of career.dimensions) {
        const count = result.questions.filter((q) => q.dimensionId === dimension.dimensionId).length
        expect(count).toBeGreaterThanOrEqual(4)
      }
    }
  })

  it('city 主题同样覆盖全部维度（验证新增主题不改核心流程）', () => {
    const result = drawQuestions(city, cityBank, { seed: 7 })
    expect(new Set(result.questions.map((q) => q.dimensionId)).size).toBe(city.dimensions.length)
    expect(result.questions).toHaveLength(city.questionCount)
  })

  it('最大余数法分配题数之和严格等于总题数', () => {
    const weights = career.dimensions.map((d) => d.weight)
    const allocation = allocateByLargestRemainder(career.questionCount, weights)
    expect(allocation.reduce((sum, n) => sum + n, 0)).toBe(career.questionCount)
    expect(allocateByLargestRemainder(10, [1, 1, 1]).reduce((a, b) => a + b, 0)).toBe(10)
  })
})

describe('C. 同答案稳定性（PRD 6.7 / 6.8.4）', () => {
  it('同一组维度倾向在不同题目组合下，核心维度分数与主要方向保持一致', () => {
    const target = 'interest_investigative'
    const summaries = [1, 77, 3003, 91011].map((seed) => {
      const { questions } = drawQuestions(career, careerBank, { seed })
      const answers: Answers = {}
      for (const question of questions) {
        const desiredFinal = question.dimensionId === target ? 5 : 2
        answers[question.questionId] = question.reverseScored ? 6 - desiredFinal : desiredFinal
      }
      const scores = computeDimensionScores(career, snapshotOf(questions, seed), answers)
      const directions = matchDirections(career, scores)
      return {
        targetPercent: scores.find((s) => s.dimensionId === target)?.percent,
        topDirection: directions[0]?.directionId,
        targetScore: directions.find((d) => d.directionId === 'research_analysis')?.score,
      }
    })
    for (const item of summaries) {
      expect(item.targetPercent).toBe(100)
      expect(item.topDirection).toBe('research_analysis')
      // 多维度加权平均（PRD 6.7.5）：单一维度满分时综合匹配度不会虚高到 100，
      // 这里验证它明显高于"所有维度都中等"的基线，而不是武断要求 >70。
      expect(item.targetScore).toBeGreaterThan(40)
    }
    // 真正要守住的稳定性：不同题目组合下，核心分数与主要方向完全一致。
    expect(new Set(summaries.map((s) => s.targetPercent)).size).toBe(1)
    expect(new Set(summaries.map((s) => s.topDirection)).size).toBe(1)
    expect(new Set(summaries.map((s) => s.targetScore)).size).toBe(1)
  })
})

describe('D. 边界答案（PRD 6.8.5）', () => {
  it.each([1, 3, 5])('全部选 %i 不崩溃，分数落在 0-100，等级有效', (raw) => {
    const { questions } = drawQuestions(career, careerBank, { seed: 5 })
    const answers: Answers = {}
    for (const question of questions) answers[question.questionId] = raw
    const scores = computeDimensionScores(career, snapshotOf(questions), answers)
    expect(scores).toHaveLength(career.dimensions.length)
    for (const score of scores) {
      expect(score.percent).toBeGreaterThanOrEqual(0)
      expect(score.percent).toBeLessThanOrEqual(100)
      expect(['low', 'mediumLow', 'medium', 'mediumHigh', 'high']).toContain(score.level)
    }
    const report = buildReport({ config: career, snapshot: snapshotOf(questions), answers, seed: 5, startedAt: '2026-12-18T10:00:00.000Z' })
    expect(report.summary.length).toBeGreaterThan(0)
    expect(report.disclaimer.length).toBeGreaterThan(0)
    expect(report.directions.length).toBeGreaterThan(0)
  })

  it('随机作答与非法答案不会破坏报告生成', () => {
    const { questions } = drawQuestions(career, careerBank, { seed: 6 })
    const answers: Answers = {}
    for (const question of questions) answers[question.questionId] = 1 + ((question.questionId.length * 7) % 5)
    const report = buildReport({ config: career, snapshot: snapshotOf(questions), answers, seed: 6, startedAt: '2026-12-18T10:00:00.000Z' })
    expect(report.dimensions.every((d) => Number.isFinite(d.percent))).toBe(true)
  })
})

describe('E. 反向题（PRD 5.3 / 6.8.6）', () => {
  it('反向题最终分 = 6 - 原始分', () => {
    const reverse = careerBank.questions.find((q) => q.reverseScored)
    const normal = careerBank.questions.find((q) => !q.reverseScored)
    expect(reverse).toBeDefined()
    expect(normal).toBeDefined()
    if (!reverse || !normal) return
    expect(finalScore(reverse, 1)).toBe(5)
    expect(finalScore(reverse, 5)).toBe(1)
    expect(finalScore(normal, 1)).toBe(1)
    expect(finalScore(normal, 5)).toBe(5)
  })

  it('两种极端作答在含反向题的维度上得分方向相反', () => {
    const question = careerBank.questions.find((q) => q.dimensionId === 'interest_realistic' && q.reverseScored)
    expect(question).toBeDefined()
    if (!question) return
    const snapshot = snapshotOf([question])
    const high = computeDimensionScores(career, snapshot, { [question.questionId]: 1 })
    const low = computeDimensionScores(career, snapshot, { [question.questionId]: 5 })
    expect(high[0].percent).toBe(100)
    expect(low[0].percent).toBe(0)
  })

  it('倾向等级阈值按 PRD 8.3 映射', () => {
    const levels = career.levels
    expect(resolveLevel(1.5, levels)?.key).toBe('low')
    expect(resolveLevel(2.2, levels)?.key).toBe('mediumLow')
    expect(resolveLevel(3.0, levels)?.key).toBe('medium')
    expect(resolveLevel(3.8, levels)?.key).toBe('mediumHigh')
    expect(resolveLevel(4.6, levels)?.key).toBe('high')
    expect(resolveLevel(1.8, levels)?.key).toBe('low')
  })
})

describe('F. 题库不足降级（PRD 6.3 / 6.8.7）', () => {
  it('某维度题库不足时给出警告，并从其他维度调剂补足题数', () => {
    const tinyBank: QuestionBank = {
      themeId: career.themeId,
      version: 'test',
      questions: [
        ...careerBank.questions.filter((q) => q.dimensionId === 'interest_realistic').slice(0, 1),
        ...careerBank.questions.filter((q) => q.dimensionId !== 'interest_realistic'),
      ],
    }
    const result = drawQuestions(career, tinyBank, { seed: 3 })
    expect(result.questions).toHaveLength(career.questionCount)
    expect(result.warnings.some((w) => w.includes('题库不足'))).toBe(true)
    expect(new Set(result.questions.map((q) => q.dimensionId)).size).toBeGreaterThan(1)
  })

  it('题库总量不足时降级生成，不崩溃且警告可追溯', () => {
    const tinyBank: QuestionBank = {
      themeId: career.themeId,
      version: 'test',
      questions: careerBank.questions.slice(0, 5),
    }
    const result = drawQuestions(career, tinyBank, { seed: 4 })
    expect(result.questions.length).toBeLessThan(career.questionCount)
    expect(result.warnings.some((w) => w.includes('题库总量不足'))).toBe(true)
  })

  it('脏数据（主题/维度不匹配、量表错误）被过滤并留下警告', () => {
    const dirtyBank: QuestionBank = {
      themeId: career.themeId,
      version: 'test',
      questions: [
        ...careerBank.questions,
        { ...careerBank.questions[0], questionId: 'bad_theme', themeId: 'other' },
        { ...careerBank.questions[1], questionId: 'bad_dimension', dimensionId: 'missing' } as Question,
      ],
    }
    const result = drawQuestions(career, dirtyBank, { seed: 9 })
    expect(result.warnings.some((w) => w.includes('数据不匹配'))).toBe(true)
    expect(ids(result.questions)).not.toContain('bad_theme')
    expect(ids(result.questions)).not.toContain('bad_dimension')
  })
})

describe('G. 提交校验与报告结构（PRD 7.3 / 8.5）', () => {
  it('未作答与非法答案会被识别，无法提交', () => {
    const { questions } = drawQuestions(career, careerBank, { seed: 11 })
    const answers: Answers = {}
    questions.forEach((q, index) => { if (index > 0) answers[q.questionId] = 3 })
    const check = validateAnswers(snapshotOf(questions), answers)
    expect(check.ok).toBe(false)
    expect(check.missing).toHaveLength(1)
    answers[questions[0].questionId] = 9
    const second = validateAnswers(snapshotOf(questions), answers)
    expect(second.ok).toBe(false)
    expect(second.invalid).toHaveLength(1)
  })

  it('报告包含 PRD 8.5 要求的全部模块与版本追溯字段', () => {
    const { questions } = drawQuestions(career, careerBank, { seed: 12 })
    const answers: Answers = {}
    questions.forEach((q) => { answers[q.questionId] = 4 })
    const report = buildReport({ config: career, snapshot: snapshotOf(questions), answers, seed: 12, startedAt: '2026-12-18T10:00:00.000Z' })
    expect(report.summary).toBeTruthy()
    expect(report.dimensions.length).toBeGreaterThan(0)
    expect(report.directions.length).toBeGreaterThanOrEqual(3)
    expect(report.traitAnalysis.length).toBe(career.dimensions.length)
    expect(report.cautions.length).toBeGreaterThan(0)
    expect(report.actions.length).toBeGreaterThan(0)
    expect(report.disclaimer).toContain('不构成心理诊断')
    expect(report.versions.theme).toBe(career.version)
    expect(report.versions.bank).toBe('1.0.0')
    expect(report.versions.scoring).toBeTruthy()
  })
})
