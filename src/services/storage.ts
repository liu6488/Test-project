/**
 * localStorage 存储层（PRD 11 / 12.2）。
 * 所有读写都做可用性检测与 try/catch：localStorage 不可用时返回明确状态，不崩溃。
 */
import type { AssessmentRecord } from '../types'

const PREFIX = 'theme-assessment:'
const RECORD_KEY = (id: string) => `${PREFIX}record:${id}`

export function isStorageAvailable(): boolean {
  try {
    const probe = `${PREFIX}__probe__`
    window.localStorage.setItem(probe, '1')
    window.localStorage.removeItem(probe)
    return true
  } catch {
    return false
  }
}

/** 保存或更新测评记录。返回是否成功。 */
export function saveRecord(record: AssessmentRecord): boolean {
  try {
    window.localStorage.setItem(RECORD_KEY(record.assessmentId), JSON.stringify(record))
    return true
  } catch {
    return false
  }
}

export function loadRecord(assessmentId: string): AssessmentRecord | null {
  try {
    const raw = window.localStorage.getItem(RECORD_KEY(assessmentId))
    if (!raw) return null
    const parsed = JSON.parse(raw) as AssessmentRecord
    if (!parsed || !parsed.assessmentId) return null
    return parsed
  } catch {
    return null
  }
}

/** 查找该主题最近一条未完成的测评，用于刷新恢复（PRD 6.6）。 */
export function findInProgress(themeId: string): AssessmentRecord | null {
  const all = listRecords()
  return (
    all
      .filter((r) => r.themeId === themeId && r.status === 'in_progress' && r.snapshot)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] ?? null
  )
}

export function listRecords(): AssessmentRecord[] {
  const result: AssessmentRecord[] = []
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i)
      if (!key || !key.startsWith(`${PREFIX}record:`)) continue
      const raw = window.localStorage.getItem(key)
      if (!raw) continue
      try {
        const parsed = JSON.parse(raw) as AssessmentRecord
        if (parsed && parsed.assessmentId) result.push(parsed)
      } catch {
        // 单条损坏不影响其他记录（PRD 12.2）
      }
    }
  } catch {
    return []
  }
  return result.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
}

export function listHistory(themeId?: string): AssessmentRecord[] {
  const records = listRecords().filter((r) => r.status === 'completed')
  return themeId ? records.filter((r) => r.themeId === themeId) : records
}

export function deleteRecord(assessmentId: string): void {
  try {
    window.localStorage.removeItem(RECORD_KEY(assessmentId))
  } catch {
    // 存储不可用时静默：界面仍可继续当前会话
  }
}

export function createAssessmentId(seed: number | null): string {
  const time = Date.now().toString(36)
  const random = Math.random().toString(36).slice(2, 8)
  return `a_${time}_${seed ?? 'r'}_${random}`
}
