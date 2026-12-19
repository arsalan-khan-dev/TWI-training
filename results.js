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
  if (!value) return;
  const wrapper = document.createElement("div");
  wrapper.className = "result-detail";
  const term = document.createElement("dt");
  term.textContent = label;
  const description = document.createElement("dd");
  description.textContent = value;
  wrapper.append(term, description);
  list.appendChild(wrapper);
}

function formatExamDate(value) {
  if (!value) return "";
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-PK", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function formatMark(value) {
  if (value === null || value === undefined || value === "") return "";
  return `${value}%`;
}

function renderResult(result) {
  document.querySelector("#result-candidate").textContent = result.candidateName;
  const status = document.querySelector("#result-status");
  status.textContent = result.examResult;
  status.className = `result-status status-${String(result.examResult).toLowerCase()}`;

  const details = document.querySelector("#result-details");
  details.replaceChildren();
  addDetail(details, "Event code", result.eventCode);
  addDetail(details, "Exam date", formatExamDate(result.examDate));
  addDetail(details, "Location", result.country);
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
    paperStatus.textContent = [paper.result, formatMark(paper.mark)].filter(Boolean).join(" · ");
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
  button.textContent = "Checking…";

  try {
    const response = await fetch("/api/results/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        referenceCode: form.elements.referenceCode.value.trim(),
        candidateName: form.elements.candidateName.value.trim(),
      }),
    });
    const payload = await response.json().catch(() => ({}));
    if (response.status === 404) {
      setMessage("We couldn’t find a matching result. Check the name and private reference, then try again.", "error");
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
    setMessage("Result found. Keep your reference private.", "success");
  } catch (error) {
    setMessage(error.message || "Could not connect to the results service. Please try again later.", "error");
  } finally {
    button.disabled = false;
    button.textContent = "Check result";
  }
});
