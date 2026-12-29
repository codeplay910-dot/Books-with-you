import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { useEffect } from "react";
import { BrowserRouter, Link, Route, Routes, useLocation, useNavigationType } from "react-router";
import { ErrorBoundary } from "../components/ErrorBoundary";
import { I18nProvider, LinkContext, type LinkProps } from "../components/context";
import { Layout } from "../layouts/Layout";
import { routes } from "../routes/routes";
import { AuthProvider } from "../features/auth/AuthProvider";
import { applyTheme, initialTheme } from "../services/theme";
import "../styles/index.css";

applyTheme(initialTheme()); // before the first paint

const RouterLink = ({ href, ...props }: LinkProps) => <Link to={href} {...props} />;

function App() {
  const { pathname } = useLocation();
  const action = useNavigationType();
  // A new page starts at the top; "back" keeps the browser's own position.
  useEffect(() => { if (action !== "POP") scrollTo(0, 0); }, [pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Layout path={pathname}>
      <ErrorBoundary resetKey={pathname}>
        <Routes>{routes.map((r) => <Route key={r.path} {...r} />)}</Routes>
      </ErrorBoundary>
    </Layout>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode><BrowserRouter><LinkContext.Provider value={RouterLink}><I18nProvider><AuthProvider><App /></AuthProvider></I18nProvider></LinkContext.Provider></BrowserRouter></StrictMode>,
);
