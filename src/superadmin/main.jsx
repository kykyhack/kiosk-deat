import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import SuperAdmin from './SuperAdmin.jsx';
import '@fontsource-variable/outfit';
import '../merchant/merchant.css';
import './superadmin.css';
import '../menu/menu-editor.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <SuperAdmin />
  </StrictMode>
);
