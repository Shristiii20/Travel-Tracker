// Settings page helpers: keep the color picker and the hex text box in sync,
// and let the preset dots fill both.
const picker = document.getElementById("mapColorPicker");
const text = document.getElementById("mapColor");

if (picker && text) {
  picker.addEventListener("input", () => { text.value = picker.value; });
  text.addEventListener("input", () => {
    if (/^#[0-9a-fA-F]{6}$/.test(text.value)) picker.value = text.value;
  });
  document.querySelectorAll(".preset-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      text.value = btn.dataset.color;
      picker.value = btn.dataset.color;
    });
  });
}
