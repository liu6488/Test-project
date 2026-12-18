/**
 * 静态 JSON 主题加载（PRD 4 / 10.1 / 12.1）。
 * 使用 import.meta.env.BASE_URL 拼接路径，保证 GitHub Pages 子路径下也能加载（PRD 10.3）。
 */
import type { QuestionBank, ThemeConfig, ThemeRegistry } from '../types'

const DATA_BASE = `${import.meta.env.BASE_URL}data/`

async function fetchJson<T>(path: string): Promise<T> {
  let response: Response
  try {
    response = await fetch(path, { cache: 'force-cache' })
  } catch (error) {
    throw new Error(`无法加载 ${path}：${error instanceof Error ? error.message : String(error)}`)
  }
  if (!response.ok) {
    throw new Error(`加载 ${path} 失败：HTTP ${response.status}`)
  }
  try {
    return (await response.json()) as T
  } catch (error) {
    throw new Error(`解析 ${path} 失败：${error instanceof Error ? error.message : String(error)}`)
  }
}

export function loadRegistry(): Promise<ThemeRegistry> {
  return fetchJson<ThemeRegistry>(`${DATA_BASE}themes/index.json`)
}

/** 校验主题配置完整性；返回错误文案数组，空数组表示通过（PRD 12.1 配置错误）。 */
export function validateThemeConfig(config: ThemeConfig): string[] {
  const errors: string[] = []
  if (!config.themeId) errors.push('主题缺少 themeId')
  if (!config.themeName) errors.push('主题缺少 themeName')
  if (!Array.isArray(config.dimensions) || config.dimensions.length === 0) {
    errors.push('主题缺少测评维度')
  }
  if (!config.scale || config.scale.type !== 'likert_5' || config.scale.options.length !== 5) {
    errors.push('量表配置必须是 5 点 likert_5')
  }
  if (!Number.isInteger(config.questionCount) || config.questionCount <= 0) {
    errors.push('questionCount 必须是正整数')
  }
  if (!Array.isArray(config.levels) || config.levels.length === 0) {
    errors.push('主题缺少倾向等级配置')
  }
  return errors
}

export interface LoadedTheme {
  config: ThemeConfig
  bank: QuestionBank
}

export async function loadTheme(themeId: string): Promise<LoadedTheme> {
  const registry = await loadRegistry()
  const item = registry.themes.find((entry) => entry.themeId === themeId)
  if (!item) {
    const error = new Error(`主题不存在：${themeId}`)
    error.name = 'ThemeNotFound'
    throw error
  }

  // 索引里的路径形如 "./career.json"。用字符串规范化而非 new URL（后者不接受相对 base）。
  // 拼出的 "./data/themes/career.json" 会相对当前页面解析，在 GitHub Pages 子路径下同样正确。
  const normalize = (path: string) => path.replace(/^\.\//, '').replace(/^\/+/, '')
  const configUrl = `${DATA_BASE}themes/${normalize(item.configPath)}`
  const bankUrl = `${DATA_BASE}themes/${normalize(item.questionBankPath)}`
  const [config, bank] = await Promise.all([
    fetchJson<ThemeConfig>(configUrl),
    fetchJson<QuestionBank>(bankUrl),
  ])

  const configErrors = validateThemeConfig(config)
  if (configErrors.length > 0) {
    const error = new Error(`主题配置错误：${configErrors.join('；')}`)
    error.name = 'ThemeConfigInvalid'
    throw error
  }
  if (!Array.isArray(bank.questions) || bank.questions.length === 0) {
    const error = new Error('题库为空，无法开始测评')
    error.name = 'QuestionBankEmpty'
    throw error
  }
  return { config, bank }
}
