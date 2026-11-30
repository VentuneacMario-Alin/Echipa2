import type { ReactNode } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { useAuth } from "./AuthContext.tsx";
import Dashboard from "./pages/Dashboard.tsx";
import Login from "./pages/Login.tsx";
import Register from "./pages/Register.tsx";
import ResourceDetail from "./pages/ResourceDetail.tsx";
import ResourceFormPage from "./pages/ResourceFormPage.tsx";
import Resources from "./pages/Resources.tsx";

function Protected({ children }: { children: ReactNode }) {
  const { user, checking } = useAuth();
  if (checking) return null;
  return user ? <>{children}</> : <Navigate to="/login" replace />;
}

function EditorOnly({ children }: { children: ReactNode }) {
  const { user, checking, isEditor } = useAuth();
  if (checking) return null;
  if (!user) return <Navigate to="/login" replace />;
  return isEditor ? <>{children}</> : <Navigate to="/resources" replace />;
}

function GuestOnly({ children }: { children: ReactNode }) {
  const { user, checking } = useAuth();
  if (checking) return null;
  return user ? <Navigate to="/dashboard" replace /> : <>{children}</>;
}

export default function App() {
  return (
    <Routes>
      <Route
        path="/login"
        element={
          <GuestOnly>
            <Login />
          </GuestOnly>
        }
      />
      <Route
        path="/register"
        element={
          <GuestOnly>
            <Register />
          </GuestOnly>
        }
      />
      <Route
        path="/dashboard"
        element={
          <Protected>
            <Dashboard />
          </Protected>
        }
      />
      <Route
        path="/resources"
        element={
          <Protected>
            <Resources />
          </Protected>
        }
      />
      <Route
        path="/resources/new"
        element={
          <EditorOnly>
            <ResourceFormPage />
          </EditorOnly>
        }
      />
      <Route
        path="/resources/:id"
        element={
          <Protected>
            <ResourceDetail />
          </Protected>
        }
      />
      <Route
        path="/resources/:id/edit"
        element={
          <EditorOnly>
            <ResourceFormPage />
          </EditorOnly>
        }
      />
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
  );
}
