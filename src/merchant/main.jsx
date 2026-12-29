import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import MerchantApp from './MerchantApp.jsx';
import { startKioskMode } from '../kioskMode.js';
import './merchant.css';
import '../menu/menu-editor.css';
import '../finance/finance.css';
import '../typography.css';

startKioskMode();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <MerchantApp />
  </StrictMode>
);
