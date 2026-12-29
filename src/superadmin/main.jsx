import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import SuperAdmin from './SuperAdmin.jsx';
import '@fontsource/instrument-serif/400-italic.css';
import '../merchant/merchant.css';
import './superadmin.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <SuperAdmin />
  </StrictMode>
);
