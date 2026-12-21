// Ask for confirmation before submitting any form marked with data-confirm
// (used for "Delete trip"). Kept in a file instead of an inline onsubmit
// attribute so it keeps working once a strict Content-Security-Policy is added.
document.querySelectorAll("form[data-confirm]").forEach((form) => {
  form.addEventListener("submit", (event) => {
    if (!window.confirm(form.dataset.confirm)) event.preventDefault();
  });
});