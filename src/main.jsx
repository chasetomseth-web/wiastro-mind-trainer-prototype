import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import './styles.css';

// BASE_URL is '/' locally and '/<repo>/' on GitHub Pages.
const basename = import.meta.env.BASE_URL.replace(/\/$/, '');

createRoot(document.getElementById('root')).render(
  <BrowserRouter basename={basename || undefined}>
    <App />
  </BrowserRouter>
);
