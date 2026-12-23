import { AccountPage } from "../pages/AccountPage";
import { LegalPage } from "../pages/LegalPage";
import { HomePage, PlaceholderPage } from "../pages/Pages";

export const routes = [
  { path: "/", element: <HomePage /> },
  { path: "/library", element: <PlaceholderPage title="nav.library" message="library.empty" /> },
  { path: "/categories", element: <PlaceholderPage title="nav.categories" /> },
  { path: "/account", element: <AccountPage /> },
  { path: "/about", element: <PlaceholderPage title="nav.about" /> },
  { path: "/privacy", element: <LegalPage title="footer.privacy" paragraphs={["privacy.data", "privacy.stored", "privacy.visible", "privacy.rights"]} /> },
  { path: "/terms", element: <LegalPage title="footer.terms" paragraphs={["terms.use", "terms.conduct"]} /> },
  { path: "/contact", element: <PlaceholderPage title="footer.contact" /> },
  { path: "*", element: <PlaceholderPage title="nav.home" message="common.notFound" /> },
];
