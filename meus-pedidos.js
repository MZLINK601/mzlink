/* ============================================================
   MZLINK · Meus Pedidos (Comprador) — Fase 3.3B
   ============================================================ */

(async function () {
  'use strict';

  var listaEl = document.getElementById("listaMeusPedidos");
  var msgEl = document.getElementById("msgMeusPedidos");

  var token = null;
  var usuarioId = null;

  function esc(t) {
    return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function formatarMT(v) {
    return Math.round(Number(v) || 0).toLocaleString("pt-MZ") + " MT";
  }

  function cabecalhos(extra) {
    var h = { apikey: MZ.key, Authorization: "Bearer " + token };
    if (extra) { for (var k in extra) h[k] = extra[k]; }
    return h;
  }

  function aviso(texto, erro) {
    if (!msgEl) return;
    msgEl.textContent = texto || "";
    msgEl.className = "mp-msg " + (erro ? "erro" : "ok");
  }

  async function iniciar() {
    var sessao = await MZ.sessaoValida();
    if (!sessao || !sessao.access_token) {
      window.location.href = "login.html";
      return;
    }
    token = sessao.access_token;

    var rUser = await fetch(MZ.url + "/auth/v1/user", { headers: cabecalhos() });
    if (!rUser.ok) { window.location.href = "login.html"; return; }
    var user = await rUser.json();
    usuarioId = user.id;

    await carregarPedidos();
  }

  async function carregarPedidos() {
    listaEl.innerHTML = '<p class="sub">A carregar pedidos...</p>';
    aviso("", false);

    try {
      var r = await fetch(
        MZ.url + "/rest/v1/pedidos_revenda?comprador_id=eq." + encodeURIComponent(usuarioId) + "&order=criado_em.desc",
        { headers: cabecalhos() }
      );
      if (!r.ok) throw new Error();
      var pedidos = await r.json();
      renderizar(pedidos);
    } catch (e) {
      listaEl.innerHTML = '<p class="sub">Erro ao carregar os pedidos.</p>';
    }
  }

  function renderizar(pedidos) {
    if (!pedidos || !pedidos.length) {
      listaEl.innerHTML = '<p class="sub">Ainda não fizeste pedidos de revenda.</p>';
      return;
    }

    listaEl.innerHTML = "";

    pedidos.forEach(function (p) {
      var div = document.createElement("div");
      div.className = "mp-item";

      var acoes = "";
      if (p.status === "entregue") {
        acoes =
          '<button type="button" class="mp-btn mp-btn-green" data-confirmar="' + p.id + '">Recebi o produto</button>' +
          '<button type="button" class="mp-btn mp-btn-red" data-disputa="' + p.id + '">Tenho um problema</button>';
      } else if (["pago_retido","em_preparacao","em_entrega"].indexOf(p.status) !== -1) {
        acoes = '<button type="button" class="mp-btn mp-btn-red" data-disputa="' + p.id + '">Tenho um problema</button>';
      }

      var fotoHtml = p.foto_entrega
        ? '<p class="mp-meta"><a href="' + esc(p.foto_entrega) + '" target="_blank" rel="noopener" style="color:var(--blue); text-decoration:underline;">Ver foto de entrega</a></p>'
        : "";

      var motivoHtml = p.motivo_disputa
        ? '<p class="mp-meta" style="color:var(--red);">Motivo da disputa: ' + esc(p.motivo_disputa) + '</p>'
        : "";

      div.innerHTML =
        '<div class="mp-top">' +
          '<div>' +
            '<div class="mp-codigo">' + esc(p.codigo_pedido || ("#" + p.id)) + '</div>' +
            '<p class="mp-meta">Produto #' + esc(p.produto_id) + '</p>' +
          '</div>' +
          '<span class="mp-badge mp-b-' + esc(p.status) + '">' + esc(p.status) + '</span>' +
        '</div>' +
        '<p class="mp-meta"><strong>Entrega:</strong> ' + esc(p.comprador_bairro) + '</p>' +
        '<p class="mp-total">' + formatarMT(p.preco_publico_total) + '</p>' +
        fotoHtml +
        motivoHtml +
        (acoes ? '<div class="mp-acoes">' + acoes + '</div>' : '');

      listaEl.appendChild(div);
    });

    listaEl.querySelectorAll("[data-confirmar]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        confirmarRececao(btn.getAttribute("data-confirmar"), btn);
      });
    });

    listaEl.querySelectorAll("[data-disputa]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        abrirDisputa(btn.getAttribute("data-disputa"), btn);
      });
    });
  }

  async function confirmarRececao(id, btn) {
    if (!window.confirm("Confirmas que recebeste o produto em boas condições?")) return;

    btn.disabled = true;
    var txt = btn.textContent;
    btn.textContent = "A confirmar...";
    aviso("", false);

    try {
      var r = await fetch(MZ.url + "/rest/v1/pedidos_revenda?id=eq." + encodeURIComponent(id), {
        method: "PATCH",
        headers: cabecalhos({ "Content-Type": "application/json" }),
        body: JSON.stringify({ status: "confirmado" })
      });

      if (!r.ok) {
        var erro = await r.json().catch(function () { return null; });
        throw new Error(erro && erro.message ? erro.message : "Não foi possível confirmar.");
      }

      aviso("Receção confirmada. Obrigado.", false);
      await carregarPedidos();
    } catch (e) {
      aviso(e.message || "Erro ao confirmar receção.", true);
      btn.disabled = false;
      btn.textContent = txt;
    }
  }

  async function abrirDisputa(id, btn) {
    var motivo = window.prompt("Explica brevemente o problema com o pedido:", "");
    if (motivo === null) return;
    motivo = motivo.trim();
    if (!motivo) {
      aviso("Escreve o motivo do problema.", true);
      return;
    }

    btn.disabled = true;
    var txt = btn.textContent;
    btn.textContent = "A abrir disputa...";
    aviso("", false);

    try {
      var r = await fetch(MZ.url + "/rest/v1/pedidos_revenda?id=eq." + encodeURIComponent(id), {
        method: "PATCH",
        headers: cabecalhos({ "Content-Type": "application/json" }),
        body: JSON.stringify({ status: "em_disputa", motivo_disputa: motivo })
      });

      if (!r.ok) {
        var erro = await r.json().catch(function () { return null; });
        throw new Error(erro && erro.message ? erro.message : "Não foi possível abrir a disputa.");
      }

      aviso("Disputa aberta. A equipa MZLINK vai analisar.", false);
      await carregarPedidos();
    } catch (e) {
      aviso(e.message || "Erro ao abrir disputa.", true);
      btn.disabled = false;
      btn.textContent = txt;
    }
  }

  await iniciar();

})();
