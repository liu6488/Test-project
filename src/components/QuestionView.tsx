import { AnimatePresence, motion, useReducedMotion } from 'motion/react'
import type { Answers, Question, ScaleOption, ThemeConfig } from '../types'
import { SPRING } from '../utils/motion'
import { OptionButton, ProgressBar } from './ui'

export function QuestionView({
  config,
  question,
  index,
  total,
  answers,
  storageOk,
  onAnswer,
  onPrev,
  onNext,
  onSubmit,
  onExit,
}: {
  config: ThemeConfig
  question: Question
  index: number
  total: number
  answers: Answers
  storageOk: boolean
  onAnswer: (value: number) => void
  onPrev: () => void
  onNext: () => void
  onSubmit: () => void
  onExit: () => void
}) {
  const reduceMotion = useReducedMotion() === true
  const selected = answers[question.questionId]
  const isLast = index === total - 1
  const options: ScaleOption[] = config.scale.options
  const transition = reduceMotion ? { duration: 0.12 } : SPRING.move

  return (
    <div>
      <div className="quiz-header">
        <div>
          <p className="eyebrow" style={{ margin: 0 }}>{config.themeName}</p>
          <span className="quiz-count">第 {index + 1} / {total} 题</span>
        </div>
        <button className="btn btn-ghost" onClick={onExit} aria-label="退出测评">退出</button>
      </div>

      <ProgressBar progress={(index + 1) / total} />

      <AnimatePresence mode="wait">
        <motion.div
          key={question.questionId}
          drag="x"
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.22}
          onDragEnd={(_, info) => {
            if (info.offset.x < -72 || info.velocity.x < -480) onNext()
            else if (info.offset.x > 72 || info.velocity.x > 480) onPrev()
          }}
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, x: 32 }}
          animate={{ opacity: 1, x: 0 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, x: -32 }}
          transition={transition}
        >
          <h1 className="question-text">{question.questionText}</h1>
        </motion.div>
      </AnimatePresence>

      <div className="options" role="radiogroup" aria-label="请选择符合程度">
        {options.map((option) => (
          <OptionButton
            key={option.value}
            value={option.value}
            label={option.label}
            selected={selected === option.value}
            onSelect={onAnswer}
          />
        ))}
      </div>

      <div className="btn-row">
        <button className="btn btn-secondary" onClick={onPrev} disabled={index === 0}>上一题</button>
        <button className="btn btn-secondary" onClick={onNext} disabled={isLast}>下一题</button>
      </div>
      {isLast && (
        <button className="btn btn-primary" style={{ marginTop: 12 }} onClick={onSubmit}>提交测评</button>
      )}

      <div className="autosave" style={{ marginTop: 18, justifyContent: 'center' }}>
        <span className={`dot${storageOk ? '' : ' off'}`} />
        {storageOk ? '答案已自动保存在本机浏览器' : '本地存储不可用，仅当前会话有效'}
      </div>
    </div>
  )
}
