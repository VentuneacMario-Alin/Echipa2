import { useState, type ChangeEvent, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext.tsx";
import AuthLayout from "../components/AuthLayout.tsx";

interface LoginFormState {
  email: string;
  password: string;
}

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState<LoginFormState>({ email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const update = (field: keyof LoginFormState) => (event: ChangeEvent<HTMLInputElement>) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await login(form.email, form.password);
      navigate("/dashboard", { replace: true });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Autentificarea a eșuat.");
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="ACCES CONT"
      title="Conectare"
      intro="Introdu datele contului pentru a accesa biblioteca de resurse."
      footer={
        <>
          Nu ai cont? <Link to="/register">Creează un cont</Link>
        </>
      }
    >
      <form className="auth-form" onSubmit={submit}>
        <label className="field-label">
          <span>E-mail</span>
          <input
            className="input-control"
            type="email"
            required
            autoComplete="username"
            placeholder="nume@exemplu.ro"
            value={form.email}
            onChange={update("email")}
          />
        </label>

        <label className="field-label">
          <span>Parolă</span>
          <input
            className="input-control"
            type="password"
            required
            autoComplete="current-password"
            placeholder="Introdu parola"
            value={form.password}
            onChange={update("password")}
          />
        </label>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <button className="btn btn-primary auth-submit" type="submit" disabled={busy}>
          {busy ? "Se conectează…" : "Conectare"}
        </button>
      </form>
    </AuthLayout>
  );
}
