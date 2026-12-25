import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { installErrorReporting, reportClientError } from './monitor.js';
import './styles.css';
import './appTheme.css';
import './appThemeAudit.css';

installErrorReporting();

// If a render throws, show a calm message instead of a blank page and report
// the sanitized error. Training data is already saved on the server.
class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    reportClientError({ message: (error && error.message) || 'Render error', source: 'render' });
  }

  render() {
    if (this.state.failed) {
      return (
        <div className="page" role="alert">
          <div className="card">
            <h1>Something went wrong on this page</h1>
            <p className="muted">Your saved progress is safe on the server. Reload the page to continue.</p>
            <button className="btn primary" type="button" onClick={() => window.location.reload()}>Reload the page</button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// BASE_URL is '/' locally and '/<repo>/' on GitHub Pages.
const basename = import.meta.env.BASE_URL.replace(/\/$/, '');

createRoot(document.getElementById('root')).render(
  <ErrorBoundary>
    <BrowserRouter basename={basename || undefined}>
      <App />
    </BrowserRouter>
  </ErrorBoundary>
);
