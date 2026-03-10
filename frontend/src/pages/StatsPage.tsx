import { useEffect, useState, useRef } from 'react'
import { useParams, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import ReactECharts from 'echarts-for-react'
import api from '@/lib/api'
import type { SurveyStats, Survey, QuestionOption } from '@/lib/types'
import { ArrowLeft, Download, Users, TrendingUp, RefreshCw } from 'lucide-react'

export default function StatsPage() {
  const { id } = useParams()
  const [stats, setStats] = useState<SurveyStats | null>(null)
  const [survey, setSurvey] = useState<Survey | null>(null)
  const intervalRef = useRef<any>(null)

  const loadStats = async () => {
    const [statsRes, surveyRes] = await Promise.all([
      api.get(`/surveys/${id}/stats`),
      api.get(`/surveys/${id}`),
    ])
    setStats(statsRes.data)
    setSurvey(surveyRes.data)
  }

  useEffect(() => {
    loadStats()
    intervalRef.current = setInterval(loadStats, 5000)
    return () => clearInterval(intervalRef.current)
  }, [id])

  if (!stats || !survey) return <div className="flex items-center justify-center h-64"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500" /></div>

  const getOptionLabels = (questionId: string): string[] => {
    const q = survey.questions?.find((q) => q.id === questionId)
    if (!q || !Array.isArray(q.options)) return []
    return (q.options as QuestionOption[]).map((o) => o.label)
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div className="flex items-center gap-4">
          <Link to="/" className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
            <ArrowLeft size={20} />
          </Link>
          <div>
            <h1 className="text-2xl font-bold gradient-text">{survey.title} - 统计</h1>
            <p className="text-sm text-gray-500 mt-1">实时数据，每 5 秒刷新</p>
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={loadStats} className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
            <RefreshCw size={18} />
          </button>
          <a href={`/api/surveys/${id}/stats/export?format=xlsx`} className="gradient-bg text-white px-4 py-2 rounded-xl text-sm flex items-center gap-2 shadow-lg">
            <Download size={16} /> 导出 Excel
          </a>
          <a href={`/api/surveys/${id}/stats/export?format=csv`} className="glass-card px-4 py-2 rounded-xl text-sm flex items-center gap-2">
            <Download size={16} /> CSV
          </a>
        </div>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass-card p-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/10 flex items-center justify-center"><Users size={20} className="text-indigo-500" /></div>
            <div>
              <p className="text-2xl font-bold">{stats.response_count}</p>
              <p className="text-sm text-gray-500">总提交数</p>
            </div>
          </div>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="glass-card p-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-green-500/10 flex items-center justify-center"><TrendingUp size={20} className="text-green-500" /></div>
            <div>
              <p className="text-2xl font-bold">{stats.questions?.length || 0}</p>
              <p className="text-sm text-gray-500">题目数</p>
            </div>
          </div>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="glass-card p-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 flex items-center justify-center"><TrendingUp size={20} className="text-purple-500" /></div>
            <div>
              <p className="text-2xl font-bold">{stats.trend?.length || 0}</p>
              <p className="text-sm text-gray-500">活跃天数</p>
            </div>
          </div>
        </motion.div>
      </div>

      {/* Trend chart */}
      {stats.trend && stats.trend.length > 0 && (
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass-card p-6 mb-6">
          <h3 className="text-lg font-semibold mb-4">提交趋势</h3>
          <ReactECharts
            option={{
              tooltip: { trigger: 'axis' },
              xAxis: { type: 'category', data: stats.trend.map((t) => t.date) },
              yAxis: { type: 'value', minInterval: 1 },
              series: [{
                data: stats.trend.map((t) => t.count),
                type: 'line',
                smooth: true,
                areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: 'rgba(99,102,241,0.3)' }, { offset: 1, color: 'rgba(99,102,241,0)' }] } },
                lineStyle: { color: '#6366f1', width: 3 },
                itemStyle: { color: '#6366f1' },
              }],
              grid: { left: 40, right: 20, top: 20, bottom: 30 },
            }}
            style={{ height: 250 }}
          />
        </motion.div>
      )}

      {/* Question stats */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {stats.questions?.map((qs, i) => {
          const labels = getOptionLabels(qs.question_id)
          const dist = qs.stats.distribution || {}

          if (qs.question_type === 'text') {
            return (
              <motion.div key={qs.question_id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="glass-card p-6">
                <h3 className="font-semibold mb-4">{qs.title}</h3>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {(qs.stats.texts || []).map((text, ti) => (
                    <div key={ti} className="p-3 rounded-lg bg-gray-50 dark:bg-gray-800/50 text-sm">{text}</div>
                  ))}
                  {(!qs.stats.texts || qs.stats.texts.length === 0) && <p className="text-gray-400 text-sm">暂无回答</p>}
                </div>
              </motion.div>
            )
          }

          if (qs.question_type === 'single') {
            const data = Object.entries(dist as Record<string, number>).map(([k, v]) => ({
              name: labels[parseInt(k)] || `选项 ${parseInt(k) + 1}`,
              value: v,
            }))
            return (
              <motion.div key={qs.question_id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="glass-card p-6">
                <h3 className="font-semibold mb-4">{qs.title}</h3>
                <ReactECharts
                  option={{
                    tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
                    series: [{
                      type: 'pie', radius: ['40%', '70%'], data,
                      label: { formatter: '{b}\n{d}%' },
                      itemStyle: { borderRadius: 8, borderColor: '#fff', borderWidth: 2 },
                    }],
                  }}
                  style={{ height: 280 }}
                />
              </motion.div>
            )
          }

          if (qs.question_type === 'multiple' || qs.question_type === 'rating') {
            const entries = Object.entries(dist as Record<string, number>).sort((a, b) => parseInt(a[0]) - parseInt(b[0]))
            const data = entries.map(([k, v]) => ({
              name: qs.question_type === 'rating' ? `${k} 分` : (labels[parseInt(k)] || `选项 ${parseInt(k) + 1}`),
              value: v,
            }))
            return (
              <motion.div key={qs.question_id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="glass-card p-6">
                <h3 className="font-semibold mb-2">{qs.title}</h3>
                {qs.stats.average && <p className="text-sm text-gray-500 mb-4">平均分: {qs.stats.average.toFixed(1)}</p>}
                <ReactECharts
                  option={{
                    tooltip: { trigger: 'axis' },
                    xAxis: { type: 'category', data: data.map((d) => d.name), axisLabel: { rotate: 30 } },
                    yAxis: { type: 'value', minInterval: 1 },
                    series: [{
                      type: 'bar', data: data.map((d) => d.value),
                      itemStyle: { borderRadius: [8, 8, 0, 0], color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1, colorStops: [{ offset: 0, color: '#6366f1' }, { offset: 1, color: '#8b5cf6' }] } },
                    }],
                    grid: { left: 40, right: 20, top: 20, bottom: 50 },
                  }}
                  style={{ height: 280 }}
                />
              </motion.div>
            )
          }

          return (
            <motion.div key={qs.question_id} initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="glass-card p-6">
              <h3 className="font-semibold mb-4">{qs.title}</h3>
              <pre className="text-xs text-gray-500 overflow-auto">{JSON.stringify(qs.stats, null, 2)}</pre>
            </motion.div>
          )
        })}
      </div>
    </div>
  )
}
