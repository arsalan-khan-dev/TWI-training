(() => {
  "use strict";

  const elements = {
    loginView: document.querySelector("#loginView"),
    loginForm: document.querySelector("#loginForm"),
    loginEmail: document.querySelector("#loginEmail"),
    loginPassword: document.querySelector("#loginPassword"),
    loginMessage: document.querySelector("#loginMessage"),
    loginButton: document.querySelector("#loginButton"),
    app: document.querySelector("#adminApp"),
    email: document.querySelector("#signedInEmail"),
    logout: document.querySelector("#logoutButton"),
    total: document.querySelector("#resultTotal"),
    search: document.querySelector("#searchInput"),
    list: document.querySelector("#recordList"),
    recordsMessage: document.querySelector("#recordsMessage"),
    add: document.querySelector("#addResultButton"),
    dialog: document.querySelector("#resultDialog"),
    form: document.querySelector("#resultForm"),
    formMessage: document.querySelector("#formMessage"),
    save: document.querySelector("#saveResultButton"),
    paperList: document.querySelector("#paperList"),
    addPaper: document.querySelector("#addPaperButton"),
    referenceNotice: document.querySelector("#referenceNotice"),
    referenceCode: document.querySelector("#referenceCode"),
    copyReference: document.querySelector("#copyReference"),
    copyStatus: document.querySelector("#copyStatus"),
    toast: document.querySelector("#toast"),
  };

  let records = [];
  let toastTimer;

  async function api(url, options) {
    const response = await fetch(url, {
      credentials: "same-origin",
      ...options,
      headers: {
        ...(options && options.headers),
        ...(options && options.body ? { "Content-Type": "application/json" } : {}),
      },
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(payload.error || "The request could not be completed.");
      error.status = response.status;
      throw error;
    }
    return payload;
  }

  function showMessage(element, text, isError) {
    element.textContent = text;
    element.hidden = !text;
    element.dataset.kind = isError ? "error" : "info";
  }

  function showLogin(message) {
    elements.loginView.hidden = false;
    elements.app.hidden = true;
    if (message) showMessage(elements.loginMessage, message, true);
    elements.loginEmail.focus();
  }

  async function showWorkspace(email) {
    elements.loginView.hidden = true;
    elements.app.hidden = false;
    elements.email.textContent = email || "";
    await loadResults();
  }

  async function checkSession() {
    try {
      const session = await api("/api/auth/session");
      await showWorkspace(session.email);
    } catch (error) {
      showLogin(
        error.status === 401
          ? ""
          : "The admin service is unavailable. Check the deployment configuration and try again.",
      );
    }
  }

  elements.loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    showMessage(elements.loginMessage, "", false);
    elements.loginButton.disabled = true;
    elements.loginButton.textContent = "Signing in…";

    try {
      const session = await api("/api/auth/login", {
        method: "POST",
        body: JSON.stringify({
          email: elements.loginEmail.value.trim(),
          password: elements.loginPassword.value,
        }),
      });
      elements.loginPassword.value = "";
      await showWorkspace(session.email);
    } catch (error) {
      showMessage(
        elements.loginMessage,
        error.status === 401
          ? "Email or password is incorrect."
          : error.message || "Could not sign in. Please try again.",
        true,
      );
    } finally {
      elements.loginButton.disabled = false;
      elements.loginButton.textContent = "Sign in";
    }
  });

  elements.logout.addEventListener("click", async () => {
    elements.logout.disabled = true;
    try {
      await api("/api/auth/logout", { method: "POST" });
      showLogin("");
    } catch (error) {
      showToast(error.message || "Could not sign out. Please try again.");
    } finally {
      elements.logout.disabled = false;
    }
  });

  async function loadResults() {
    showMessage(elements.recordsMessage, "", false);
    elements.list.replaceChildren();
    const loading = makeElement("p", "loading-state", "Loading exam records…");
    elements.list.appendChild(loading);

    try {
      const payload = await api("/api/admin/results");
      records = Array.isArray(payload.results) ? payload.results : [];
      renderRecords();
    } catch (error) {
      if (error.status === 401) {
        showLogin("Your session has expired. Please sign in again.");
        return;
      }
      elements.list.replaceChildren();
      showMessage(
        elements.recordsMessage,
        error.message || "Could not load exam records. Check the database configuration.",
        true,
      );
    }
  }

  function makeElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function addText(parent, tag, className, text) {
    const element = makeElement(tag, className, text);
    parent.appendChild(element);
    return element;
  }

  function formatDate(value) {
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

  function renderRecords() {
    const term = elements.search.value.trim().toLocaleLowerCase();
    const matching = records.filter((record) =>
      [record.candidateName, record.eventCode, record.examDate, record.country]
        .some((value) => String(value || "").toLocaleLowerCase().includes(term)),
    );
    elements.total.textContent = String(records.length);
    elements.list.replaceChildren();

    if (!matching.length) {
      const empty = makeElement("div", "empty-state");
      addText(empty, "h3", "", term ? "No matching records" : "No exam records yet");
      addText(
        empty,
        "p",
        "",
        term
          ? "Try another candidate name, event code, or exam date."
          : "Add a candidate’s exam details to create the first result.",
      );
      elements.list.appendChild(empty);
      return;
    }

    matching.forEach((record) => elements.list.appendChild(createRecordCard(record)));
  }

  function createRecordCard(record) {
    const card = makeElement("article", "record-card");
    const avatar = makeElement(
      "span",
      "record-avatar",
      String(record.candidateName || "?").trim().charAt(0).toUpperCase(),
    );
    avatar.setAttribute("aria-hidden", "true");
    const main = makeElement("div", "record-main");
    addText(main, "h3", "record-title", record.candidateName);
    addText(
      main,
      "p",
      "record-description",
      [record.eventCode, formatDate(record.examDate), record.country]
        .filter(Boolean)
        .join(" · "),
    );
    const status = makeElement("span", `status-pill status-${String(record.examResult).toLowerCase()}`, record.examResult);
    const actions = makeElement("div", "record-actions");
    const edit = makeElement("button", "icon-button", "✎");
    edit.type = "button";
    edit.setAttribute("aria-label", `Edit result for ${record.candidateName}`);
    edit.addEventListener("click", () => openDialog(record));
    const remove = makeElement("button", "icon-button delete-button", "×");
    remove.type = "button";
    remove.setAttribute("aria-label", `Delete result for ${record.candidateName}`);
    remove.addEventListener("click", () => deleteRecord(record));
    actions.append(edit, remove);
    card.append(avatar, main, status, actions);
    return card;
  }

  elements.search.addEventListener("input", renderRecords);
  elements.add.addEventListener("click", () => openDialog());
  elements.addPaper.addEventListener("click", () => addPaperRow());
  document.querySelector("#closeDialog").addEventListener("click", closeDialog);
  document.querySelector("#cancelDialog").addEventListener("click", closeDialog);

  function openDialog(record) {
    elements.form.reset();
    elements.formMessage.hidden = true;
    elements.formMessage.textContent = "";
    elements.paperList.replaceChildren();
    document.querySelector("#resultId").value = record ? record.id : "";
    document.querySelector("#dialogTitle").textContent = record ? "Edit exam result" : "Add exam result";
    elements.save.textContent = record ? "Save changes" : "Save result";
    if (record) {
      elements.form.elements.candidateName.value = record.candidateName || "";
      elements.form.elements.eventCode.value = record.eventCode || "";
      elements.form.elements.examDate.value = record.examDate || "";
      elements.form.elements.country.value = record.country || "";
      elements.form.elements.examResult.value = record.examResult || "";
      elements.form.elements.compositeMark.value = record.compositeMark || "";
      elements.form.elements.categoriesAwarded.value = Array.isArray(record.categoriesAwarded)
        ? record.categoriesAwarded.join(", ")
        : "";
      (Array.isArray(record.paperResults) ? record.paperResults : []).forEach(addPaperRow);
    }
    if (typeof elements.dialog.showModal === "function") elements.dialog.showModal();
    else elements.dialog.setAttribute("open", "");
    document.querySelector("#candidateName").focus();
  }

  function closeDialog() {
    if (elements.dialog.open && typeof elements.dialog.close === "function") elements.dialog.close();
    else elements.dialog.removeAttribute("open");
  }

  function addPaperRow(paper) {
    const row = makeElement("div", "paper-row");
    const nameField = makePaperField("Paper name", "text", "e.g. Theory 1", "paper-name");
    nameField.input.maxLength = 120;
    nameField.input.required = true;
    const resultField = makePaperField("Result", "select", "", "paper-result");
    resultField.input.innerHTML =
      '<option value="">Select</option><option>Pass</option><option>Fail</option><option>Pending</option>';
    resultField.input.required = true;
    const markField = makePaperField("Mark (%)", "number", "e.g. 78.5", "paper-mark");
    markField.input.min = "0";
    markField.input.max = "100";
    markField.input.step = "0.01";
    const remove = makeElement("button", "icon-button remove-paper", "×");
    remove.type = "button";
    remove.setAttribute("aria-label", "Remove paper result");
    remove.addEventListener("click", () => row.remove());
    row.append(nameField.wrapper, resultField.wrapper, markField.wrapper, remove);
    elements.paperList.appendChild(row);
    if (paper) {
      nameField.input.value = paper.name || "";
      resultField.input.value = paper.result || "";
      markField.input.value = paper.mark || "";
    }
  }

  function makePaperField(labelText, type, placeholder, className) {
    const wrapper = makeElement("label", `field ${className}`);
    wrapper.appendChild(makeElement("span", "", labelText));
    const input = type === "select" ? document.createElement("select") : document.createElement("input");
    if (type !== "select") input.type = type;
    input.placeholder = placeholder;
    input.autocomplete = "off";
    wrapper.appendChild(input);
    return { wrapper, input };
  }

  function collectPaperResults() {
    const papers = [];
    for (const row of elements.paperList.querySelectorAll(".paper-row")) {
      const name = row.querySelector(".paper-name input").value.trim();
      const result = row.querySelector(".paper-result select").value;
      const mark = row.querySelector(".paper-mark input").value.trim();
      if (!name && !result && !mark) continue;
      if (!name || !result) {
        throw new Error("Complete the paper name and result, or remove the empty paper row.");
      }
      papers.push({ name, result, mark: mark === "" ? null : Number(mark) });
    }
    return papers;
  }

  elements.form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!elements.form.reportValidity()) return;
    showMessage(elements.formMessage, "", false);
    elements.save.disabled = true;
    elements.save.textContent = "Saving…";

    try {
      const paperResults = collectPaperResults();
      const form = elements.form.elements;
      const payload = {
        candidateName: form.candidateName.value.trim(),
        eventCode: form.eventCode.value.trim(),
        examDate: form.examDate.value,
        country: form.country.value,
        examResult: form.examResult.value,
        compositeMark: form.compositeMark.value === "" ? null : Number(form.compositeMark.value),
        categoriesAwarded: form.categoriesAwarded.value
          .split(/[,\n]/)
          .map((category) => category.trim())
          .filter(Boolean),
        paperResults,
      };
      const id = document.querySelector("#resultId").value;
      const saved = await api(
        id ? `/api/admin/results/${encodeURIComponent(id)}` : "/api/admin/results",
        {
          method: id ? "PUT" : "POST",
          body: JSON.stringify(payload),
        },
      );
      closeDialog();
      await loadResults();
      showToast(id ? "Exam result updated." : "Exam result saved.");
      if (!id && saved.referenceCode) showReference(saved.referenceCode);
    } catch (error) {
      if (error.status === 401) {
        closeDialog();
        showLogin("Your session has expired. Please sign in again.");
      } else {
        showMessage(elements.formMessage, error.message || "Could not save this result.", true);
      }
    } finally {
      elements.save.disabled = false;
      elements.save.textContent = document.querySelector("#resultId").value
        ? "Save changes"
        : "Save result";
    }
  });

  async function deleteRecord(record) {
    const confirmed = window.confirm(
      `Delete the exam result for ${record.candidateName}? This cannot be undone.`,
    );
    if (!confirmed) return;
    try {
      await api(`/api/admin/results/${encodeURIComponent(record.id)}`, { method: "DELETE" });
      await loadResults();
      showToast("Exam result deleted.");
    } catch (error) {
      if (error.status === 401) showLogin("Your session has expired. Please sign in again.");
      else showToast(error.message || "Could not delete the result.");
    }
  }

  function showReference(code) {
    elements.referenceCode.textContent = code;
    elements.copyStatus.textContent = "";
    elements.referenceNotice.hidden = false;
  }

  elements.copyReference.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(elements.referenceCode.textContent);
      elements.copyStatus.textContent = "Copied. Share this reference securely with the candidate.";
    } catch {
      elements.copyStatus.textContent = "Copy was blocked. Select and copy the reference manually.";
    }
  });

  document.querySelector("#dismissReference").addEventListener("click", () => {
    elements.referenceCode.textContent = "";
    elements.referenceNotice.hidden = true;
  });

  function showToast(text) {
    elements.toast.textContent = text;
    elements.toast.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => {
      elements.toast.hidden = true;
    }, 3000);
  }

  checkSession();
})();
