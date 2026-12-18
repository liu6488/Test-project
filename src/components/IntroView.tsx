import { motion } from 'motion/react'
import type { AssessmentRecord, ThemeConfig } from '../types'
import { SPRING } from '../utils/motion'

export function IntroView({
  config,
  resumable,
  warnings,
  debug,
  onStart,
  onResume,
}: {
  config: ThemeConfig
  resumable: AssessmentRecord | null
  warnings: string[]
  debug: boolean
  onStart: () => void
  onResume: () => void
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={SPRING.move}
    >
      <div className="card">
        <p className="eyebrow">THEME ASSESSMENT</p>
        <h1 className="display">{config.themeName}</h1>
        <p className="subtitle" style={{ fontSize: 15 }}>{config.description}</p>

        <div className="meta-grid" style={{ marginTop: 22 }}>
          <div className="meta-item">
            <span>预计题数</span>
            <strong>{config.questionCount} 题</strong>
          </div>
          <div className="meta-item">
            <span>预计用时</span>
            <strong>约 {config.estimatedMinutes} 分钟</strong>
          </div>
          <div className="meta-item">
            <span>作答方式</span>
            <strong>5 点量表 · 单选</strong>
          </div>
          <div className="meta-item">
            <span>测评维度</span>
            <strong>{config.dimensions.length} 个</strong>
          </div>
        </div>

        {resumable && (
          <div className="card" style={{ marginTop: 18, background: '#f0f7ff', boxShadow: 'none', padding: 16 }}>
            <div className="title" style={{ fontSize: 15 }}>发现未完成的测评</div>
            <p className="muted" style={{ margin: '4px 0 12px' }}>
              已作答 {Object.keys(resumable.answers).length} 题，可继续原题目作答。
            </p>
            <button className="btn btn-secondary" onClick={onResume} style={{ width: '100%' }}>
              继续上次测评
            </button>
          </div>
        )}

        <div className="btn-row">
          <button className="btn btn-primary" onClick={onStart}>
            {resumable ? '重新开始一次测评' : '开始测评'}
          </button>
        </div>

        {debug && warnings.length > 0 && (
          <div className="detail" style={{ marginTop: 16 }}>
            {warnings.join('\n')}
          </div>
        )}
      </div>

      <p className="muted" style={{ textAlign: 'center', marginTop: 18 }}>
        题目每次可能不同，但评分维度与规则保持一致。<br />结果仅供自我探索参考。
      </p>
    </motion.div>
  )
}
