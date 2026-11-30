import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api, apiPaginated } from "../api.ts";
import { useAuth } from "../AuthContext.tsx";
import Navbar from "../components/Navbar.tsx";
import { formatStatus, getResourceImageUrl } from "../resourceMeta.ts";
import type { Category, Resource, ResourceType } from "../types";

const PAGE_SIZE = 8;

type SortOption = "updated_at:desc" | "created_at:desc" | "name:asc" | "name:desc";

export default function Resources() {
  const { isEditor } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const qParam = searchParams.get("q") || "";
  const categoryParam = searchParams.get("category_id") || "";
  const typeParam = searchParams.get("type_id") || "";
  const tagParam = searchParams.get("tag") || "";
  const statusParam = searchParams.get("status") || "";
  const sortParam = (searchParams.get("sort") as SortOption) || "updated_at:desc";
  const pageParam = Math.max(1, Number(searchParams.get("page") || "1") || 1);

  const [searchInput, setSearchInput] = useState(qParam);
  const [categories, setCategories] = useState<Category[]>([]);
  const [types, setTypes] = useState<ResourceType[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [resources, setResources] = useState<Resource[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setSearchInput(qParam);
  }, [qParam]);

  useEffect(() => {
    Promise.all([
      api<Category[]>("/resources/catalog/categories"),
      api<ResourceType[]>("/resources/catalog/types"),
      api<string[]>("/resources/catalog/tags"),
    ])
      .then(([cats, tps, tagList]) => {
        setCategories(cats || []);
        setTypes(tps || []);
        setTags(tagList || []);
      })
      .catch(() => {
        // Erorile de listare resurse sunt afisate separat in pagina.
      });
  }, []);

  const loadResources = useCallback(async () => {
    setLoading(true);
    setError("");
    const [sortField, sortOrder] = sortParam.split(":");
    const query = new URLSearchParams({
      skip: String((pageParam - 1) * PAGE_SIZE),
      limit: String(PAGE_SIZE),
      sort: sortField || "updated_at",
      order: sortOrder || "desc",
    });
    if (qParam.trim()) query.set("q", qParam.trim());
    if (categoryParam) query.set("category_id", categoryParam);
    if (typeParam) query.set("type_id", typeParam);
    if (tagParam) query.set("tag", tagParam);
    if (statusParam) query.set("status", statusParam);

    try {
      const result = await apiPaginated<Resource>(`/resources?${query.toString()}`);
      setResources(result.items);
      setTotal(result.total);
    } catch (failure) {
      setResources([]);
      setTotal(0);
      setError(failure instanceof Error ? failure.message : "Nu am putut încărca resursele.");
    } finally {
      setLoading(false);
    }
  }, [qParam, categoryParam, typeParam, tagParam, statusParam, sortParam, pageParam]);

  useEffect(() => {
    loadResources();
  }, [loadResources]);

  function updateParam(updates: Record<string, string>) {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(updates)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    if (!("page" in updates)) next.delete("page");
    setSearchParams(next);
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    updateParam({ q: searchInput.trim() });
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const hasFilters = Boolean(qParam || categoryParam || typeParam || tagParam || statusParam);

  return (
    <div className="page-shell">
      <Navbar />

      <main className="page-container">
        <h1 className="page-title-lg">Resurse</h1>

        <form className="resources-search-row" onSubmit={handleSearch}>
          <input
            className="input-control"
            type="search"
            placeholder="Caută după nume, categorie, etichetă..."
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
          <button className="btn btn-primary" type="submit">
            Caută
          </button>
        </form>

        <div className="resources-filter-bar">
          <div className="resources-filter-group">
            <select
              aria-label="Categorie"
              className="filter-select-pill"
              value={categoryParam}
              onChange={(event) => updateParam({ category_id: event.target.value })}
            >
              <option value="">Categorie: Toate</option>
              {categories.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>

            <select
              aria-label="Etichetă"
              className="filter-select-pill"
              value={tagParam}
              onChange={(event) => updateParam({ tag: event.target.value })}
            >
              <option value="">Etichetă</option>
              {tags.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>

            <select
              aria-label="Disponibilitate"
              className="filter-select-pill"
              value={statusParam}
              onChange={(event) => updateParam({ status: event.target.value })}
            >
              <option value="">Disponibilitate</option>
              <option value="disponibil">Disponibil</option>
              <option value="in_utilizare">În utilizare</option>
              <option value="mentenanta">În mentenanță</option>
              <option value="retras">Retras</option>
            </select>

            <select
              aria-label="Tip resursă"
              className="filter-select-pill"
              value={typeParam}
              onChange={(event) => updateParam({ type_id: event.target.value })}
            >
              <option value="">Tip: Toate</option>
              {types.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>

            {hasFilters && (
              <button
                className="btn btn-quiet btn-sm"
                type="button"
                onClick={() => {
                  setSearchInput("");
                  setSearchParams(new URLSearchParams());
                }}
              >
                Resetează
              </button>
            )}
          </div>

          <select
            aria-label="Sortează"
            className="filter-select-pill"
            value={sortParam}
            onChange={(event) => updateParam({ sort: event.target.value })}
          >
            <option value="updated_at:desc">Sortează: Actualizate recent</option>
            <option value="created_at:desc">Adăugate recent</option>
            <option value="name:asc">Nume (A–Z)</option>
            <option value="name:desc">Nume (Z–A)</option>
          </select>
        </div>

        {error && (
          <div className="alert-banner is-error" role="alert">
            {error}
          </div>
        )}

        {loading ? (
          <div className="empty-card">Se încarcă resursele…</div>
        ) : resources.length === 0 ? (
          <div className="empty-card">
            <h3>{hasFilters ? "Nicio resursă găsită" : "Nu există resurse înregistrate"}</h3>
            <p>
              {hasFilters
                ? "Încearcă alți termeni de căutare sau elimină unul dintre filtre."
                : "Adaugă prima resursă pentru a începe inventarul echipei."}
            </p>
            {!hasFilters && isEditor && (
              <Link className="btn btn-primary btn-sm" to="/resources/new">
                + Adaugă resursă
              </Link>
            )}
          </div>
        ) : (
          <>
            <div className="resources-list">
              {resources.map((resource) => {
                const imgUrl = getResourceImageUrl(resource);
                const canBook = resource.status === "disponibil";
                return (
                  <article key={resource.id} className="resource-list-card">
                    <Link className="placeholder-box resource-list-thumb" to={`/resources/${resource.id}`} aria-hidden="true">
                      {imgUrl ? <img src={imgUrl} alt="" /> : null}
                    </Link>

                    <div className="resource-list-body">
                      <Link className="resource-list-title" to={`/resources/${resource.id}`}>
                        {resource.name}
                      </Link>
                      <p className="resource-list-desc">
                        {resource.description || resource.location || resource.identifier || "Fără descriere"}
                      </p>
                      <div className="resource-list-chips">
                        <span className="pill-chip">{resource.category_name || "Fără categorie"}</span>
                        <span className="pill-chip">{resource.type_name}</span>
                        {resource.tags.slice(0, 3).map((tag) => (
                          <span key={tag} className="pill-chip">
                            {tag}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="resource-list-actions">
                      <span className={`status-text is-${resource.status}`}>{formatStatus(resource.status)}</span>
                      <Link className="btn btn-primary btn-sm" to={`/resources/${resource.id}`}>
                        {canBook ? "Rezervă" : "Detalii"}
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>

            {totalPages > 1 && (
              <nav className="pagination-bar" aria-label="Paginare resurse">
                <button
                  type="button"
                  className="page-btn"
                  disabled={pageParam <= 1}
                  onClick={() => updateParam({ page: String(pageParam - 1) })}
                >
                  ‹
                </button>
                {Array.from({ length: totalPages }, (_, index) => index + 1).map((pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    className={`page-btn${pageNum === pageParam ? " is-active" : ""}`}
                    onClick={() => updateParam({ page: String(pageNum) })}
                  >
                    {pageNum}
                  </button>
                ))}
                <button
                  type="button"
                  className="page-btn"
                  disabled={pageParam >= totalPages}
                  onClick={() => updateParam({ page: String(pageParam + 1) })}
                >
                  ›
                </button>
              </nav>
            )}
          </>
        )}
      </main>
    </div>
  );
}
