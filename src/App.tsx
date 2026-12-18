import { useCallback, useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { IntroView } from './components/IntroView'
import { QuestionView } from './components/QuestionView'
import { ReportView } from './components/ReportView'
import { Sheet } from './components/ui'
import { drawQuestions } from './services/questionGenerator'
import { buildReport } from './services/reportBuilder'
import { parseSeed } from './services/seededRandom'
import { validateAnswers } from './services/scoring'
import {
  createAssessmentId,
  findInProgress,
  isStorageAvailable,
  listHistory,
  deleteRecord,
  saveRecord,
} from './services/storage'
import { loadTheme } from './services/themeLoader'
import type {
  Answers,
  AssessmentRecord,
  QuestionBank,
  QuestionSnapshot,
  ReportData,
  ThemeConfig,
} from './types'
import { SPRING } from './utils/motion'

type View = 'loading' | 'intro' | 'answering' | 'submitting' | 'report' | 'error'

type ErrorCode = 'missing-theme' | 'theme-not-found' | 'load-failed' | 'config-invalid' | 'report-failed'

interface ErrorState {
  code: ErrorCode
  message: string
  detail?: string
  themeId: string | null
}

const ERROR_TITLES: Record<ErrorCode, string> = {
  'missing-theme': '未指定测评主题',
  'theme-not-found': '未找到该测评主题',
  'load-failed': '题目加载失败',
  'config-invalid': '主题配置错误',
  'report-failed': '报告生成失败',
}

function readParams() {
  const params = new URLSearchParams(window.location.search)
  return {
    themeId: params.get('theme')?.trim() || null,
    seed: parseSeed(params.get('seed')),
    debug: params.get('debug') === '1',
  }
}

function ErrorView({ error, onRetry, onBack }: { error: ErrorState; onRetry: () => void; onBack: () => void }) {
  const examples = ['career', 'city']
  const exampleLinks = examples.map((theme) => `${window.location.pathname}?theme=${theme}`)
  const copyExamples = async () => {
    try {
      await navigator.clipboard.writeText(exampleLinks.map((link) => `${window.location.origin}${link}`).join('\n'))
    } catch {
      // 剪贴板不可用时示例仍可见，用户可手动复制
    }
  }

  return (
    <motion.div className="center-screen" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={SPRING.move}>
      <span className="error-code">{error.code}</span>
      <h1 className="display" style={{ margin: 0 }}>{ERROR_TITLES[error.code]}</h1>
      <p className="subtitle" style={{ maxWidth: 360, margin: '0 auto' }}>{error.message}</p>

      {error.code === 'missing-theme' && (
        <div className="card" style={{ width: '100%', textAlign: 'left', marginTop: 10 }}>
          <div className="section-title" style={{ fontSize: 15 }}>链接示例</div>
          {exampleLinks.map((link, index) => (
            <div key={link} className="detail" style={{ marginBottom: 8 }}>?theme={examples[index]}</div>
          ))}
          <button className="btn btn-secondary" onClick={copyExamples} style={{ width: '100%' }}>
            复制示例链接
          </button>
        </div>
      )}

      {error.code === 'theme-not-found' && error.themeId && (
        <p className="muted">传入的主题值：<code>{error.themeId}</code><br />请检查链接是否完整或主题值是否拼写正确。</p>
      )}

      {error.detail && <div className="detail" style={{ width: '100%' }}>{error.detail}</div>}

      {(error.code === 'load-failed' || error.code === 'report-failed') && (
        <button className="btn btn-primary" onClick={onRetry} style={{ maxWidth: 260 }}>重试</button>
      )}
      <button className="btn btn-ghost" onClick={onBack} style={{ maxWidth: 260 }}>返回上一页</button>
    </motion.div>
  )
}

export default function App() {
  const paramsRef = useRef(readParams())
  const timerRef = useRef<number | null>(null)
  const [view, setView] = useState<View>('loading')
  const [error, setError] = useState<ErrorState | null>(null)
  const [config, setConfig] = useState<ThemeConfig | null>(null)
  const [bank, setBank] = useState<QuestionBank | null>(null)
  const [snapshot, setSnapshot] = useState<QuestionSnapshot | null>(null)
  const [answers, setAnswers] = useState<Answers>({})
  const [current, setCurrent] = useState(0)
  const [report, setReport] = useState<ReportData | null>(null)
  const [resumable, setResumable] = useState<AssessmentRecord | null>(null)
  const [storageOk, setStorageOk] = useState(true)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [exitOpen, setExitOpen] = useState(false)
  const [history, setHistory] = useState<AssessmentRecord[]>([])
  const [toast, setToast] = useState('')

  const showToast = useCallback((message: string) => {
    setToast(message)
    window.setTimeout(() => setToast((currentToast) => (currentToast === message ? '' : currentToast)), 2200)
  }, [])

  const fail = useCallback((code: ErrorCode, message: string, detail?: string) => {
    setError({ code, message, detail, themeId: paramsRef.current.themeId })
    setView('error')
  }, [])

  const initialize = useCallback(async () => {
    const params = paramsRef.current
    if (!params.themeId) {
      fail('missing-theme', '请通过带 theme 参数的链接进入测评，例如 ?theme=career。本应用不提供主题列表。')
      return
    }
    setView('loading')
    setStorageOk(isStorageAvailable())
    try {
      const loaded = await loadTheme(params.themeId)
      setConfig(loaded.config)
      setBank(loaded.bank)
      const saved = isStorageAvailable() ? findInProgress(params.themeId) : null
      // 版本不一致的旧记录不恢复，避免题目与配置错配（PRD 12.3）
      setResumable(saved && saved.snapshot?.configVersion === loaded.config.version ? saved : null)
      setView('intro')
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : String(caught)
      const code: ErrorCode = message.includes('主题不存在')
        ? 'theme-not-found'
        : message.includes('配置错误')
          ? 'config-invalid'
          : 'load-failed'
      fail(code, code === 'theme-not-found' ? '请检查链接中的主题值是否正确。' : message, message)
    }
  }, [fail])

  useEffect(() => {
    void initialize()
  }, [initialize])

  useEffect(() => {
    if (view === 'intro' && config) document.title = `${config.themeName} · 自我测评`
    else if (view === 'answering' && config) document.title = `答题中 · ${config.themeName}`
    else if (view === 'report' && report) document.title = `测评报告 · ${report.themeName}`
    else document.title = '自我测评'
  }, [view, config, report])

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    }
  }, [])

  const persist = useCallback((
    nextAnswers: Answers,
    nextSnapshot: QuestionSnapshot,
    status: 'in_progress' | 'completed',
    nextReport: ReportData | null,
    theme: ThemeConfig,
  ) => {
    const record: AssessmentRecord = {
      assessmentId: nextSnapshot.assessmentId,
      themeId: theme.themeId,
      themeName: theme.themeName,
      seed: nextSnapshot.seed,
      startedAt: nextSnapshot.startedAt,
      updatedAt: new Date().toISOString(),
      status,
      answers: nextAnswers,
      snapshot: nextSnapshot,
      report: nextReport,
    }
    if (!saveRecord(record)) setStorageOk(false)
  }, [])

  const startFresh = useCallback(() => {
    if (!config || !bank) return
    const urlSeed = paramsRef.current.seed
    const seed = urlSeed ?? (Math.floor(Math.random() * 4294967296) >>> 0)
    const result = drawQuestions(config, bank, { seed })
    if (result.questions.length === 0) {
      fail('load-failed', '题库中没有可用于本次测评的题目。')
      return
    }
    const nextSnapshot: QuestionSnapshot = {
      assessmentId: createAssessmentId(seed),
      themeId: config.themeId,
      seed,
      startedAt: new Date().toISOString(),
      configVersion: config.version,
      bankVersion: bank.version,
      questions: result.questions,
      warnings: result.warnings,
    }
    setSnapshot(nextSnapshot)
    setAnswers({})
    setCurrent(0)
    setReport(null)
    persist({}, nextSnapshot, 'in_progress', null, config)
    setView('answering')
    if (paramsRef.current.debug && result.warnings.length > 0) showToast(`题库降级：${result.warnings.length} 条提示`)
  }, [config, bank, fail, persist, showToast])

  const resume = useCallback(() => {
    if (!resumable) return
    const restored = resumable.snapshot
    if (!restored) return
    setSnapshot(restored)
    setAnswers(resumable.answers)
    const firstUnanswered = restored.questions.findIndex((question) => resumable.answers[question.questionId] === undefined)
    setCurrent(firstUnanswered === -1 ? 0 : firstUnanswered)
    setView('answering')
  }, [resumable])

  const handleAnswer = useCallback((value: number) => {
    if (!snapshot || !config || view !== 'answering') return
    const question = snapshot.questions[current]
    if (!question) return
    const nextAnswers = { ...answers, [question.questionId]: value }
    setAnswers(nextAnswers)
    persist(nextAnswers, snapshot, 'in_progress', null, config)
    if (timerRef.current !== null) window.clearTimeout(timerRef.current)
    if (current < snapshot.questions.length - 1) {
      timerRef.current = window.setTimeout(() => {
        setCurrent((previous) => (previous === current ? previous + 1 : previous))
        timerRef.current = null
      }, 180)
    }
  }, [snapshot, config, view, current, answers, persist])

  const goPrev = useCallback(() => {
    if (timerRef.current !== null) { window.clearTimeout(timerRef.current); timerRef.current = null }
    setCurrent((previous) => Math.max(0, previous - 1))
  }, [])

  const goNext = useCallback(() => {
    if (!snapshot) return
    if (timerRef.current !== null) { window.clearTimeout(timerRef.current); timerRef.current = null }
    setCurrent((previous) => Math.min(snapshot.questions.length - 1, previous + 1))
  }, [snapshot])

  const submit = useCallback(() => {
    if (!snapshot || !config) return
    if (timerRef.current !== null) { window.clearTimeout(timerRef.current); timerRef.current = null }
    const check = validateAnswers(snapshot, answers)
    if (!check.ok) {
      const firstMissing = snapshot.questions.findIndex(
        (question) => check.missing.includes(question.questionId) || check.invalid.includes(question.questionId),
      )
      setCurrent(Math.max(0, firstMissing))
      showToast('还有题目未作答，已定位到第一道未答题')
      return
    }
    setView('submitting')
    window.setTimeout(() => {
      try {
        const built = buildReport({
          config,
          snapshot,
          answers,
          seed: snapshot.seed,
          startedAt: snapshot.startedAt,
        })
        setReport(built)
        persist(answers, snapshot, 'completed', built, config)
        setView('report')
        setResumable(null)
      } catch (caught) {
        fail('report-failed', '报告生成失败，你的答案已保留，请重试。', caught instanceof Error ? caught.message : String(caught))
      }
    }, 420)
  }, [snapshot, config, answers, persist, fail, showToast])

  // 键盘无障碍：1-5 选项，左右切题，Esc 退出（PRD 13.2）
  useEffect(() => {
    if (view !== 'answering') return
    const onKey = (event: KeyboardEvent) => {
      if (exitOpen) return
      if (event.key >= '1' && event.key <= '5') {
        event.preventDefault()
        handleAnswer(Number(event.key))
      } else if (event.key === 'ArrowRight') {
        goNext()
      } else if (event.key === 'ArrowLeft') {
        goPrev()
      } else if (event.key === 'Escape') {
        setExitOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [view, handleAnswer, goNext, goPrev, exitOpen])

  const openHistory = useCallback(() => {
    setHistory(listHistory())
    setHistoryOpen(true)
  }, [])

  const restart = useCallback(() => {
    setReport(null)
    setResumable(null)
    setView('intro')
  }, [])

  const question = snapshot?.questions[current] ?? null

  return (
    <div className="app-shell">
      <AnimatePresence mode="wait">
        {view === 'loading' && (
          <motion.div key="loading" className="center-screen" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="spinner" />
            <p className="muted">正在加载测评主题…</p>
          </motion.div>
        )}

        {view === 'error' && error && (
          <ErrorView
            key="error"
            error={error}
            onRetry={() => { if (error.code === 'report-failed') { setView('report') } else { void initialize() } }}
            onBack={() => window.history.back()}
          />
        )}

        {view === 'intro' && config && (
          <IntroView
            key="intro"
            config={config}
            resumable={resumable}
            warnings={snapshot?.warnings ?? []}
            debug={paramsRef.current.debug}
            onStart={startFresh}
            onResume={resume}
          />
        )}

        {view === 'answering' && config && question && snapshot && (
          <QuestionView
            key={`quiz-${snapshot.assessmentId}`}
            config={config}
            question={question}
            index={current}
            total={snapshot.questions.length}
            answers={answers}
            storageOk={storageOk}
            onAnswer={handleAnswer}
            onPrev={goPrev}
            onNext={goNext}
            onSubmit={submit}
            onExit={() => setExitOpen(true)}
          />
        )}

        {view === 'submitting' && (
          <motion.div key="submitting" className="center-screen" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="spinner" />
            <h2 className="title">正在生成报告</h2>
            <p className="muted">校验答案 · 计算维度 · 匹配方向</p>
          </motion.div>
        )}

        {view === 'report' && report && (
          <ReportView
            key={`report-${report.reportId}`}
            report={report}
            onRestart={restart}
            onShowHistory={openHistory}
            onPrint={() => window.print()}
          />
        )}
      </AnimatePresence>

      <Sheet open={exitOpen} onClose={() => setExitOpen(false)} title="退出测评？">
        <p className="muted" style={{ marginTop: 0 }}>
          {storageOk ? '当前答案已保存在本机浏览器，下次进入同一主题链接可以继续作答。' : '本地存储不可用，退出后当前答案将丢失。'}
        </p>
        <div className="btn-row">
          <button className="btn btn-secondary" onClick={() => setExitOpen(false)}>继续答题</button>
          <button className="btn btn-ghost" style={{ color: 'var(--danger)' }} onClick={() => { setExitOpen(false); restart() }}>退出</button>
        </div>
      </Sheet>

      <Sheet open={historyOpen} onClose={() => setHistoryOpen(false)} title="本地历史报告">
        {history.length === 0 && <p className="muted">暂无已完成的测评记录。</p>}
        {history.map((item) => (
          <div className="history-item" key={item.assessmentId}>
            <div className="direction-name">{item.themeName}</div>
            <div className="muted" style={{ margin: '2px 0 8px' }}>
              {formatHistoryTime(item.updatedAt)} · {Object.keys(item.answers).length} 题 · 种子 {item.seed ?? '随机'}
            </div>
            {item.report?.directions[0] && (
              <div className="muted">最高匹配：{item.report.directions[0].directionName}（{item.report.directions[0].percent.toFixed(0)}）</div>
            )}
            <div className="btn-row" style={{ marginTop: 10 }}>
              <button
                className="btn btn-secondary"
                onClick={() => {
                  if (item.report) { setReport(item.report); setView('report'); setHistoryOpen(false) }
                }}
                disabled={!item.report}
              >
                查看报告
              </button>
              <button
                className="btn btn-danger"
                onClick={() => { deleteRecord(item.assessmentId); setHistory(listHistory()) }}
              >
                删除
              </button>
            </div>
          </div>
        ))}
        <p className="muted" style={{ marginTop: 14 }}>
          历史记录仅保存在当前浏览器。清除浏览器数据会一并删除。
        </p>
      </Sheet>

      <AnimatePresence>
        {toast && (
          <motion.div
            className="toast"
            role="status"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={SPRING.move}
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function formatHistoryTime(iso: string): string {
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleString('zh-CN', { hour12: false })
}
