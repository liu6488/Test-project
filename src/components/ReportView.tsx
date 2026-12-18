import { motion, useReducedMotion } from 'motion/react'
import type { ReportData } from '../types'
import { SPRING } from '../utils/motion'
import { RadarChart } from './ui'

function formatDuration(ms: number): string {
  if (ms <= 0) return '不足 1 分钟'
  const minutes = Math.round(ms / 60000)
  return minutes <= 0 ? '不足 1 分钟' : `约 ${minutes} 分钟`
}

function formatTime(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString('zh-CN', { hour12: false })
}

export function ReportView({
  report,
  onRestart,
  onShowHistory,
  onPrint,
}: {
  report: ReportData
  onRestart: () => void
  onShowHistory: () => void
  onPrint: () => void
}) {
  const reduceMotion = useReducedMotion() === true
  const transition = reduceMotion ? { duration: 0.12 } : SPRING.move
  const topDirection = report.directions[0]

  return (
    <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={SPRING.move}>
      <div className="report-hero">
        <p className="eyebrow">YOUR RESULT</p>
        <h1 className="display" style={{ marginBottom: 4 }}>{report.themeName}</h1>
        <p className="muted">完成于 {formatTime(report.completedAt)} · 用时 {formatDuration(report.durationMs)}</p>
      </div>

      <div className="card section">
        <h2 className="section-title">结果摘要</h2>
        <p style={{ margin: 0, fontSize: 15 }}>{report.summary}</p>
        <div className="meta-grid">
          <div className="meta-item"><span>主题版本</span><strong>{report.versions.theme}</strong></div>
          <div className="meta-item"><span>题库版本</span><strong>{report.versions.bank}</strong></div>
          <div className="meta-item"><span>评分规则</span><strong>v{report.versions.scoring}</strong></div>
          <div className="meta-item"><span>随机种子</span><strong>{report.seed ?? '随机'}</strong></div>
        </div>
      </div>

      <div className="card section">
        <h2 className="section-title">维度得分</h2>
        <div className="radar-wrap">
          <RadarChart dimensions={report.dimensions} />
        </div>
        <div style={{ marginTop: 16 }}>
          {report.dimensions.map((dimension) => (
            <div className="dim-row" key={dimension.dimensionId}>
              <div className="dim-head">
                <span className="dim-name">
                  {dimension.dimensionName}
                  <span className="dim-level">{dimension.levelLabel}</span>
                </span>
                <span className="dim-score">{dimension.percent.toFixed(0)}</span>
              </div>
              <div className="dim-bar">
                <motion.div
                  className="dim-bar-fill"
                  style={{ width: '100%' }}
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: Math.max(0.01, dimension.percent / 100) }}
                  transition={transition}
                />
              </div>
            </div>
          ))}
        </div>
        <p className="muted" style={{ marginTop: 4 }}>
          分数为（平均分 − 1）÷ 4 × 100 的相对得分，不代表标准化心理测量结果。
        </p>
      </div>

      <div className="card section">
        <h2 className="section-title">核心特质解析</h2>
        {report.traitAnalysis.map((trait) => (
          <div className="trait" key={trait.dimensionId}>
            <div className="trait-name">{trait.dimensionName} · {trait.level === 'high' || trait.level === 'mediumHigh' ? '偏高' : trait.level === 'low' || trait.level === 'mediumLow' ? '偏低' : '中等'}</div>
            <p>{trait.text}</p>
            <p><strong>可能的优势：</strong>{trait.advantage}</p>
            <p><strong>需要留意：</strong>{trait.risk}</p>
          </div>
        ))}
      </div>

      <div className="card section">
        <h2 className="section-title">适配方向（按相对匹配度排序）</h2>
        {report.directions.slice(0, 5).map((direction, index) => (
          <div className="direction-card" key={direction.directionId}>
            <div className="direction-card-head">
              <strong style={{ fontSize: 15 }}>
                {index + 1}. {direction.directionName}
                {topDirection && direction.directionId === topDirection.directionId && (
                  <span className="muted" style={{ fontWeight: 400, marginLeft: 6 }}>最高匹配</span>
                )}
              </strong>
              <span className="match-badge">{direction.percent.toFixed(0)}</span>
            </div>
            <p>{direction.description}</p>
            <div className="direction-meta">
              <div><b>适合的环境：</b>{direction.suitableEnvironment}</div>
              <div><b>可能需要补充：</b>{direction.requiredSkills}</div>
              <div><b>建议的真实体验：</b>{direction.realExperience}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="card section">
        <h2 className="section-title">这些结论需要谨慎</h2>
        <ul className="cautions">
          {report.cautions.map((caution) => <li key={caution}>{caution}</li>)}
        </ul>
      </div>

      <div className="card section">
        <h2 className="section-title">下一步行动建议</h2>
        <ol className="actions">
          {report.actions.map((action, index) => (
            <li key={action} data-index={index + 1}>{action}</li>
          ))}
        </ol>
      </div>

      <div className="card section">
        <p className="muted" style={{ margin: 0, lineHeight: 1.7 }}>{report.disclaimer}</p>
      </div>

      <div className="btn-row">
        <button className="btn btn-secondary" onClick={onPrint}>打印 / 导出</button>
        <button className="btn btn-secondary" onClick={onShowHistory}>历史记录</button>
      </div>
      <button className="btn btn-primary" style={{ marginTop: 12 }} onClick={onRestart}>重新测评</button>
    </motion.div>
  )
}
