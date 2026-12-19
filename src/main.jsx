import React from 'react';
import ReactDOM from 'react-dom/client';
import 'leaflet/dist/leaflet.css';
import './index.css';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import { RewardsProvider } from './context/RewardsContext';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AuthProvider>
      <RewardsProvider>
        <App />
      </RewardsProvider>
    </AuthProvider>
  </React.StrictMode>
);
