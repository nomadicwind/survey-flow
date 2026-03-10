export interface User {
  id: string
  username: string
  email: string
  role: 'admin' | 'user'
  auth_source: string
  created_at: string
}

export interface Survey {
  id: string
  title: string
  description: string
  creator_id: string
  creator?: User
  status: 'draft' | 'active' | 'closed'
  settings: Record<string, any>
  questions?: Question[]
  created_at: string
  updated_at: string
}

export type QuestionType = 'single' | 'multiple' | 'text' | 'rating' | 'matrix'

export interface QuestionOption {
  label: string
  value?: string
}

export interface Question {
  id: string
  survey_id: string
  type: QuestionType
  title: string
  description: string
  options: QuestionOption[] | any
  settings: Record<string, any>
  sort_order: number
}

export interface SurveyResponse {
  id: string
  survey_id: string
  user_id: string
  user?: User
  ip_address: string
  answers: Answer[]
  submitted_at: string
}

export interface Answer {
  id?: string
  response_id?: string
  question_id: string
  value: Record<string, any>
}

export interface QuestionStats {
  question_id: string
  question_type: string
  title: string
  stats: {
    distribution?: Record<string, number>
    average?: number
    texts?: string[]
  }
}

export interface SurveyStats {
  response_count: number
  questions: QuestionStats[]
  trend: { date: string; count: number }[]
}
