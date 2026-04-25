import { useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';
import AuthPage from './pages/AuthPage';
import ConvertPage from './pages/ConvertPage';
import HtmlToPdf from './pages/HtmlToPdf';
import WebToImage from './pages/WebToImage';
import History from './pages/HistoryPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import TermsPage from './pages/TermsPage';
import PrivacyPolicyPage from './pages/PrivacyPolicyPage';
import AboutPage from './pages/AboutPage';
import NotFoundPage from './pages/NotFoundPage';
import { Toaster } from 'sonner';
import ProtectedRoute from './components/auth/ProtectedRoute';
import { useAuthStore } from './stores/useAuthStore';

function App() {
  const { refresh } = useAuthStore()
  const [ready, setReady] = useState(false)

  useEffect(() => {
    localStorage.removeItem('auth_token')
    refresh().finally(() => setReady(true))
  }, [])

  if (!ready) return null

  return (
    <>
      <Toaster richColors />
      <BrowserRouter>
        <Routes>
          {/* Public routes */}
          <Route path='/signin' element={<AuthPage />} />
          <Route path='/signup' element={<AuthPage />} />
          <Route path='/forgot-password' element={<ForgotPasswordPage />} />
          <Route path='/reset-password' element={<ResetPasswordPage />} />
          <Route path='/htmltopdf' element={<HtmlToPdf />} />
          <Route path='/webtoimg' element={<WebToImage />} />
          <Route path='/terms' element={<TermsPage />} />
          <Route path='/privacy' element={<PrivacyPolicyPage />} />
          <Route path='/about' element={<AboutPage />} />
          <Route path='/' element={<ConvertPage />} />
          <Route path='*' element={<NotFoundPage />} />

          {/* Protected routes */}
          <Route element={<ProtectedRoute />}>
            <Route path='/history' element={<History />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </>
  )
}

export default App
