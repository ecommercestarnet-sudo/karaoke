import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ToastProvider } from './hooks/useToast';
import { ToastContainer } from './components/ui/ToastContainer';
import { AdminPage } from './pages/AdminPage';
import { AudiencePage } from './pages/AudiencePage';
import { CreateRoomPage } from './pages/CreateRoomPage';
import { HomePage } from './pages/HomePage';
import { TvPage } from './pages/TvPage';

export function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <ToastContainer />
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/criar-sala" element={<CreateRoomPage />} />
          <Route path="/tv/:roomCode" element={<TvPage />} />
          <Route path="/sala/:roomCode" element={<AudiencePage />} />
          <Route path="/admin/:roomCode" element={<AdminPage />} />
          <Route path="/dj/:roomCode" element={<AdminPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
}

export default App;
