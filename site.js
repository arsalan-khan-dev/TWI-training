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

  if (currentPage === "home") {
    const primaryLinks = sitePages
      .filter(([, , key]) => ["programmes", "certifications", "results", "about", "contact"].includes(key))
      .map(([label, href, key]) => {
        const current = key === currentPage ? ' aria-current="page"' : "";
        return `<a href="${href}"${current}>${label}</a>`;
      })
      .join("");

    header.classList.add("home-site-header");
    header.innerHTML = `
      <div class="home-topbar">
        <div class="home-header-inner">
          <span>TWI Trainings</span>
          <span>Pakistan</span>
        </div>
      </div>
      <div class="home-navigation">
        <div class="home-header-inner home-navigation-inner">
          <a class="brand" href="index.html" aria-label="TWI Trainings home">
          <img class="brand-icon" src="/twi-logo.png" alt="" width="96" height="82" />
            <span>TWI Trainings</span>
          </a>
          <nav class="home-primary-nav" aria-label="Main navigation">${primaryLinks}</nav>
          <details class="home-mobile-nav">
            <summary>Menu</summary>
            <nav class="home-mobile-links" aria-label="More pages">${navLinks}</nav>
          </details>
        </div>
      </div>
    `;
  } else {
    header.innerHTML = `
      <a class="brand" href="index.html" aria-label="TWI Trainings home">
        <img class="brand-icon" src="/twi-logo.png" alt="" width="96" height="82" />
        <span>TWI Trainings</span>
      </a>
      <details class="nav-menu">
        <summary>Menu</summary>
        <nav class="nav-links" aria-label="Main navigation">${navLinks}</nav>
      </details>
    `;
  }
}

if (footer) {
  if (currentPage === "home") {
    footer.classList.add("home-footer");
    footer.innerHTML = `
      <div class="home-footer-main">
        <a class="home-back-to-top" href="#top" aria-label="Back to top">↑</a>
        <div class="home-footer-inner">
          <div class="home-footer-highlight">
            <span class="home-footer-mark" aria-hidden="true">“</span>
            <div>
              <p class="home-footer-kicker">TWI Trainings · Pakistan</p>
              <h2>Explore training topics, certification information, and examination results.</h2>
            </div>
          </div>
          <div class="home-footer-columns">
            <section>
              <h2>About</h2>
              <a href="about.html">About Us</a>
              <a href="contact.html">Contact Us</a>
            </section>
            <section>
              <h2>Programmes</h2>
              <a href="programmes.html">Programmes &amp; Courses</a>
              <a href="certification-schemes.html">Certification Schemes</a>
            </section>
            <section>
              <h2>Exams</h2>
              <a href="exam-results.html">Check Exam Results</a>
            </section>
            <section>
              <h2>Policies</h2>
              <a href="privacy.html">Privacy</a>
              <a href="complaints-policy.html">Complaints Policy</a>
              <a href="terms-and-conditions.html">Terms &amp; Conditions</a>
            </section>
          </div>
        </div>
      </div>
      <div class="home-footer-bottom">
        <div class="home-footer-inner">
          <a class="home-footer-brand" href="index.html" aria-label="TWI Trainings home">
            <img class="brand-icon" src="/twi-logo.png" alt="" width="96" height="82" />
            <span>TWI Trainings</span>
          </a>
          <p>© <span data-current-year></span> TWI Trainings · Operated from Pakistan</p>
        </div>
      </div>
    `;
  } else {
    footer.innerHTML = `
      <p>© <span data-current-year></span> TWI Trainings · Operated from Pakistan</p>
      <nav class="footer-links" aria-label="Policies">
        <a href="privacy.html">Privacy</a>
        <a href="complaints-policy.html">Complaints</a>
        <a href="terms-and-conditions.html">Terms</a>
      </nav>
    `;
  }
  footer.querySelector("[data-current-year]").textContent = new Date().getFullYear();
}

document.addEventListener("click", (event) => {
  const menu = document.querySelector(".nav-menu[open], .home-mobile-nav[open]");
  if (menu && !menu.contains(event.target)) {
    menu.removeAttribute("open");
  }
});

