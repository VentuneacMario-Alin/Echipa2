describe("Autentificare", () => {
  it("permite conectarea și afișează dashboard-ul", () => {
    cy.intercept("POST", "**/auth/login", {
      statusCode: 200,
      body: {
        id: 1,
        name: "Utilizator Test",
        email: "test@example.com",
        role: "client",
        is_active: true,
      },
    }).as("login");
    cy.intercept("GET", "**/resources/catalog/categories", []);
    cy.intercept("GET", "**/resources/catalog/tags", []);
    cy.intercept(
      { method: "GET", pathname: "/resources" },
      { statusCode: 200, headers: { "x-total-count": "0" }, body: [] }
    );

    cy.visit("/login");
    cy.get('input[type="email"]').type("test@example.com");
    cy.get('input[type="password"]').type("parola-test");
    cy.get('button[type="submit"]').click();

    cy.wait("@login").its("request.body").should("deep.equal", {
      email: "test@example.com",
      password: "parola-test",
    });
    cy.location("pathname").should("equal", "/dashboard");
    cy.contains("h1", "Resursele de cercetare, într-un singur loc").should("be.visible");
    cy.contains(".nav-user-name", "Utilizator Test").should("be.visible");
  });
});
