import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import api from '@/lib/api'
import type { Survey, Question, Answer } from '@/lib/types'
import { Send, CheckCircle, Star } from 'lucide-react'

export default function SurveyFillPage() {
  const { id } = useParams()
  const [survey, setSurvey] = useState<Survey | null>(null)
  const [answers, setAnswers] = useState<Record<string, any>>({})
  const [submitted, setSubmitted] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get(`/surveys/${id}/fill`).then((res) => setSurvey(res.data))
  }, [id])

  if (!survey) return <div className="flex items-center justify-center min-h-screen"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500" /></div>

  const questions = survey.questions || []
  const answeredCount = Object.keys(answers).length
  const progress = questions.length ? (answeredCount / questions.length) * 100 : 0

  const setAnswer = (qId: string, value: any) => {
    setAnswers({ ...answers, [qId]: value })
  }

  const handleSubmit = async () => {
    // Validate required
    for (const q of questions) {
      if (q.settings?.required !== false && !answers[q.id]) {
        setError(`请完成题目: ${q.title}`)
        return
      }
    }

    setSubmitting(true)
    setError('')
    try {
      const answerList: Answer[] = questions.map((q) => ({
        question_id: q.id,
        value: answers[q.id] || {},
      }))
      await api.post(`/surveys/${id}/responses`, { answers: answerList })
      setSubmitted(true)
    } catch (err: any) {
      setError(err.response?.data?.error || '提交失败')
    } finally {
      setSubmitting(false)
    }
  }

  if (submitted) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 to-emerald-50 dark:from-gray-950 dark:to-emerald-950">
        <motion.div initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-center">
          <CheckCircle size={64} className="text-green-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold mb-2">提交成功！</h1>
          <p className="text-gray-500">感谢您的参与 🎉</p>
        </motion.div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50 dark:from-gray-950 dark:via-gray-900 dark:to-indigo-950">
      {/* Progress bar */}
      <div className="fixed top-0 left-0 right-0 z-50 h-1 bg-gray-200 dark:bg-gray-800">
        <motion.div className="h-full gradient-bg" animate={{ width: `${progress}%` }} transition={{ duration: 0.3 }} />
      </div>

      <div className="max-w-2xl mx-auto px-4 py-12">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass-card p-8 mb-6">
          <h1 className="text-3xl font-bold gradient-text mb-2">{survey.title}</h1>
          {survey.description && <p className="text-gray-500 dark:text-gray-400">{survey.description}</p>}
        </motion.div>

        {/* Questions */}
        <div className="space-y-6">
          {questions.map((q, i) => (
            <motion.div
              key={q.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className="glass-card p-6"
            >
              <div className="flex items-start gap-2 mb-4">
                <span className="text-sm font-medium gradient-bg text-white px-2 py-0.5 rounded">{i + 1}</span>
                <div>
                  <h3 className="font-medium">
                    {q.title}
                    {q.settings?.required !== false && <span className="text-red-500 ml-1">*</span>}
                  </h3>
                  {q.description && <p className="text-sm text-gray-500 mt-1">{q.description}</p>}
                </div>
              </div>

              {/* Render by type */}
              {q.type === 'single' && (
                <div className="space-y-2">
                  {(q.options as any[])?.map((opt: any, idx: number) => (
                    <label key={idx} className="flex items-center gap-3 p-3 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800/50 cursor-pointer transition-colors">
                      <input
                        type="radio"
                        name={q.id}
                        checked={answers[q.id]?.selected?.[0] === idx}
                        onChange={() => setAnswer(q.id, { selected: [idx] })}
                        className="w-4 h-4 text-indigo-500"
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
              )}

              {q.type === 'multiple' && (
                <div className="space-y-2">
                  {(q.options as any[])?.map((opt: any, idx: number) => {
                    const selected: number[] = answers[q.id]?.selected || []
                    const checked = selected.includes(idx)
                    return (
                      <label key={idx} className="flex items-center gap-3 p-3 rounded-xl hover:bg-gray-50 dark:hover:bg-gray-800/50 cursor-pointer transition-colors">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            const newSel = checked ? selected.filter((s) => s !== idx) : [...selected, idx]
                            setAnswer(q.id, { selected: newSel })
                          }}
                          className="w-4 h-4 text-indigo-500 rounded"
                        />
                        <span>{opt.label}</span>
                      </label>
                    )
                  })}
                </div>
              )}

              {q.type === 'text' && (
                <textarea
                  value={answers[q.id]?.text || ''}
                  onChange={(e) => setAnswer(q.id, { text: e.target.value })}
                  placeholder="请输入..."
                  className="w-full px-4 py-3 rounded-xl bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 transition-all resize-none"
                  rows={3}
                />
              )}

              {q.type === 'rating' && (
                <div className="flex items-center gap-1">
                  {Array.from({ length: q.settings?.maxRating || 5 }, (_, i) => i + 1).map((n) => (
                    <motion.button
                      key={n}
                      whileHover={{ scale: 1.2 }}
                      whileTap={{ scale: 0.9 }}
                      onClick={() => setAnswer(q.id, { rating: n })}
                      className={`p-1 transition-colors ${n <= (answers[q.id]?.rating || 0) ? 'text-yellow-400' : 'text-gray-300 dark:text-gray-600'}`}
                    >
                      <Star size={32} fill={n <= (answers[q.id]?.rating || 0) ? 'currentColor' : 'none'} />
                    </motion.button>
                  ))}
                  {answers[q.id]?.rating && (
                    <span className="ml-3 text-sm text-gray-500">{answers[q.id].rating} 分</span>
                  )}
                </div>
              )}

              {q.type === 'matrix' && (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr>
                        <th className="p-2" />
                        {(q.options as any)?.cols?.map((col: string, ci: number) => (
                          <th key={ci} className="p-2 text-center font-medium">{col}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {(q.options as any)?.rows?.map((row: string, ri: number) => (
                        <tr key={ri} className="border-t border-gray-100 dark:border-gray-800">
                          <td className="p-2 font-medium">{row}</td>
                          {(q.options as any)?.cols?.map((col: string, ci: number) => (
                            <td key={ci} className="p-2 text-center">
                              <input
                                type="radio"
                                name={`${q.id}-${row}`}
                                checked={answers[q.id]?.matrix?.[row] === col}
                                onChange={() => {
                                  const matrix = { ...(answers[q.id]?.matrix || {}), [row]: col }
                                  setAnswer(q.id, { matrix })
                                }}
                                className="w-4 h-4 text-indigo-500"
                              />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </motion.div>
          ))}
        </div>

        {/* Submit */}
        {error && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-6 p-4 rounded-xl bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 text-sm">
            {error}
          </motion.div>
        )}

        <div className="mt-8 flex justify-center">
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={handleSubmit}
            disabled={submitting}
            className="gradient-bg text-white px-12 py-4 rounded-xl font-semibold text-lg flex items-center gap-2 shadow-lg shadow-indigo-500/25 disabled:opacity-50"
          >
            {submitting ? <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white" /> : <Send size={20} />}
            {submitting ? '提交中...' : '提交问卷'}
          </motion.button>
        </div>
      </div>
    </div>
  )
}
