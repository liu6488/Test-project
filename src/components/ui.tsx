import { useEffect, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import type { DimensionScore } from '../types'
import { SPRING } from '../utils/motion'

/** 底部抽屉：Apple sheet 参数 0.3s / ζ=0.8；向下拖拽超过阈值可关闭（速度移交由 Motion 处理）。 */
export function Sheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}) {
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            className="sheet-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
          />
          <motion.div
            className="sheet"
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={SPRING.sheet}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={0.25}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 650) onClose()
            }}
          >
            <div className="sheet-grabber" />
            <h2 className="sheet-title">{title}</h2>
            {children}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}

/** 进度条：弹簧增长，可随时被新目标打断。 */
export function ProgressBar({ progress }: { progress: number }) {
  const clamped = Math.max(0, Math.min(1, progress))
  return (
    <div className="progress-track" role="progressbar" aria-valuenow={Math.round(clamped * 100)} aria-valuemin={0} aria-valuemax={100}>
      <motion.div
        className="progress-fill"
        style={{ width: '100%' }}
        initial={{ scaleX: 0 }}
        animate={{ scaleX: clamped }}
        transition={SPRING.move}
      />
    </div>
  )
}

/** 5 点量表单选项：按下立即缩放反馈，选中态同时用颜色、边框与数字标记（不只依赖颜色）。 */
export function OptionButton({
  value,
  label,
  selected,
  onSelect,
}: {
  value: number
  label: string
  selected: boolean
  onSelect: (value: number) => void
}) {
  return (
    <motion.button
      type="button"
      className={`option${selected ? ' selected' : ''}`}
      role="radio"
      aria-checked={selected}
      aria-label={`${value} 分：${label}`}
      whileTap={{ scale: 0.975 }}
      transition={SPRING.move}
      onClick={() => onSelect(value)}
    >
      <span className="option-num">{value}</span>
      <span className="option-label">{label}</span>
    </motion.button>
  )
}

/** 纯 SVG 雷达图：零第三方图表依赖，分数来自真实维度得分。 */
export function RadarChart({ dimensions, size = 300 }: { dimensions: DimensionScore[]; size?: number }) {
  const count = dimensions.length
  if (count < 3) return null
  const cx = size / 2
  const cy = size / 2
  const radius = size * 0.32
  const angleAt = (index: number) => -Math.PI / 2 + (Math.PI * 2 * index) / count
  const pointAt = (index: number, ratio: number) =>
    `${cx + Math.cos(angleAt(index)) * radius * ratio},${cy + Math.sin(angleAt(index)) * radius * ratio}`
  const rings = [0.25, 0.5, 0.75, 1]

  return (
    <svg viewBox={`0 0 ${size} ${size}`} className="radar-svg" role="img" aria-label="各维度相对得分雷达图">
      {rings.map((ratio) => (
        <polygon
          key={ratio}
          points={dimensions.map((_, index) => pointAt(index, ratio)).join(' ')}
          fill="none"
          stroke="rgba(60,60,67,0.14)"
          strokeWidth={1}
        />
      ))}
      {dimensions.map((dimension, index) => {
        const endX = cx + Math.cos(angleAt(index)) * radius
        const endY = cy + Math.sin(angleAt(index)) * radius
        const labelX = cx + Math.cos(angleAt(index)) * (radius + 26)
        const labelY = cy + Math.sin(angleAt(index)) * (radius + 26)
        const anchor = Math.abs(Math.cos(angleAt(index))) < 0.2 ? 'middle' : Math.cos(angleAt(index)) > 0 ? 'start' : 'end'
        return (
          <g key={dimension.dimensionId}>
            <line x1={cx} y1={cy} x2={endX} y2={endY} stroke="rgba(60,60,67,0.14)" strokeWidth={1} />
            <text
              x={labelX}
              y={labelY}
              textAnchor={anchor}
              dominantBaseline="middle"
              fontSize={11}
              fill="#6e6e73"
              fontFamily="var(--font)"
            >
              {dimension.dimensionName}
            </text>
          </g>
        )
      })}
      <motion.polygon
        points={dimensions.map((d, index) => pointAt(index, Math.max(0.02, d.percent / 100))).join(' ')}
        fill="rgba(0,113,227,0.18)"
        stroke="#0071e3"
        strokeWidth={2}
        initial={{ opacity: 0, scale: 0.82 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={SPRING.move}
        style={{ transformOrigin: `${cx}px ${cy}px` }}
      />
      {dimensions.map((d, index) => {
        const [px, py] = pointAt(index, Math.max(0.02, d.percent / 100)).split(',')
        return <circle key={d.dimensionId} cx={Number(px)} cy={Number(py)} r={3.5} fill="#0071e3" />
      })}
    </svg>
  )
}
