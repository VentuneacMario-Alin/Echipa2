import { useState, type ChangeEvent, type FormEvent } from "react";
import { api } from "../api.ts";
import type { Category } from "../types";
import Modal, { CloseIcon } from "./Modal.tsx";

interface CategoryDialogProps {
  categories: Category[];
  onClose: () => void;
  onSaved: (message: string) => void;
}

interface CategoryFormState {
  name: string;
  parent_id: string;
  description: string;
}

export default function CategoryDialog({ categories, onClose, onSaved }: CategoryDialogProps) {
  const [values, setValues] = useState<CategoryFormState>({ name: "", parent_id: "", description: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const set =
    (field: keyof CategoryFormState) =>
    (event: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      setValues((current) => ({ ...current, [field]: event.target.value }));
    };

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api<Category>("/resources/catalog/categories", {
        method: "POST",
        body: JSON.stringify({
          name: values.name.trim(),
          parent_id: Number(values.parent_id) || null,
          description: values.description.trim() || null,
        }),
      });
      onSaved("Categoria a fost adăugată.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Nu am putut salva categoria.");
      setBusy(false);
    }
  }

  return (
    <Modal labelledBy="category-title" onClose={onClose}>
      <form className="dialog-form" onSubmit={submit}>
        <div className="dialog-heading">
          <div>
            <p className="dialog-eyebrow">Organizare</p>
            <h2 id="category-title">Categorie nouă</h2>
          </div>
          <button className="icon-btn" type="button" aria-label="Închide" onClick={onClose}>
            <CloseIcon />
          </button>
        </div>

        <div className="form-stack">
          <label className="field-label">
            <span>
              Denumire <b>*</b>
            </span>
            <input
              className="input-control"
              required
              maxLength={100}
              placeholder="Ex. Genetică"
              value={values.name}
              onChange={set("name")}
            />
          </label>

          <label className="field-label">
            <span>Categorie părinte</span>
            <select className="select-control" value={values.parent_id} onChange={set("parent_id")}>
              <option value="">Categorie principală</option>
              {categories.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>

          <label className="field-label">
            <span>Descriere</span>
            <textarea
              className="textarea-control"
              rows={3}
              placeholder="Scurtă descriere a categoriei."
              value={values.description}
              onChange={set("description")}
            />
          </label>
        </div>

        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}

        <div className="dialog-actions">
          <button className="btn btn-secondary" type="button" onClick={onClose}>
            Anulează
          </button>
          <button className="btn btn-primary" type="submit" disabled={busy}>
            Salvează categoria
          </button>
        </div>
      </form>
    </Modal>
  );
}
