import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Link, Route, Routes, useLocation } from "react-router";
import { I18nProvider, LinkContext, type LinkProps } from "../components/context";
import { Layout } from "../layouts/Layout";
import { routes } from "../routes/routes";
import { AuthProvider } from "../features/auth/AuthProvider";
import "../styles/index.css";

const RouterLink = ({ href, ...props }: LinkProps) => <Link to={href} {...props} />;

function App() {
  const { pathname } = useLocation();
  return (
    <Layout path={pathname}>
      <Routes>{routes.map((r) => <Route key={r.path} {...r} />)}</Routes>
    </Layout>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode><BrowserRouter><LinkContext.Provider value={RouterLink}><I18nProvider><AuthProvider><App /></AuthProvider></I18nProvider></LinkContext.Provider></BrowserRouter></StrictMode>,
);
