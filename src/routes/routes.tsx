import { AdminGate } from "../pages/admin/AdminGate";
import { AdminHome } from "../pages/admin/AdminHome";
import { BookEditor } from "../pages/admin/BookEditor";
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
  { path: "/admin", element: <AdminGate><AdminHome /></AdminGate> },
  { path: "/admin/books/new", element: <AdminGate><BookEditor /></AdminGate> },
  { path: "/admin/books/:id", element: <AdminGate><BookEditor /></AdminGate> },
  { path: "*", element: <PlaceholderPage title="nav.home" message="common.notFound" /> },
];
