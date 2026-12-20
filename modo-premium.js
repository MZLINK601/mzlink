/* ============================================================
   MZLINK · Modo Premium (Validade Corrigida)
   ============================================================ */

(function () {
  'use strict';

  var CHAVE = "mzlink_sessao";

  function lerSessao() {
    try { return JSON.parse(localStorage.getItem(CHAVE)); }
    catch (e) { return null; }
  }

  function escapar(texto) {
    return String(texto || "").replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function premiumEstaAtivo(premiumAte) {
    if (!premiumAte) return true;
    var str = String(premiumAte);
    if (str.length <= 10) str += "T23:59:59";
    var data = new Date(str);
    if (isNaN(data.getTime())) return false;
    return data >= new Date();
  }

  function formatarData(premiumAte) {
    if (!premiumAte) return "";
    var str = String(premiumAte);
    var d = new Date(str.length <= 10 ? str + "T12:00:00" : str);
    if (isNaN(d.getTime())) return "";
    var dia = String(d.getDate()).padStart(2, "0");
    var mes = String(d.getMonth() + 1).padStart(2, "0");
    return dia + "/" + mes + "/" + d.getFullYear();
  }

  function ativarModoPremium(nomeUser, dataExpiracao) {
    document.body.classList.add("premium-mode");

    var header = document.querySelector("header");
    if (!header) return;
    if (document.querySelector(".premium-banner")) return;

    var banner = document.createElement("div");
    banner.className = "premium-banner";

    var dataTexto = dataExpiracao
      ? '<span class="data-validade">Valido ate ' + escapar(dataExpiracao) + '</span>'
      : "";

    banner.innerHTML =
      '<svg class="coroa-svg" viewBox="0 0 24 24" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<path d="M3 7l4.5 4L12 4l4.5 7L21 7l-1.5 11h-15L3 7z"/>' +
        '<path d="M5.5 18h13"/>' +
      '</svg>' +
      '<div class="texto">' +
        'Ola, <strong>' + escapar(nomeUser) + '</strong> &middot; <strong>MODO PREMIUM</strong> ' +
        dataTexto +
      '</div>' +
      '<a href="premium.html" class="link-premium">Ver Vantagens</a>';

    header.insertAdjacentElement("afterend", banner);
  }

  async function iniciar() {
    if (typeof MZ === "undefined" || !MZ.sessaoValida) return;

    var sessao = lerSessao();
    if (!sessao || !sessao.access_token) {
      document.body.classList.remove("premium-mode");
      return;
    }

    try {
      var rUser = await fetch(MZ.url + "/auth/v1/user", {
        headers: {
          apikey: MZ.key,
          Authorization: "Bearer " + sessao.access_token
        }
      });
      if (!rUser.ok) return;
      var user = await rUser.json();

      var rPlano = await fetch(
        MZ.url + "/rest/v1/profissionais?select=nome,plano,premium_ate&user_id=eq." +
        encodeURIComponent(user.id) + "&categoria=eq.loja&limit=1",
        {
          headers: {
            apikey: MZ.key,
            Authorization: "Bearer " + sessao.access_token
          }
        }
      );

      if (!rPlano.ok) return;
      var lista = await rPlano.json();
      var loja = (lista && lista[0]) || null;

      var plano = loja ? loja.plano : "basico";
      var premiumAte = loja ? loja.premium_ate : null;

      if (plano === "premium" && premiumEstaAtivo(premiumAte)) {
        var nomePerfil = loja ? loja.nome : null;
        var nome = nomePerfil || sessao.name || (user.user_metadata && user.user_metadata.name) || user.email.split("@")[0] || "Premium";
        ativarModoPremium(nome, formatarData(premiumAte));
      } else {
        document.body.classList.remove("premium-mode");
      }
    } catch (e) {
      console.warn("Erro no modo premium:", e);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }
})();
