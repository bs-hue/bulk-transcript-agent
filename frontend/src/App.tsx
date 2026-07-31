import { Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "@/components/Layout";
import { Spinner } from "@/components/shared";
import { useAuth } from "@/lib/auth";
import { LibraryPage } from "@/pages/LibraryPage";
import { LoginPage } from "@/pages/LoginPage";
import { SearchPage } from "@/pages/SearchPage";
import { SubmitPage } from "@/pages/SubmitPage";
import { UsersPage } from "@/pages/UsersPage";
import { VideoPage } from "@/pages/VideoPage";

function RequireAuth({ children, adminOnly = false }: {
  children: React.ReactNode;
  adminOnly?: boolean;
}) {
  const { user, loading } = useAuth();

  // Wait for the stored token to be checked, so an already-signed-in user is
  // never bounced to the login screen on a page refresh.
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Spinner label="Loading…" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (adminOnly && user.role !== "admin") return <Navigate to="/" replace />;
  return <>{children}</>;
}

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />

      <Route
        element={
          <RequireAuth>
            <Layout />
          </RequireAuth>
        }
      >
        <Route index element={<SubmitPage />} />
        <Route path="library" element={<LibraryPage />} />
        <Route path="library/:videoId" element={<VideoPage />} />
        <Route path="search" element={<SearchPage />} />
        <Route
          path="users"
          element={
            <RequireAuth adminOnly>
              <UsersPage />
            </RequireAuth>
          }
        />
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
