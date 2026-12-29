import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import MerchantApp from './MerchantApp.jsx';
import { startKioskMode } from '../kioskMode.js';
import '@fontsource-variable/outfit';
import './merchant.css';

startKioskMode();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <MerchantApp />
  </StrictMode>
);
