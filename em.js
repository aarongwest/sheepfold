// builds email links at runtime so the address is not in the page source
(function () {
  var r = function (s) { return s.split("").reverse().join(""); };
  function run() {
    document.querySelectorAll("a[data-u]").forEach(function (a) {
      var m = r(a.dataset.u) + "@" + r(a.dataset.d);
      a.href = "mailto:" + m + (a.dataset.s ? "?subject=" + encodeURIComponent(a.dataset.s) : "");
      if (a.hasAttribute("data-show")) a.textContent = m;
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", run); else run();
})();
