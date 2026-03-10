import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors,
} from '@dnd-kit/core'
import {
  arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import api from '@/lib/api'
import type { Question, QuestionType, QuestionOption } from '@/lib/types'
import { GripVertical, Plus, Trash2, Save, ArrowLeft, CheckSquare, AlignLeft, Star, Grid3x3, CircleDot } from 'lucide-react'

const questionTypes: { type: QuestionType; label: string; icon: any }[] = [
  { type: 'single', label: '单选题', icon: CircleDot },
  { type: 'multiple', label: '多选题', icon: CheckSquare },
  { type: 'text', label: '文本题', icon: AlignLeft },
  { type: 'rating', label: '评分题', icon: Star },
  { type: 'matrix', label: '矩阵题', icon: Grid3x3 },
]

function SortableQuestion({ q, index, onChange, onRemove }: {
  q: Question; index: number; onChange: (q: Question) => void; onRemove: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({ id: q.id })
  const style = { transform: CSS.Transform.toString(transform), transition }

  const typeInfo = questionTypes.find((t) => t.type === q.type)!
  const options: QuestionOption[] = Array.isArray(q.options) ? q.options : []

  const updateOption = (idx: number, label: string) => {
    const newOpts = [...options]
    newOpts[idx] = { ...newOpts[idx], label }
    onChange({ ...q, options: newOpts })
  }

  const addOption = () => onChange({ ...q, options: [...options, { label: `选项 ${options.length + 1}` }] })
  const removeOption = (idx: number) => onChange({ ...q, options: options.filter((_, i) => i !== idx) })

  return (
    <motion.div
      ref={setNodeRef}
      style={style}
      layout
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 20 }}
      className="glass-card p-6 group"
    >
      <div className="flex items-start gap-3">
        <div {...attributes} {...listeners} className="mt-2 cursor-grab text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
          <GripVertical size={20} />
        </div>

        <div className="flex-1 space-y-4">
          <div className="flex items-center gap-3">
            <span className="text-xs font-medium px-2 py-1 rounded-lg gradient-bg text-white">
              {index + 1}. {typeInfo.label}
            </span>
            <div className="flex items-center gap-1">
              <input
                type="checkbox"
                checked={q.settings?.required !== false}
                onChange={(e) => onChange({ ...q, settings: { ...q.settings, required: e.target.checked } })}
                className="rounded"
              />
              <span className="text-xs text-gray-500">必填</span>
            </div>
          </div>

          <input
            value={q.title}
            onChange={(e) => onChange({ ...q, title: e.target.value })}
            placeholder="请输入题目标题"
            className="w-full text-lg font-medium bg-transparent border-b border-gray-200 dark:border-gray-700 pb-2 focus:outline-none focus:border-indigo-500 transition-colors"
          />

          <input
            value={q.description || ''}
            onChange={(e) => onChange({ ...q, description: e.target.value })}
            placeholder="题目描述（可选）"
            className="w-full text-sm text-gray-500 bg-transparent border-b border-gray-100 dark:border-gray-800 pb-1 focus:outline-none focus:border-indigo-400 transition-colors"
          />

          {/* Options for choice questions */}
          {(q.type === 'single' || q.type === 'multiple') && (
            <div className="space-y-2">
              {options.map((opt, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="w-5 h-5 rounded-full border-2 border-gray-300 dark:border-gray-600 flex-shrink-0" />
                  <input
                    value={opt.label}
                    onChange={(e) => updateOption(idx, e.target.value)}
                    className="flex-1 px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
                  />
                  <button onClick={() => removeOption(idx)} className="text-gray-400 hover:text-red-500 transition-colors">
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
              <button onClick={addOption} className="text-sm text-indigo-500 hover:text-indigo-600 flex items-center gap-1">
                <Plus size={14} /> 添加选项
              </button>
            </div>
          )}

          {/* Rating config */}
          {q.type === 'rating' && (
            <div className="flex items-center gap-4 text-sm text-gray-500">
              <span>最高分:</span>
              <select
                value={q.settings?.maxRating || 5}
                onChange={(e) => onChange({ ...q, settings: { ...q.settings, maxRating: parseInt(e.target.value) } })}
                className="px-3 py-1 rounded-lg bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700"
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
              </select>
            </div>
          )}

          {/* Matrix config */}
          {q.type === 'matrix' && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-xs text-gray-500 mb-1 block">行标题（每行一个）</label>
                <textarea
                  value={(q.options as any)?.rows?.join('\n') || ''}
                  onChange={(e) => onChange({ ...q, options: { ...(q.options as any || {}), rows: e.target.value.split('\n').filter(Boolean) } })}
                  className="w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 text-sm"
                  rows={3}
                />
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1 block">列标题（每行一个）</label>
                <textarea
                  value={(q.options as any)?.cols?.join('\n') || ''}
                  onChange={(e) => onChange({ ...q, options: { ...(q.options as any || {}), cols: e.target.value.split('\n').filter(Boolean) } })}
                  className="w-full px-3 py-2 rounded-lg bg-gray-50 dark:bg-gray-800/50 border border-gray-200 dark:border-gray-700 text-sm"
                  rows={3}
                />
              </div>
            </div>
          )}
        </div>

        <button onClick={onRemove} className="text-gray-400 hover:text-red-500 opacity-0 group-hover:opacity-100 transition-all">
          <Trash2 size={18} />
        </button>
      </div>
    </motion.div>
  )
}

export default function SurveyEditPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const isNew = !id

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [questions, setQuestions] = useState<Question[]>([])
  const [saving, setSaving] = useState(false)
  const [surveyId, setSurveyId] = useState(id || '')

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  useEffect(() => {
    if (id) {
      api.get(`/surveys/${id}`).then((res) => {
        setTitle(res.data.title)
        setDescription(res.data.description || '')
        setQuestions(res.data.questions || [])
        setSurveyId(id)
      })
    }
  }, [id])

  const addQuestion = (type: QuestionType) => {
    const q: Question = {
      id: crypto.randomUUID(),
      survey_id: surveyId,
      type,
      title: '',
      description: '',
      options: type === 'single' || type === 'multiple'
        ? [{ label: '选项 1' }, { label: '选项 2' }]
        : type === 'matrix'
        ? { rows: ['行 1'], cols: ['列 1', '列 2'] }
        : [],
      settings: { required: true },
      sort_order: questions.length,
    }
    setQuestions([...questions, q])
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      let sid = surveyId
      if (isNew && !sid) {
        const res = await api.post('/surveys', { title, description })
        sid = res.data.id
        setSurveyId(sid)
      } else {
        await api.put(`/surveys/${sid}`, { title, description })
      }
      if (questions.length > 0) {
        await api.post(`/surveys/${sid}/questions`, questions)
      }
      navigate('/')
    } catch (err) {
      alert('保存失败')
    } finally {
      setSaving(false)
    }
  }

  const handleDragEnd = (event: any) => {
    const { active, over } = event
    if (active.id !== over.id) {
      setQuestions((items) => {
        const oldIndex = items.findIndex((i) => i.id === active.id)
        const newIndex = items.findIndex((i) => i.id === over.id)
        return arrayMove(items, oldIndex, newIndex)
      })
    }
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center gap-4 mb-8">
        <button onClick={() => navigate('/')} className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors">
          <ArrowLeft size={20} />
        </button>
        <h1 className="text-2xl font-bold gradient-text">{isNew ? '创建问卷' : '编辑问卷'}</h1>
      </div>

      {/* Survey info */}
      <div className="glass-card p-6 mb-6 space-y-4">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="问卷标题"
          className="w-full text-2xl font-bold bg-transparent focus:outline-none"
        />
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="问卷描述（可选）"
          className="w-full text-gray-500 bg-transparent focus:outline-none resize-none"
          rows={2}
        />
      </div>

      {/* Questions */}
      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext items={questions.map((q) => q.id)} strategy={verticalListSortingStrategy}>
          <div className="space-y-4 mb-6">
            <AnimatePresence>
              {questions.map((q, i) => (
                <SortableQuestion
                  key={q.id}
                  q={q}
                  index={i}
                  onChange={(updated) => {
                    const newQ = [...questions]
                    newQ[i] = updated
                    setQuestions(newQ)
                  }}
                  onRemove={() => setQuestions(questions.filter((_, idx) => idx !== i))}
                />
              ))}
            </AnimatePresence>
          </div>
        </SortableContext>
      </DndContext>

      {/* Add question buttons */}
      <div className="glass-card p-4 mb-8">
        <p className="text-sm text-gray-500 mb-3">添加题目</p>
        <div className="flex flex-wrap gap-2">
          {questionTypes.map((qt) => (
            <motion.button
              key={qt.type}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => addQuestion(qt.type)}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gray-50 dark:bg-gray-800 hover:bg-indigo-50 dark:hover:bg-indigo-500/10 text-sm font-medium transition-all"
            >
              <qt.icon size={16} /> {qt.label}
            </motion.button>
          ))}
        </div>
      </div>

      {/* Save */}
      <div className="flex justify-end">
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={handleSave}
          disabled={saving || !title}
          className="gradient-bg text-white px-8 py-3 rounded-xl font-medium flex items-center gap-2 shadow-lg shadow-indigo-500/25 disabled:opacity-50"
        >
          <Save size={18} /> {saving ? '保存中...' : '保存问卷'}
        </motion.button>
      </div>
    </div>
  )
}
