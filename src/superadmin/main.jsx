import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import SuperAdmin from './SuperAdmin.jsx';
import '../merchant/merchant.css';
import './superadmin.css';
import '../menu/menu-editor.css';
import '../finance/finance.css';
import '../typography.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <SuperAdmin />
  </StrictMode>
);
