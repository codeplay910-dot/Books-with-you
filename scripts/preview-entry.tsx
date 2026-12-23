import { createRoot } from "react-dom/client";
import { I18nProvider } from "../src/components/context";
import { Layout } from "../src/layouts/Layout";
import { AuthProvider } from "../src/features/auth/AuthProvider";
import { routes } from "../src/routes/routes";
const path = location.hash.slice(1) || "/";
const route = routes.find((r) => r.path === path) ?? routes[routes.length - 1];
createRoot(document.getElementById("root")!).render(<I18nProvider><AuthProvider><Layout path={path}>{route.element}</Layout></AuthProvider></I18nProvider>);
