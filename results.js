const form = document.querySelector("#resultSearchForm");
const button = document.querySelector("#lookupButton");
const message = document.querySelector("#lookupMessage");
const resultView = document.querySelector("#resultView");

function setMessage(text, kind) {
  message.textContent = text;
  message.dataset.kind = kind || "info";
  message.hidden = !text;
}

function addDetail(list, label, value) {
  const wrapper = document.createElement("div");
  wrapper.className = "result-detail";
  const term = document.createElement("dt");
  term.textContent = label;
  const description = document.createElement("dd");
  description.textContent = value || "";
  wrapper.append(term, description);
  list.appendChild(wrapper);
}

function formatExamDate(value) {
  if (!value) return "";
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  const day = date.getUTCDate();
  const suffix = day % 100 >= 11 && day % 100 <= 13
    ? "th"
    : ({ 1: "st", 2: "nd", 3: "rd" }[day % 10] || "th");
  const month = new Intl.DateTimeFormat("en", {
    month: "short",
    timeZone: "UTC",
  }).format(date);
  return `${day}${suffix} ${month} ${date.getUTCFullYear()}`;
}

function parseInputDate(value, label) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value.trim());
  if (!match) throw new Error(`${label} must use DD/MM/YYYY format.`);
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    throw new Error(`${label} must be a valid date.`);
  }
  return `${match[3]}-${match[2]}-${match[1]}`;
}

function formatMark(value) {
  if (value === null || value === undefined || value === "") return "";
  return `${Number(value).toFixed(2)}%`;
}

function renderResult(result) {
  document.querySelector("#result-candidate").textContent = result.candidateName;

  const details = document.querySelector("#result-details");
  details.replaceChildren();
  addDetail(details, "Event code", result.eventCode);
  addDetail(details, "Exam date", formatExamDate(result.examDate));
  addDetail(details, "Location", result.country);
  addDetail(details, "Exam result", result.examResult);
  addDetail(details, "Composite mark", formatMark(result.compositeMark));

  const categories = Array.isArray(result.categoriesAwarded)
    ? result.categoriesAwarded.filter(Boolean).join(", ")
    : "";
  addDetail(details, "Categories awarded", categories);

  const paperSection = document.querySelector("#paper-results-section");
  const paperList = document.querySelector("#paper-results-list");
  paperList.replaceChildren();
  const papers = Array.isArray(result.paperResults) ? result.paperResults : [];
  papers.forEach((paper) => {
    const row = document.createElement("article");
    row.className = "paper-result";
    const title = document.createElement("h3");
    title.textContent = paper.name;
    const paperStatus = document.createElement("p");
    const mark = formatMark(paper.mark);
    paperStatus.textContent = mark ? `${paper.result} (${mark})` : paper.result;
    row.append(title, paperStatus);
    paperList.appendChild(row);
  });
  paperSection.hidden = papers.length === 0;
  resultView.hidden = false;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  resultView.hidden = true;
  setMessage("", "");
  button.disabled = true;
  button.textContent = "Searching…";

  try {
    const response = await fetch("/api/results/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        eventCode: form.elements.eventCode.value.trim(),
        examDate: parseInputDate(form.elements.examDate.value, "Exam date"),
        dateOfBirth: parseInputDate(form.elements.dateOfBirth.value, "Date of birth"),
      }),
    });
    const payload = await response.json().catch(() => ({}));
    if (response.status === 404) {
      setMessage("We couldn’t find a matching result. Check the event code and both dates, then try again.", "error");
      return;
    }
    if (response.status === 503) {
      setMessage("The results service is not configured yet. Please contact TWI Trainings.", "error");
      return;
    }
    if (!response.ok || !payload.result) {
      throw new Error(payload.error || "The results service is temporarily unavailable.");
    }
    renderResult(payload.result);
    setMessage("Result found.", "success");
  } catch (error) {
    setMessage(error.message || "Could not connect to the results service. Please try again later.", "error");
  } finally {
    button.disabled = false;
    button.textContent = "View results";
  }
});
