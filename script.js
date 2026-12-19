// Replace these values when the site's real details are ready.
const siteConfig = {
  homeUrl: "[HOME PAGE URL]",
  errorCode: "[404]",
  contactEmail: "[CONTACT EMAIL]",
};

const isConfigured = (value) => value && !/^\[[^\]]+\]$/.test(value);
const homeUrl = isConfigured(siteConfig.homeUrl) ? siteConfig.homeUrl : "index.html";

document.querySelectorAll("[data-home-link]").forEach((link) => {
  link.setAttribute("href", homeUrl);
});

document.querySelectorAll("[data-error-code]").forEach((element) => {
  element.textContent = isConfigured(siteConfig.errorCode) ? siteConfig.errorCode : "404";
});

const contactLink = document.querySelector(".contact-link");
if (contactLink && isConfigured(siteConfig.contactEmail)) {
  contactLink.href = `mailto:${siteConfig.contactEmail}`;
  contactLink.textContent = siteConfig.contactEmail;
}

document.querySelector("[data-go-back]")?.addEventListener("click", () => {
  if (window.history.length > 1) {
    window.history.back();
  } else {
    window.location.assign(homeUrl);
  }
});
