import React from 'react';
import ReactDOM from 'react-dom/client';
import { MemoryRouter, Routes, Route, useLocation, useParams } from 'react-router-dom';
import QuoteListPage from './pages/QuoteListPage';
import QuoteEditPage from './pages/QuoteEditPage';
import 'tdesign-react/es/style/index.css';

function App() {
  return (
    <Routes>
      <Route path="/doc/quotes" element={<QuoteListPage />} />
      <Route path="/doc/quotes/new" element={<QuoteEditPageWithParams />} />
      <Route
        path="/doc/quotes/:id/edit"
        element={<QuoteEditPageWithParams />}
      />
    </Routes>
  );
}

function QuoteEditPageWithParams() {
  const location = useLocation();
  const params = new URLSearchParams(location.search);
  // In the demo harness the quote id comes from the route; approver flag via query.
  const approver = params.get('approver') !== '0';
  return <QuoteEditPageWrapper approver={approver} />;
}

function QuoteEditPageWrapper({ approver }: { approver: boolean }) {
  const routeParams = useParams();
  return <QuoteEditPage quoteId={routeParams.id} isApprover={approver} />;
}

// Support both BrowserRouter-style history and file/demo hash usage:
// The app reads the route from the URL; in the demo we mount MemoryRouter with
// an initial entry derived from location.hash so /doc/quotes/:id/edit works.
const initialEntry =
  window.location.pathname + window.location.search || '/doc/quotes';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <MemoryRouter initialEntries={[initialEntry]}>
      <App />
    </MemoryRouter>
  </React.StrictMode>,
);
