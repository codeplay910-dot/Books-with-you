import { lazy, Suspense, type ReactNode } from "react";
import { Skeleton } from "../components/ui";
import { AdminGate } from "../pages/admin/AdminGate";
import { BookPage, CategoriesPage, LibraryPage, SavedPage } from "../pages/LibraryPages";
import { AccountPage } from "../pages/AccountPage";
import { LegalPage } from "../pages/LegalPage";
import { ContactPage, HomePage, PlaceholderPage } from "../pages/Pages";

const AdminHome = lazy(() => import("../pages/admin/AdminHome").then((m) => ({ default: m.AdminHome })));
const AdminManage = lazy(() => import("../pages/admin/AdminManage").then((m) => ({ default: m.AdminManage })));
const BookEditor = lazy(() => import("../pages/admin/BookEditor").then((m) => ({ default: m.BookEditor })));
const ReaderPage = lazy(() => import("../pages/ReaderPage").then((m) => ({ default: m.ReaderPage })));
const later = (page: ReactNode) => <Suspense fallback={<Skeleton className="h-64 w-full" />}>{page}</Suspense>;

export const routes = [
  { path: "/", element: <HomePage /> },
  { path: "/library", element: <LibraryPage /> },
  { path: "/categories", element: <CategoriesPage /> },
  { path: "/saved", element: <SavedPage /> },
  { path: "/books/:slug/read/:editionId", element: later(<ReaderPage />) },
  { path: "/books/:slug", element: <BookPage /> },
  { path: "/account", element: <AccountPage /> },
  { path: "/about", element: <LegalPage title="nav.about" paragraphs={["about.1", "about.2", "about.3"]} version={false} /> },
  { path: "/privacy", element: <LegalPage title="footer.privacy" paragraphs={["privacy.data", "privacy.stored", "privacy.visible", "privacy.rights"]} /> },
  { path: "/terms", element: <LegalPage title="footer.terms" paragraphs={["terms.use", "terms.conduct"]} /> },
  { path: "/contact", element: <ContactPage /> },
  { path: "/admin", element: <AdminGate>{later(<AdminHome />)}</AdminGate> },
  { path: "/admin/manage", element: <AdminGate>{later(<AdminManage />)}</AdminGate> },
  { path: "/admin/books/new", element: <AdminGate>{later(<BookEditor />)}</AdminGate> },
  { path: "/admin/books/:id", element: <AdminGate>{later(<BookEditor />)}</AdminGate> },
  { path: "*", element: <PlaceholderPage title="nav.home" message="common.notFound" /> },
];
