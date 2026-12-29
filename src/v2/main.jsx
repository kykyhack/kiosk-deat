import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import KioskV2 from './KioskV2.jsx';
import { startKioskMode } from '../kioskMode.js';
import '@fontsource/instrument-serif/400-italic.css';
import './kiosk-v2.css';

startKioskMode();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <KioskV2 />
  </StrictMode>
);
