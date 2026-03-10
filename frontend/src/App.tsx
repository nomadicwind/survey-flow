import { useEffect } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuthStore } from '@/stores/authStore'
import { useThemeStore } from '@/stores/themeStore'
import Layout from '@/components/layout/Layout'
import LoginPage from '@/pages/LoginPage'
import SurveyListPage from '@/pages/SurveyListPage'
import SurveyEditPage from '@/pages/SurveyEditPage'
import SurveyFillPage from '@/pages/SurveyFillPage'
import StatsPage from '@/pages/StatsPage'

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((s) => s.user)
  const loading = useAuthStore((s) => s.loading)
  if (loading) return <div className="flex items-center justify-center h-screen"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-500" /></div>
  if (!user) return <Navigate to="/login" />
  return <>{children}</>
}

export default function App() {
  const { dark } = useThemeStore()
  const fetchMe = useAuthStore((s) => s.fetchMe)

  useEffect(() => {
    if (localStorage.getItem('access_token')) fetchMe()
    else useAuthStore.setState({ loading: false })
  }, [])

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark)
  }, [dark])

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/surveys/:id/fill" element={<SurveyFillPage />} />
      <Route element={<ProtectedRoute><Layout /></ProtectedRoute>}>
        <Route path="/" element={<SurveyListPage />} />
        <Route path="/surveys/create" element={<SurveyEditPage />} />
        <Route path="/surveys/:id/edit" element={<SurveyEditPage />} />
        <Route path="/surveys/:id/stats" element={<StatsPage />} />
      </Route>
    </Routes>
  )
}
