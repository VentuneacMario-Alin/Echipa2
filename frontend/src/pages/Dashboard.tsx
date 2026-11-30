import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, apiPaginated } from "../api.ts";
import { useAuth } from "../AuthContext.tsx";
import CategoryDialog from "../components/CategoryDialog.tsx";
import Navbar from "../components/Navbar.tsx";
import { getResourceImageUrl } from "../resourceMeta.ts";
import type { Category, Resource, ResourceStatus } from "../types";

export default function Dashboard() {
  const { isEditor } = useAuth();
  const navigate = useNavigate();

  const [categories, setCategories] = useState<Category[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [recentResources, setRecentResources] = useState<Resource[]>([]);
  const [categoryCounts, setCategoryCounts] = useState<Map<number, number>>(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [categoryOpen, setCategoryOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedTag, setSelectedTag] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<"" | ResourceStatus>("");

  const showToast = useCallback((message: string) => {
    setToast(message);
    setTimeout(() => setToast(""), 2800);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [cats, tagList, recent] = await Promise.all([
        api<Category[]>("/resources/catalog/categories"),
        api<string[]>("/resources/catalog/tags"),
        api<Resource[]>("/resources?sort=created_at&order=desc&limit=4"),
      ]);
      const categoryList = cats || [];
      const rootCategories = categoryList.filter((item) => item.parent_id === null);
      const visibleCategories = (rootCategories.length > 0 ? rootCategories : categoryList).slice(0, 8);
      const counts = await Promise.all(
        visibleCategories.map(async (category) => {
          const query = new URLSearchParams({ category_id: String(category.id), limit: "1" });
          const result = await apiPaginated<Resource>(`/resources?${query.toString()}`);
          return [category.id, result.total] as const;
        })
      );
      setCategories(categoryList);
      setTags(tagList || []);
      setRecentResources(recent || []);
      setCategoryCounts(new Map(counts));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Nu am putut încărca datele bibliotecii.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const rootCategories = useMemo(
    () => categories.filter((item) => item.parent_id === null),
    [categories]
  );

  const visibleCategories = rootCategories.length > 0 ? rootCategories.slice(0, 8) : categories.slice(0, 8);

  function goToResources(overrides?: { q?: string; category_id?: string; tag?: string; status?: string }) {
    const params = new URLSearchParams();
    const q = overrides?.q ?? searchQuery;
    const cat = overrides?.category_id ?? selectedCategory;
    const tag = overrides?.tag ?? selectedTag;
    const status = overrides?.status ?? selectedStatus;
    if (q.trim()) params.set("q", q.trim());
    if (cat) params.set("category_id", cat);
    if (tag) params.set("tag", tag);
    if (status) params.set("status", status);
    const query = params.toString();
    navigate(query ? `/resources?${query}` : "/resources");
  }

  function handleSearchSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    goToResources();
  }

  return (
    <div className="page-shell">
      <Navbar />

      <main className="page-container">
        <section className="hero-panel" aria-label="Căutare rapidă resurse">
          <h1>Resursele de cercetare, într-un singur loc</h1>
          <p className="hero-subtitle">Caută, consultă și actualizează resursele echipei.</p>

          <form className="hero-search-row" onSubmit={handleSearchSubmit}>
            <input
              className="input-control"
              type="search"
              placeholder="Caută după nume, categorie, etichetă..."
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
            />
            <button className="btn btn-primary" type="submit">
              Caută
            </button>
          </form>

          <div className="hero-bottom-bar">
            <div className="quick-searches">
              <span>Căutări rapide:</span>
              {visibleCategories.slice(0, 2).map((category) => (
                <button
                  key={category.id}
                  type="button"
                  className="quick-chip"
                  onClick={() => goToResources({ q: "", category_id: String(category.id), tag: "", status: "" })}
                >
                  {category.name}
                </button>
              ))}
              {tags.slice(0, 2).map((tag) => (
                <button
                  key={tag}
                  type="button"
                  className="quick-chip"
                  onClick={() => goToResources({ q: "", category_id: "", tag, status: "" })}
                >
                  {tag}
                </button>
              ))}
              {visibleCategories.length === 0 && tags.length === 0 && (
                <button type="button" className="quick-chip" onClick={() => goToResources({ status: "disponibil" })}>
                  Disponibile
                </button>
              )}
            </div>

            <div className="hero-filters">
              <select
                aria-label="Filtrează după categorie"
                className="filter-select-pill"
                value={selectedCategory}
                onChange={(event) => {
                  const value = event.target.value;
                  setSelectedCategory(value);
                  goToResources({ category_id: value });
                }}
              >
                <option value="">Categorie: Toate</option>
                {categories.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filtrează după etichetă"
                className="filter-select-pill"
                value={selectedTag}
                onChange={(event) => {
                  const value = event.target.value;
                  setSelectedTag(value);
                  goToResources({ tag: value });
                }}
              >
                <option value="">Etichetă</option>
                {tags.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filtrează după disponibilitate"
                className="filter-select-pill"
                value={selectedStatus}
                onChange={(event) => {
                  const value = event.target.value as "" | ResourceStatus;
                  setSelectedStatus(value);
                  goToResources({ status: value });
                }}
              >
                <option value="">Disponibilitate</option>
                <option value="disponibil">Disponibil</option>
                <option value="in_utilizare">În utilizare</option>
                <option value="mentenanta">În mentenanță</option>
                <option value="retras">Retras</option>
              </select>
            </div>
          </div>
        </section>

        {error && (
          <div className="alert-banner is-error" role="alert">
            {error}
          </div>
        )}

        <section aria-label="Categorii">
          <div className="section-header-row">
            <h2 className="section-heading">Categorii</h2>
            {isEditor && (
              <button className="btn btn-secondary btn-sm" type="button" onClick={() => setCategoryOpen(true)}>
                + Categorie nouă
              </button>
            )}
          </div>

          {loading ? (
            <div className="empty-card">Se încarcă categoriile…</div>
          ) : visibleCategories.length === 0 ? (
            <div className="empty-card">
              <h3>Nicio categorie încă</h3>
              <p>Adaugă o categorie pentru a organiza resursele echipei.</p>
            </div>
          ) : (
            <div className="categories-grid">
              {visibleCategories.map((category) => {
                const count = categoryCounts.get(category.id) || 0;
                return (
                  <button
                    key={category.id}
                    type="button"
                    className="category-card"
                    onClick={() => navigate(`/resources?category_id=${category.id}`)}
                  >
                    <span className="placeholder-box category-card-icon" aria-hidden="true"></span>
                    <strong>{category.name}</strong>
                    <span>
                      {count} {count === 1 ? "resursă" : "resurse"}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section className="home-lower-grid">
          <div>
            <div className="section-header-row">
              <h2 className="section-heading">Adăugate recent</h2>
              <Link className="section-link" to="/resources">
                Vezi toate resursele →
              </Link>
            </div>

            {loading ? (
              <div className="empty-card">Se încarcă resursele recente…</div>
            ) : recentResources.length === 0 ? (
              <div className="empty-card">
                <h3>Biblioteca este goală</h3>
                <p>Nu există resurse înregistrate momentan.</p>
                {isEditor && (
                  <Link className="btn btn-primary btn-sm" to="/resources/new">
                    + Adaugă prima resursă
                  </Link>
                )}
              </div>
            ) : (
              <div className="recent-list-card">
                {recentResources.map((resource) => {
                  const imgUrl = getResourceImageUrl(resource);
                  return (
                    <Link key={resource.id} className="recent-row" to={`/resources/${resource.id}`}>
                      <span className="placeholder-box recent-thumb" aria-hidden="true">
                        {imgUrl ? <img src={imgUrl} alt="" /> : null}
                      </span>
                      <span className="recent-meta">
                        <strong>{resource.name}</strong>
                        <span className="recent-subline">
                          {resource.description || resource.location || resource.type_name || "Fără descriere"}
                        </span>
                      </span>
                      <span className="pill-chip">{resource.category_name || resource.type_name}</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <div className="section-header-row">
              <h2 className="section-heading">Acțiuni rapide</h2>
            </div>
            <div className="quick-actions-stack">
              {isEditor && (
                <Link className="action-card" to="/resources/new">
                  <strong>+ Adaugă resursă</strong>
                  <span>Înregistrează o resursă nouă.</span>
                </Link>
              )}
              <Link className="action-card" to="/resources">
                <strong>Toate resursele</strong>
                <span>Listă cu căutare și filtre.</span>
              </Link>
            </div>
          </div>
        </section>
      </main>

      {categoryOpen && (
        <CategoryDialog
          categories={categories}
          onClose={() => setCategoryOpen(false)}
          onSaved={(message) => {
            setCategoryOpen(false);
            showToast(message);
            loadData();
          }}
        />
      )}

      <div className={`toast${toast ? " is-visible" : ""}`} role="status" aria-live="polite">
        {toast}
      </div>
    </div>
  );
}
