const sitePages = [
  ["Home", "index.html", "home"],
  ["Programmes & Courses", "programmes.html", "programmes"],
  ["Certification Schemes", "certification-schemes.html", "certifications"],
  ["Exam Results", "exam-results.html", "results"],
  ["About Us", "about.html", "about"],
  ["Contact Us", "contact.html", "contact"],
  ["Privacy", "privacy.html", "privacy"],
  ["Complaints Policy", "complaints-policy.html", "complaints"],
  ["Terms & Conditions", "terms-and-conditions.html", "terms"],
  ["Admin login", "admin.html", "admin"],
];

const currentPage = document.body.dataset.page;
const header = document.querySelector("[data-site-header]");
const footer = document.querySelector("[data-site-footer]");

if (header) {
  const navLinks = sitePages
    .map(([label, href, key]) => {
      const current = key === currentPage ? ' aria-current="page"' : "";
      return `<a href="${href}"${current}>${label}</a>`;
    })
    .join("");

  header.innerHTML = `
    <a class="brand" href="index.html" aria-label="TWI Trainings home">
      <span class="brand-icon" aria-hidden="true">T</span>
      <span>TWI Trainings</span>
    </a>
    <details class="nav-menu">
      <summary>Menu</summary>
      <nav class="nav-links" aria-label="Main navigation">${navLinks}</nav>
    </details>
  `;
}

if (footer) {
  footer.innerHTML = `
    <p>© <span data-current-year></span> TWI Trainings · Operated from Pakistan</p>
    <nav class="footer-links" aria-label="Policies">
      <a href="privacy.html">Privacy</a>
      <a href="complaints-policy.html">Complaints</a>
      <a href="terms-and-conditions.html">Terms</a>
    </nav>
  `;
  footer.querySelector("[data-current-year]").textContent = new Date().getFullYear();
}

document.addEventListener("click", (event) => {
  const menu = document.querySelector(".nav-menu[open]");
  if (menu && !menu.contains(event.target)) {
    menu.removeAttribute("open");
  }
});

