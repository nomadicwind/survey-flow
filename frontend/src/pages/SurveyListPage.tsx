import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import api from '@/lib/api'
import type { Survey } from '@/lib/types'
import { Plus, Edit, BarChart3, Share2, Trash2, Eye } from 'lucide-react'

const statusMap: Record<string, { label: string; color: string }> = {
  draft: { label: '草稿', color: 'bg-gray-400' },
  active: { label: '进行中', color: 'bg-green-400' },
  closed: { label: '已关闭', color: 'bg-red-400' },
}

export default function SurveyListPage() {
  const [surveys, setSurveys] = useState<Survey[]>([])
  const [filter, setFilter] = useState('')
  const navigate = useNavigate()

  useEffect(() => {
    loadSurveys()
  }, [filter])

  const loadSurveys = async () => {
    const params: any = { size: 50 }
    if (filter) params.status = filter
    const res = await api.get('/surveys', { params })
    setSurveys(res.data.data || [])
  }

  const handleDelete = async (id: string) => {
    if (!confirm('确定删除？')) return
    await api.delete(`/surveys/${id}`)
    loadSurveys()
  }

  const handlePublish = async (id: string) => {
    await api.post(`/surveys/${id}/publish`)
    loadSurveys()
  }

  const handleClose = async (id: string) => {
    await api.post(`/surveys/${id}/close`)
    loadSurveys()
  }

  const copyFillLink = (id: string) => {
    navigator.clipboard.writeText(`${window.location.origin}/surveys/${id}/fill`)
    alert('填写链接已复制')
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold gradient-text">问卷列表</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">管理你的所有问卷</p>
        </div>
        <Link
          to="/surveys/create"
          className="gradient-bg text-white px-6 py-3 rounded-xl font-medium flex items-center gap-2 shadow-lg shadow-indigo-500/25 hover:shadow-indigo-500/40 transition-all"
        >
          <Plus size={18} /> 创建问卷
        </Link>
      </div>

      {/* Filter */}
      <div className="flex gap-2 mb-6">
        {[
          { value: '', label: '全部' },
          { value: 'draft', label: '草稿' },
          { value: 'active', label: '进行中' },
          { value: 'closed', label: '已关闭' },
        ].map((f) => (
          <button
            key={f.value}
            onClick={() => setFilter(f.value)}
            className={`px-4 py-2 rounded-xl text-sm font-medium transition-all
              ${filter === f.value
                ? 'gradient-bg text-white shadow-lg'
                : 'glass-card text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {surveys.map((survey, i) => (
          <motion.div
            key={survey.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className="glass-card p-6 hover:shadow-xl transition-all group"
          >
            <div className="flex items-start justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${statusMap[survey.status]?.color}`} />
                <span className="text-xs text-gray-500 dark:text-gray-400">{statusMap[survey.status]?.label}</span>
              </div>
              <span className="text-xs text-gray-400">{new Date(survey.created_at).toLocaleDateString()}</span>
            </div>

            <h3 className="text-lg font-semibold mb-2 group-hover:text-indigo-500 transition-colors">{survey.title}</h3>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4 line-clamp-2">{survey.description || '暂无描述'}</p>

            <div className="flex items-center gap-2 pt-4 border-t border-gray-200/50 dark:border-white/5">
              <button onClick={() => navigate(`/surveys/${survey.id}/edit`)} className="p-2 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-500/10 text-gray-400 hover:text-indigo-500 transition-all" title="编辑">
                <Edit size={16} />
              </button>
              <button onClick={() => navigate(`/surveys/${survey.id}/stats`)} className="p-2 rounded-lg hover:bg-green-50 dark:hover:bg-green-500/10 text-gray-400 hover:text-green-500 transition-all" title="统计">
                <BarChart3 size={16} />
              </button>
              {survey.status === 'active' && (
                <button onClick={() => copyFillLink(survey.id)} className="p-2 rounded-lg hover:bg-blue-50 dark:hover:bg-blue-500/10 text-gray-400 hover:text-blue-500 transition-all" title="分享链接">
                  <Share2 size={16} />
                </button>
              )}
              <a href={`/surveys/${survey.id}/fill`} target="_blank" className="p-2 rounded-lg hover:bg-purple-50 dark:hover:bg-purple-500/10 text-gray-400 hover:text-purple-500 transition-all" title="预览">
                <Eye size={16} />
              </a>
              <div className="flex-1" />
              {survey.status === 'draft' && (
                <button onClick={() => handlePublish(survey.id)} className="text-xs px-3 py-1 rounded-lg bg-green-500/10 text-green-600 hover:bg-green-500/20 transition-all">
                  发布
                </button>
              )}
              {survey.status === 'active' && (
                <button onClick={() => handleClose(survey.id)} className="text-xs px-3 py-1 rounded-lg bg-orange-500/10 text-orange-600 hover:bg-orange-500/20 transition-all">
                  关闭
                </button>
              )}
              <button onClick={() => handleDelete(survey.id)} className="p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-500/10 text-gray-400 hover:text-red-500 transition-all" title="删除">
                <Trash2 size={16} />
              </button>
            </div>
          </motion.div>
        ))}
      </div>

      {surveys.length === 0 && (
        <div className="text-center py-20">
          <p className="text-gray-400 text-lg">暂无问卷</p>
          <Link to="/surveys/create" className="text-indigo-500 hover:text-indigo-600 mt-2 inline-block">创建第一份问卷 →</Link>
        </div>
      )}
    </div>
  )
}
