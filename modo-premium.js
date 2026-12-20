/* ============================================================
   MZLINK · Modo Premium (Cartão Escuro/Dourado + Validade)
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

  function injetarEstilo() {
    if (document.getElementById("mz-premium-style")) return;
    var style = document.createElement("style");
    style.id = "mz-premium-style";
    style.innerHTML = `
      .mz-premium-wrap {
        max-width: 480px;
        margin: 14px auto 6px;
        padding: 0 12px;
        box-sizing: border-box;
      }
      .mz-premium-card {
        background: linear-gradient(160deg, #1b2028 0%, #111419 100%);
        border: 1px solid rgba(212, 175, 55, 0.35);
        border-radius: 16px;
        padding: 18px 20px 14px;
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35), 0 0 0 1px rgba(212, 175, 55, 0.08) inset;
        color: #f1f5f9;
        font-family: 'Inter', system-ui, sans-serif;
        box-sizing: border-box;
      }
      .mz-premium-top {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-bottom: 2px;
      }
      .mz-premium-crown {
        width: 24px;
        height: 24px;
        flex-shrink: 0;
      }
      .mz-premium-tag {
        color: #a1a9b8;
        font-size: 0.95rem;
        font-weight: 500;
      }
      .mz-premium-title {
        margin: 2px 0 12px;
        font-family: 'Inter', system-ui, sans-serif;
        font-size: 1.35rem;
        font-weight: 800;
        color: #ffffff;
        letter-spacing: -0.02em;
      }
      .mz-premium-line {
        height: 1px;
        background: linear-gradient(90deg, #d4af37, rgba(212, 175, 55, 0.15));
        margin-bottom: 14px;
      }
      .mz-premium-benefits {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 8px;
        margin-bottom: 16px;
      }
      .mz-premium-benefit {
        display: flex;
        align-items: flex-start;
        gap: 5px;
        font-size: 0.68rem;
        line-height: 1.25;
        color: #d1d5db;
      }
      .mz-premium-check {
        width: 14px;
        height: 14px;
        min-width: 14px;
        margin-top: 1px;
        flex-shrink: 0;
      }
      .mz-premium-btn {
        display: block;
        width: 100%;
        text-align: center;
        background: linear-gradient(135deg, #f3dc8a 0%, #d4af37 100%);
        color: #0b0d10;
        font-weight: 800;
        font-size: 0.88rem;
        padding: 11px 14px;
        border-radius: 9px;
        text-decoration: none;
        box-sizing: border-box;
        transition: transform 0.2s ease, box-shadow 0.2s ease;
      }
      .mz-premium-btn:hover {
        transform: translateY(-1px);
        box-shadow: 0 6px 18px rgba(212, 175, 55, 0.35);
      }
      .mz-premium-foot {
        margin-top: 8px;
        font-size: 0.62rem;
        color: #9ca3af;
        text-align: left;
      }
      @media (max-width: 420px) {
        .mz-premium-wrap { padding: 0 10px; margin-top: 10px; }
        .mz-premium-card { padding: 15px 15px 12px; }
        .mz-premium-title { font-size: 1.18rem; }
        .mz-premium-benefit { font-size: 0.62rem; gap: 4px; }
        .mz-premium-btn { font-size: 0.82rem; padding: 10px; }
      }
    `;
    document.head.appendChild(style);
  }

  function ativarModoPremium(nomeUser, dataExpiracao) {
    document.body.classList.add("premium-mode");
    injetarEstilo();

    var header = document.querySelector("header");
    if (!header) return;
    if (document.querySelector(".mz-premium-wrap")) return;

    var wrap = document.createElement("div");
    wrap.className = "mz-premium-wrap";

    var footTexto = dataExpiracao
      ? "Assinatura válida até " + escapar(dataExpiracao)
      : "Assinatura Premium ativa";

    wrap.innerHTML =
      '<div class="mz-premium-card">' +
        '<div class="mz-premium-top">' +
          '<svg class="mz-premium-crown" viewBox="0 0 24 24" fill="none" stroke="#f3dc8a" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            '<path d="M3 7l4.5 4L12 4l4.5 7L21 7l-1.5 11h-15L3 7z"/>' +
            '<path d="M5.5 18h13"/>' +
            '<circle cx="3" cy="7" r="1" fill="#f3dc8a"/>' +
            '<circle cx="12" cy="4" r="1" fill="#f3dc8a"/>' +
            '<circle cx="21" cy="7" r="1" fill="#f3dc8a"/>' +
          '</svg>' +
          '<span class="mz-premium-tag">Modo</span>' +
        '</div>' +
        '<h2 class="mz-premium-title">Modo Premium Ativo</h2>' +
        '<div class="mz-premium-line"></div>' +
        '<div class="mz-premium-benefits">' +
          '<div class="mz-premium-benefit">' +
            '<svg class="mz-premium-check" viewBox="0 0 24 24" fill="none" stroke="#f3dc8a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 12.5l2.5 2.5L16 9.5"/></svg>' +
            '<span>Até 20 fotos por anúncio</span>' +
          '</div>' +
          '<div class="mz-premium-benefit">' +
            '<svg class="mz-premium-check" viewBox="0 0 24 24" fill="none" stroke="#f3dc8a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 12.5l2.5 2.5L16 9.5"/></svg>' +
            '<span>Destaque nas buscas</span>' +
          '</div>' +
          '<div class="mz-premium-benefit">' +
            '<svg class="mz-premium-check" viewBox="0 0 24 24" fill="none" stroke="#f3dc8a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M8 12.5l2.5 2.5L16 9.5"/></svg>' +
            '<span>Selo PREMIUM na loja</span>' +
          '</div>' +
        '</div>' +
        '<a href="premium.html" class="mz-premium-btn">Gerir Assinatura</a>' +
        '<div class="mz-premium-foot">' + footTexto + '</div>' +
      '</div>';

    header.insertAdjacentElement("afterend", wrap);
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
