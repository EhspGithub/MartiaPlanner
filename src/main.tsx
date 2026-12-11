import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import {
  applyAppearancePreferencesToDom,
  loadAppearancePreferences,
} from './utils/appearancePreferences.ts';

applyAppearancePreferencesToDom(loadAppearancePreferences());

createRoot(document.getElementById('root')!).render(<App />);
