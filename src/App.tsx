import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from './components/layout/Layout'
import { HomePage } from './pages/HomePage'
import { DoctorPage } from './pages/DoctorPage'
import { EncyclopediaPage } from './pages/EncyclopediaPage'
import { DiseaseDetailPage } from './pages/DiseaseDetailPage'
import { AboutPage } from './pages/AboutPage'
import { GuidelinesPage } from './pages/GuidelinesPage'
import { SeoMetadata } from './components/SeoMetadata'

export default function App() {
  return (
    <BrowserRouter>
      <SeoMetadata />
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="/doctor" element={<DoctorPage />} />
          <Route path="/diagnose" element={<Navigate to="/doctor" replace />} />
          <Route path="/encyclopedia" element={<EncyclopediaPage />} />
          <Route path="/diseases" element={<Navigate to="/encyclopedia" replace />} />
          <Route path="/encyclopedia/:slug" element={<DiseaseDetailPage />} />
          <Route path="/diseases/:slug" element={<DiseaseDetailPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/guidelines" element={<GuidelinesPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}
