import { useState, type ChangeEvent, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../AuthContext.tsx";
import AuthLayout from "../components/AuthLayout.tsx";

interface RegisterFormState {
  name: string;
  email: string;
  password: string;
  confirm: string;
}

export default function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState<RegisterFormState>({ name: "", email: "", password: "", confirm: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const update = (field: keyof RegisterFormState) => (event: ChangeEvent<HTMLInputElement>) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
  };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    if (form.password.length < 8) {
      setError("Parola trebuie să aibă cel puțin 8 caractere.");
      return;
    }
    if (form.password !== form.confirm) {
      setError("Parolele nu coincid.");
      return;
    }

    setBusy(true);
    try {
      await register(form.name, form.email, form.password);
      navigate("/dashboard", { replace: true });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Înregistrarea a eșuat.");
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="CONT NOU"
      title="Înregistrare"
      intro="Creează un cont pentru a consulta și rezerva resursele echipei."
      footer={
        <>
          Ai deja cont? <Link to="/login">Conectează-te</Link>
        </>
      }
    >
      <form className="auth-form" onSubmit={submit}>
        <label className="field-label">
          <span>Nume</span>
          <input
            className="input-control"
            required
            maxLength={120}
            autoComplete="name"
            placeholder="Nume și prenume"
            value={form.name}
            onChange={update("name")}
          />
        </label>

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
          <span>Parolă (minim 8 caractere)</span>
          <input
            className="input-control"
            type="password"
            required
            minLength={8}
            autoComplete="new-password"
            placeholder="Minim 8 caractere"
            value={form.password}
            onChange={update("password")}
          />
        </label>

        <label className="field-label">
          <span>Confirmă parola</span>
          <input
            className="input-control"
            type="password"
            required
            autoComplete="new-password"
            placeholder="Repetă parola"
            value={form.confirm}
            onChange={update("confirm")}
          />
        </label>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <button className="btn btn-primary auth-submit" type="submit" disabled={busy}>
          {busy ? "Se creează contul…" : "Creează cont"}
        </button>
      </form>
    </AuthLayout>
  );
}
