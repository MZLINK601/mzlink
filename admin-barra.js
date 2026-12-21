/* ============================================================
   MZLINK · Barra de navegação dos painéis Admin
   ============================================================ */

(function () {
  'use strict';

  if (document.getElementById("mz-admin-barra")) return;

  var paginaAtual = (window.location.pathname.split("/").pop() || "admin.html").toLowerCase();

  var links = [
    { href: "admin.html", id: "admin.html", label: "Painel Geral" },
    { href: "admin-fornecedores.html", id: "admin-fornecedores.html", label: "Fornecedores e Afiliados" },
    { href: "admin-pedidos.html", id: "admin-pedidos.html", label: "Pedidos Revenda" }
  ];

  var barra = document.createElement("nav");
  barra.id = "mz-admin-barra";

  var css = `
    #mz-admin-barra {
      background: #0b0d10 !important;
      border-bottom: 1px solid #2a2f38 !important;
      padding: 10px 12px !important;
      display: flex !important;
      gap: 8px !important;
      overflow-x: auto !important;
      position: sticky !important;
      top: 0 !important;
      z-index: 9999 !important;
      font-family: 'Inter', system-ui, sans-serif !important;
      -webkit-overflow-scrolling: touch;
    }
    #mz-admin-barra::-webkit-scrollbar { display: none; }
    #mz-admin-barra a {
      flex: 0 0 auto;
      text-decoration: none !important;
      font-size: 0.78rem !important;
      font-weight: 800 !important;
      padding: 9px 14px !important;
      border-radius: 999px !important;
      border: 1px solid #2a2f38 !important;
      background: #16191f !important;
      color: #a1a9b8 !important;
      white-space: nowrap !important;
      display: inline-flex !important;
      align-items: center !important;
      gap: 6px !important;
    }
    #mz-admin-barra a.ativa {
      background: linear-gradient(135deg, #f3dc8a, #d4af37) !important;
      color: #0b0d10 !important;
      border-color: transparent !important;
    }
    #mz-admin-barra a svg {
      width: 14px !important;
      height: 14px !important;
      flex-shrink: 0;
    }
  `;

  var style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  links.forEach(function (l) {
    var a = document.createElement("a");
    a.href = l.href;
    if (paginaAtual === l.id) a.className = "ativa";
    a.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/></svg>' +
      l.label;
    barra.appendChild(a);
  });

  function inserir() {
    if (!document.body) return;
    document.body.insertBefore(barra, document.body.firstChild);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", inserir);
  } else {
    inserir();
  }

})();
