"use strict";

const systemTheme = matchMedia("(prefers-color-scheme: dark)");
const themeKey = "quicksay.theme";
let preference = "system";

try {
  const saved = localStorage.getItem(themeKey);
  if (saved === "light" || saved === "dark") preference = saved;
} catch {}

function applyTheme() {
  const dark = preference === "system" ? systemTheme.matches : preference === "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.documentElement.dataset.preference = preference;
  document.querySelector('meta[name="theme-color"]').content = dark ? "#171c21" : "#faf9f5";
}

applyTheme();
systemTheme.addEventListener("change", applyTheme);
document.addEventListener("DOMContentLoaded", () => {
  const select = document.getElementById("theme");
  if (!select) return;
  select.value = preference;
  select.onchange = () => {
    preference = select.value;
    applyTheme();
    try { localStorage.setItem(themeKey, preference); } catch {}
  };
});
