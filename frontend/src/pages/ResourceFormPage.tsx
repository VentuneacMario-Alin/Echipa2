import { useEffect, useState, type FormEvent, type KeyboardEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api.ts";
import Navbar from "../components/Navbar.tsx";
import { getResourceImageUrl } from "../resourceMeta.ts";
import type { Attachment, Category, Resource, ResourcePayload, ResourceStatus, ResourceType } from "../types";

export default function ResourceFormPage() {
  const { id } = useParams<{ id: string }>();
  const isEditing = Boolean(id);
  const navigate = useNavigate();

  const [categories, setCategories] = useState<Category[]>([]);
  const [types, setTypes] = useState<ResourceType[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [name, setName] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [typeId, setTypeId] = useState("");
  const [tags, setTags] = useState<string[]>([]);
  const [tagDraft, setTagDraft] = useState("");
  const [location, setLocation] = useState("");
  const [identifier, setIdentifier] = useState("");
  const [acquiredOn, setAcquiredOn] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [existingAttachments, setExistingAttachments] = useState<Attachment[]>([]);
  const [status, setStatus] = useState<ResourceStatus>("disponibil");

  useEffect(() => {
    let active = true;
    async function loadInitial() {
      setLoading(true);
      setError("");
      try {
        const [cats, tps, existing] = await Promise.all([
          api<Category[]>("/resources/catalog/categories"),
          api<ResourceType[]>("/resources/catalog/types"),
          id ? api<Resource>(`/resources/${id}`) : Promise.resolve(null),
        ]);
        if (!active) return;
        setCategories(cats || []);
        setTypes(tps || []);
        if (existing) {
          setName(existing.name);
          setCategoryId(existing.category_id ? String(existing.category_id) : "");
          setTypeId(String(existing.type_id));
          setTags(existing.tags || []);
          setLocation(existing.location || "");
          setIdentifier(existing.identifier || "");
          setAcquiredOn(existing.acquired_on || "");
          setDescription(existing.description || "");
          setStatus(existing.status);
          const detectedImg = getResourceImageUrl(existing);
          setImageUrl(detectedImg || "");
          setExistingAttachments(
            (existing.attachments || []).filter((item) => item.title !== "__image__" && item.url !== detectedImg)
          );
        } else if (tps?.length) {
          setTypeId(String(tps[0].id));
        }
      } catch (failure) {
        if (active) {
          setError(failure instanceof Error ? failure.message : "Nu am putut încărca formularul.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    loadInitial();
    return () => {
      active = false;
    };
  }, [id]);

  function addTag() {
    const clean = tagDraft.trim();
    if (!clean) return;
    if (!tags.some((item) => item.toLowerCase() === clean.toLowerCase())) {
      setTags((prev) => [...prev, clean]);
    }
    setTagDraft("");
  }

  function handleTagKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      addTag();
    }
  }

  function removeTag(target: string) {
    setTags((prev) => prev.filter((item) => item !== target));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const trimmedImage = imageUrl.trim();
    if (trimmedImage && !/^https?:\/\//i.test(trimmedImage)) {
      setError("URL-ul imaginii trebuie să înceapă cu http:// sau https://.");
      return;
    }

    const attachmentsPayload: Attachment[] = existingAttachments.map((item) => ({
      kind: item.kind,
      title: item.title ?? null,
      url: item.url ?? null,
      storage_path: item.storage_path ?? null,
      file_name: item.file_name ?? null,
      mime_type: item.mime_type ?? null,
      size_bytes: item.size_bytes ?? null,
    }));

    if (trimmedImage) {
      attachmentsPayload.unshift({
        kind: "link",
        title: "__image__",
        url: trimmedImage,
      });
    }

    const pendingTag = tagDraft.trim();
    const finalTags =
      pendingTag && !tags.some((item) => item.toLowerCase() === pendingTag.toLowerCase())
        ? [...tags, pendingTag]
        : tags;

    const payload: ResourcePayload = {
      name: name.trim(),
      description: description.trim() || null,
      type_id: Number(typeId),
      category_id: Number(categoryId) || null,
      status,
      location: location.trim() || null,
      identifier: identifier.trim() || null,
      acquired_on: acquiredOn || null,
      tags: finalTags,
      attachments: attachmentsPayload,
    };

    setBusy(true);
    try {
      const saved = await api<Resource>(isEditing ? `/resources/${id}` : "/resources", {
        method: isEditing ? "PATCH" : "POST",
        body: JSON.stringify(payload),
      });
      navigate(`/resources/${saved.id}`, { replace: true });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Resursa nu a putut fi salvată.");
      setBusy(false);
    }
  }

  const validPreviewUrl = /^https?:\/\//i.test(imageUrl.trim()) ? imageUrl.trim() : null;

  return (
    <div className="page-shell">
      <Navbar />

      <main className="page-container">
        <Link className="back-link" to={isEditing && id ? `/resources/${id}` : "/resources"}>
          ‹ Înapoi
        </Link>

        <h1 className="page-title-lg">{isEditing ? "Editează resursa" : "Adaugă resursă"}</h1>

        {loading ? (
          <div className="empty-card">Se încarcă formularul…</div>
        ) : (
          <form className="form-page-grid" onSubmit={handleSubmit}>
            <div className="form-stack">
              <label className="field-label">
                <span>
                  Nume resursă <b>*</b>
                </span>
                <input
                  className="input-control"
                  required
                  maxLength={200}
                  placeholder="Introdu numele"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </label>

              <div className="form-two-col">
                <label className="field-label">
                  <span>Categorie</span>
                  <select
                    className="select-control"
                    value={categoryId}
                    onChange={(event) => setCategoryId(event.target.value)}
                  >
                    <option value="">Alege categoria</option>
                    {categories.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="field-label">
                  <span>
                    Tip de resursă <b>*</b>
                  </span>
                  <select
                    className="select-control"
                    required
                    value={typeId}
                    onChange={(event) => setTypeId(event.target.value)}
                  >
                    <option value="">Alege tipul</option>
                    {types.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="field-label">
                <span>Etichete</span>
                <div className="tags-editor">
                  {tags.map((tag) => (
                    <span key={tag} className="tag-removable">
                      {tag}
                      <button type="button" aria-label={`Elimină ${tag}`} onClick={() => removeTag(tag)}>
                        ×
                      </button>
                    </span>
                  ))}
                  <input
                    className="tag-inline-input"
                    placeholder="Adaugă etichetă..."
                    value={tagDraft}
                    onChange={(event) => setTagDraft(event.target.value)}
                    onKeyDown={handleTagKeyDown}
                  />
                  <button className="tag-add-btn" type="button" onClick={addTag} title="Adaugă etichetă">
                    +
                  </button>
                </div>
              </div>

              <label className="field-label">
                <span>Locație</span>
                <input
                  className="input-control"
                  maxLength={200}
                  placeholder="Laborator, sală, server..."
                  value={location}
                  onChange={(event) => setLocation(event.target.value)}
                />
              </label>

              <div className="form-two-col">
                <label className="field-label">
                  <span>Identificator</span>
                  <input
                    className="input-control"
                    maxLength={100}
                    placeholder="Nr. inventar, DOI, ISBN..."
                    value={identifier}
                    onChange={(event) => setIdentifier(event.target.value)}
                  />
                </label>

                <label className="field-label">
                  <span>Data achiziției</span>
                  <input
                    className="input-control"
                    type="date"
                    value={acquiredOn}
                    onChange={(event) => setAcquiredOn(event.target.value)}
                  />
                </label>
              </div>

              <label className="field-label">
                <span>Descriere</span>
                <textarea
                  className="textarea-control"
                  rows={4}
                  placeholder="Descriere resursă"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                />
              </label>

              {error && (
                <p className="form-error" role="alert">
                  {error}
                </p>
              )}

              <div className="form-actions-bar">
                <button
                  className="btn btn-secondary"
                  type="button"
                  onClick={() => navigate(isEditing && id ? `/resources/${id}` : "/resources")}
                >
                  Anulează
                </button>
                <button className="btn btn-primary" type="submit" disabled={busy}>
                  {busy ? "Se salvează…" : isEditing ? "Salvează modificările" : "Salvează resursa"}
                </button>
              </div>
            </div>

            <div className="image-upload-card">
              <div className="placeholder-box image-dropzone">
                {validPreviewUrl ? (
                  <img src={validPreviewUrl} alt="Previzualizare resursă" />
                ) : (
                  <span>Încarcă imagine (URL imagine opțional)</span>
                )}
              </div>

              <label className="field-label">
                <span>URL imagine (opțional)</span>
                <input
                  className="input-control"
                  type="url"
                  placeholder="https://exemplu.ro/imagine.jpg"
                  value={imageUrl}
                  onChange={(event) => setImageUrl(event.target.value)}
                />
              </label>

              <div className="field-label">
                <span>Disponibil pentru rezervare</span>
                <div className="availability-toggle-group">
                  <label className="availability-radio">
                    <input
                      type="radio"
                      name="availability"
                      checked={status === "disponibil"}
                      onChange={() => setStatus("disponibil")}
                    />
                    <span>Da (Disponibil)</span>
                  </label>
                  <label className="availability-radio">
                    <input
                      type="radio"
                      name="availability"
                      checked={status !== "disponibil"}
                      onChange={() => setStatus(status === "disponibil" ? "in_utilizare" : status)}
                    />
                    <span>Nu (Status personalizat)</span>
                  </label>
                </div>
              </div>

              {status !== "disponibil" && (
                <label className="field-label">
                  <span>Status curent</span>
                  <select
                    className="select-control"
                    value={status}
                    onChange={(event) => setStatus(event.target.value as ResourceStatus)}
                  >
                    <option value="in_utilizare">În utilizare</option>
                    <option value="mentenanta">În mentenanță</option>
                    <option value="retras">Retras</option>
                  </select>
                </label>
              )}
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
