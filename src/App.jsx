import React, { Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import LandingPage from './LandingPage.jsx';
import Loading from './Loading.jsx';

// The public landing page is the only route in the entry chunk. The app store,
// legal pages, login and the authenticated app load in a separate chunk.
const AppRoutes = lazy(() => import('./AppRoutes.jsx'));

export default function App() {
  return (
    <Suspense fallback={<Loading />}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/*" element={<AppRoutes />} />
      </Routes>
    </Suspense>
  );
}
