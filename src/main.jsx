import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { OrderProvider } from './state/OrderContext.jsx';
import App from './App.jsx';
import { startKioskMode } from './kioskMode.js';
import './styles.css';

startKioskMode();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <OrderProvider>
      <App />
    </OrderProvider>
  </StrictMode>
);
