import { AdminGate } from "../pages/admin/AdminGate";
import { AdminManage } from "../pages/admin/AdminManage";
import { AdminHome } from "../pages/admin/AdminHome";
import { BookEditor } from "../pages/admin/BookEditor";
import { BookPage, CategoriesPage, LibraryPage, SavedPage } from "../pages/LibraryPages";
import { ReaderPage } from "../pages/ReaderPage";
import { AccountPage } from "../pages/AccountPage";
import { LegalPage } from "../pages/LegalPage";
import { HomePage, PlaceholderPage } from "../pages/Pages";

export const routes = [
  { path: "/", element: <HomePage /> },
  { path: "/library", element: <LibraryPage /> },
  { path: "/categories", element: <CategoriesPage /> },
  { path: "/saved", element: <SavedPage /> },
  { path: "/books/:slug/read/:editionId", element: <ReaderPage /> },
  { path: "/books/:slug", element: <BookPage /> },
  { path: "/account", element: <AccountPage /> },
  { path: "/about", element: <LegalPage title="nav.about" paragraphs={["about.1", "about.2", "about.3"]} version={false} /> },
  { path: "/privacy", element: <LegalPage title="footer.privacy" paragraphs={["privacy.data", "privacy.stored", "privacy.visible", "privacy.rights"]} /> },
  { path: "/terms", element: <LegalPage title="footer.terms" paragraphs={["terms.use", "terms.conduct"]} /> },
  { path: "/contact", element: <PlaceholderPage title="footer.contact" /> },
  { path: "/admin", element: <AdminGate><AdminHome /></AdminGate> },
  { path: "/admin/manage", element: <AdminGate><AdminManage /></AdminGate> },
  { path: "/admin/books/new", element: <AdminGate><BookEditor /></AdminGate> },
  { path: "/admin/books/:id", element: <AdminGate><BookEditor /></AdminGate> },
  { path: "*", element: <PlaceholderPage title="nav.home" message="common.notFound" /> },
];
