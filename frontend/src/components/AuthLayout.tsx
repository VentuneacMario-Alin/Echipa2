import type { ReactNode } from "react";

interface AuthLayoutProps {
  eyebrow: string;
  title: string;
  intro: string;
  children: ReactNode;
  footer: ReactNode;
}

export default function AuthLayout({ eyebrow, title, intro, children, footer }: AuthLayoutProps) {
  return (
    <div className="auth-shell">
      <header className="auth-topbar">
        <div className="auth-topbar-inner">
          <div className="nav-brand">
            <span className="nav-brand-box" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <rect x="4" y="4" width="7" height="7" rx="1.5" />
                <rect x="13" y="4" width="7" height="7" rx="1.5" />
                <rect x="4" y="13" width="7" height="7" rx="1.5" />
                <rect x="13" y="13" width="7" height="7" rx="1.5" />
              </svg>
            </span>
            <span>Research Resource Manager</span>
          </div>
        </div>
      </header>

      <main className="auth-center">
        <div className="auth-wrapper">
          <aside className="auth-showcase">
            <div>
              <span className="auth-badge">Spațiu centralizat pentru echipă</span>
              <h2>Resursele de cercetare, într-un singur loc</h2>
              <p>
                Consultă disponibilitatea echipamentelor, găsește rapid materiale pe categorii și etichete și
                rezervă resursele de care ai nevoie.
              </p>
            </div>

            <div className="auth-highlights">
              <div className="auth-highlight-item">
                <span className="auth-highlight-dot" aria-hidden="true"></span>
                <span>Căutare rapidă după nume, categorie și etichete</span>
              </div>
              <div className="auth-highlight-item">
                <span className="auth-highlight-dot" aria-hidden="true"></span>
                <span>Rezervare directă cu verificare de suprapuneri</span>
              </div>
              <div className="auth-highlight-item">
                <span className="auth-highlight-dot" aria-hidden="true"></span>
                <span>Administrare clară pe roluri (cititor, editor, admin)</span>
              </div>
            </div>
          </aside>

          <section className="auth-panel">
            <p className="dialog-eyebrow">{eyebrow}</p>
            <h1>{title}</h1>
            <p className="auth-intro">{intro}</p>
            {children}
            <p className="auth-footer">{footer}</p>
          </section>
        </div>
      </main>
    </div>
  );
}
