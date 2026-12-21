/* ============================================================
   MZLINK · Admin de Afiliados (ativar/desativar)
   ============================================================ */

(function () {
  'use strict';

  var listaEl = document.getElementById("listaAfiliadosAdmin");
  var msgEl = document.getElementById("msgAfiliadosAdmin");
  if (!listaEl) return;

  var token = null;
  var afiliadosCache = [];

  function esc(t) {
    return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function cabecalhos(extra) {
    var h = { apikey: MZ.key, Authorization: "Bearer " + token };
    if (extra) { for (var k in extra) h[k] = extra[k]; }
    return h;
  }

  function aviso(texto, erro) {
    if (!msgEl) return;
    msgEl.textContent = texto || "";
    msgEl.className = "mz-msg " + (erro ? "erro" : "ok");
  }

  async function iniciar() {
    var sessao = await MZ.sessaoValida();
    if (!sessao || !sessao.access_token) return;
    token = sessao.access_token;

    await carregarAfiliados();
  }

  async function carregarAfiliados() {
    try {
      var r = await fetch(MZ.url + "/rest/v1/afiliados?order=criado_em.desc", {
        headers: cabecalhos()
      });
      if (!r.ok) throw new Error();
      afiliadosCache = await r.json();
      renderizar();
    } catch (e) {
      listaEl.innerHTML = '<p class="sub">Erro ao carregar afiliados.</p>';
    }
  }

  function renderizar() {
    if (!afiliadosCache.length) {
      listaEl.innerHTML = '<p class="sub">Ainda não há afiliados registados.</p>';
      return;
    }

    listaEl.innerHTML = "";

    afiliadosCache.forEach(function (a) {
      var ativo = a.ativo === true;
      var pill = ativo
        ? '<span class="pill pill-ativo">Ativo</span>'
        : '<span class="pill pill-inativo">Inativo</span>';

      var div = document.createElement("div");
      div.className = "forn-item";
      div.innerHTML =
        '<div class="forn-cabeca">' +
          '<div>' +
            '<div class="forn-nome">' + esc(a.nome) + '</div>' +
            '<div class="forn-meta">' + esc(a.email || "sem email") +
              (a.telefone_pagamento ? " · " + esc(a.telefone_pagamento) : "") + '</div>' +
            '<div class="forn-meta" style="margin-top:4px;">Código: <strong style="color:var(--gold);">' +
              esc(a.codigo_afiliado || "—") + '</strong></div>' +
          '</div>' +
          pill +
        '</div>' +
        '<div class="taxas-acoes">' +
          '<button type="button" class="mz-btn ' + (ativo ? 'mz-btn-red' : 'mz-btn-green') + '" data-toggle-afi="' + a.id + '">' +
            (ativo ? 'Desativar afiliado' : 'Ativar afiliado') +
          '</button>' +
        '</div>';

      listaEl.appendChild(div);
    });

    listaEl.querySelectorAll("[data-toggle-afi]").forEach(function (btn) {
      btn.addEventListener("click", async function () {
        var id = btn.getAttribute("data-toggle-afi");
        var af = afiliadosCache.find(function (x) { return String(x.id) === String(id); });
        if (!af) return;

        btn.disabled = true;
        btn.textContent = "A atualizar...";

        try {
          var r = await fetch(MZ.url + "/rest/v1/afiliados?id=eq." + encodeURIComponent(id), {
            method: "PATCH",
            headers: cabecalhos({ "Content-Type": "application/json" }),
            body: JSON.stringify({ ativo: !af.ativo })
          });
          if (!r.ok) throw new Error();
          aviso("Estado do afiliado atualizado.", false);
          await carregarAfiliados();
        } catch (e) {
          aviso("Erro ao atualizar afiliado.", true);
          btn.disabled = false;
          btn.textContent = af.ativo ? "Desativar afiliado" : "Ativar afiliado";
        }
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }

})();
