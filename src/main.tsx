import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { initPWARegistration } from './hooks/usePWAInstall';

initPWARegistration();

createRoot(document.getElementById('root')!).render(<App />);
