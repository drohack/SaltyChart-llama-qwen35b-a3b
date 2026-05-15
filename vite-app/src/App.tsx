import { BrowserRouter, Routes, Route, Navigate, Link } from 'react-router-dom';
import { AuthProvider } from './lib/auth-context';
import { SettingsProvider } from './lib/settings-context';
import Home from './pages/Home';
import Login from './pages/Login';
import Signup from './pages/Signup';
import SeasonPage from './pages/SeasonPage';

function Nav() {
  return (
    <nav className="bg-white border-b px-4 py-2 flex gap-4 text-sm">
      <Link to="/" className="text-blue-600 hover:underline">Home</Link>
    </nav>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <SettingsProvider>
          <Nav />
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/seasons/:season/:year" element={<SeasonPage />} />
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </SettingsProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
