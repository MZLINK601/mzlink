/* ============================================================
   MZLINK · Pedidos no Painel do Fornecedor (Fase 3.3A)
   ============================================================ */

(function () {
  'use strict';

  var listaEl = document.getElementById("listaPedidosFornecedor");
  var msgEl = document.getElementById("msgPedidosFornecedor");
  var finAReceberEl = document.getElementById("finAReceber");
  var finRecebidoEl = document.getElementById("finRecebido");
  if (!listaEl) return;

  var token = null;
  var usuarioId = null;
  var produtosMap = {};

  var inputFoto = document.createElement("input");
  inputFoto.type = "file";
  inputFoto.accept = "image/*";
  inputFoto.style.display = "none";
  document.body.appendChild(inputFoto);
  var pedidoAguardandoFoto = null;

  var style = document.createElement("style");
  style.innerHTML = `
    .ped-forn-item {
      background: var(--surface-card);
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 12px;
      margin-bottom: 10px;
      font-size: 0.84rem;
    }
    .ped-forn-top {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 8px;
      margin-bottom: 6px;
    }
    .ped-forn-codigo { font-weight: 800; font-size: 0.9rem; }
    .ped-forn-meta { color: var(--text-muted); font-size: 0.76rem; line-height: 1.45; margin: 0 0 4px; }
    .ped-forn-badge {
      font-size: 0.62rem;
      font-weight: 900;
      padding: 3px 8px;
      border-radius: 999px;
      text-transform: uppercase;
      white-space: nowrap;
    }
    .ped-b-aguarda_confirmacao { background: rgba(217,119,6,0.18); color: #b45309; }
    .ped-b-pago_retido { background: rgba(217,119,6,0.18); color: #b45309; }
    .ped-b-em_preparacao { background: rgba(59,130,246,0.18); color: #1d4ed8; }
    .ped-b-em_entrega { background: rgba(147,51,234,0.16); color: #7e22ce; }
    .ped-b-entregue { background: rgba(22,163,74,0.15); color: #15803d; }
    .ped-b-confirmado, .ped-b-pago { background: rgba(22,163,74,0.22); color: #166534; }
    .ped-b-em_disputa, .ped-b-cancelado, .ped-b-devolvido { background: rgba(220,38,38,0.16); color: #b91c1c; }
    .ped-forn-acoes { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 8px; }
    .ped-forn-acoes button {
      padding: 8px 11px;
      border-radius: 9px;
      border: none;
      font-family: inherit;
      font-size: 0.75rem;
      font-weight: 800;
      cursor: pointer;
      background: var(--dark-green);
      color: #fff;
    }
    .ped-forn-acoes button:disabled { opacity: 0.5; cursor: not-allowed; }
  `;
  document.head.appendChild(style);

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
    msgEl.className = "mz-msg " + (erro ? "erro" : "ok");
  }

  async function iniciar() {
    var sessao = await MZ.sessaoValida();
    if (!sessao || !sessao.access_token) return;
    token = sessao.access_token;

    var rUser = await fetch(MZ.url + "/auth/v1/user", { headers: cabecalhos() });
    if (!rUser.ok) return;
    var user = await rUser.json();
    usuarioId = user.id;

    await carregarTudo();
  }

  async function carregarTudo() {
    try {
      var rProd = await fetch(
        MZ.url + "/rest/v1/produtos_revenda?fornecedor_id=eq." + encodeURIComponent(usuarioId) + "&select=id,nome",
        { headers: cabecalhos() }
      );
      if (rProd.ok) {
        var listaP = await rProd.json();
        listaP.forEach(function (p) { produtosMap[String(p.id)] = p.nome; });
      }
    } catch (e) {}

    try {
      var r = await fetch(
        MZ.url + "/rest/v1/pedidos_revenda?fornecedor_id=eq." + encodeURIComponent(usuarioId) + "&order=criado_em.desc",
        { headers: cabecalhos() }
      );
      if (!r.ok) throw new Error();
      var pedidos = await r.json();
      renderizarPedidos(pedidos);
      atualizarResumo(pedidos);
    } catch (e) {
      listaEl.innerHTML = '<p class="sub">Erro ao carregar os pedidos.</p>';
    }
  }

  function atualizarResumo(pedidos) {
    var aReceber = 0;
    var recebido = 0;
    pedidos.forEach(function (p) {
      if (p.pago_fornecedor_feito === true) {
        recebido += Number(p.parte_fornecedor || 0);
      } else if (["pago_retido","em_preparacao","em_entrega","entregue","confirmado"].indexOf(p.status) !== -1) {
        aReceber += Number(p.parte_fornecedor || 0);
      }
    });
    if (finAReceberEl) finAReceberEl.textContent = formatarMT(aReceber);
    if (finRecebidoEl) finRecebidoEl.textContent = formatarMT(recebido);
  }

  function renderizarPedidos(pedidos) {
    if (!pedidos || !pedidos.length) {
      listaEl.innerHTML = '<p class="sub">Ainda não tens pedidos confirmados.</p>';
      return;
    }

    listaEl.innerHTML = "";

    pedidos.forEach(function (p) {
      var nomeProd = produtosMap[String(p.produto_id)] || ("Produto #" + p.produto_id);
      var div = document.createElement("div");
      div.className = "ped-forn-item";

      var podeVerCliente = ["pago_retido","em_preparacao","em_entrega","entregue","confirmado","pago"].indexOf(p.status) !== -1;
      var clienteHtml = podeVerCliente
        ? '<p class="ped-forn-meta"><strong>Cliente:</strong> ' + esc(p.comprador_nome) +
          '<br><strong>WhatsApp:</strong> ' + esc(p.comprador_whatsapp) +
          '<br><strong>Bairro:</strong> ' + esc(p.comprador_bairro) + '</p>'
        : '<p class="ped-forn-meta">Dados do cliente disponíveis após confirmação do pagamento.</p>';

      var fotoHtml = p.foto_entrega
        ? '<p class="ped-forn-meta"><a href="' + esc(p.foto_entrega) + '" target="_blank" rel="noopener" style="color:var(--blue); text-decoration:underline;">Ver foto de entrega</a></p>'
        : "";

      var botoes = "";
      if (p.status === "pago_retido") {
        botoes = '<button type="button" data-acao="em_preparacao" data-id="' + p.id + '">Iniciar preparação</button>';
      } else if (p.status === "em_preparacao") {
        botoes = '<button type="button" data-acao="em_entrega" data-id="' + p.id + '">Marcar em entrega</button>';
      } else if (p.status === "em_entrega") {
        botoes = '<button type="button" data-foto="' + p.id + '">Confirmar entregue (com foto)</button>';
      }

      div.innerHTML =
        '<div class="ped-forn-top">' +
          '<div>' +
            '<div class="ped-forn-codigo">' + esc(p.codigo_pedido || ("#" + p.id)) + '</div>' +
            '<p class="ped-forn-meta">' + esc(nomeProd) + ' · ' + formatarMT(p.parte_fornecedor) + '</p>' +
          '</div>' +
          '<span class="ped-forn-badge ped-b-' + esc(p.status) + '">' + esc(p.status) + '</span>' +
        '</div>' +
        clienteHtml +
        fotoHtml +
        (botoes ? '<div class="ped-forn-acoes">' + botoes + '</div>' : '');

      listaEl.appendChild(div);
    });

    listaEl.querySelectorAll("[data-acao]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        mudarEstadoPedido(btn.getAttribute("data-id"), btn.getAttribute("data-acao"), btn);
      });
    });

    listaEl.querySelectorAll("[data-foto]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        pedidoAguardandoFoto = btn.getAttribute("data-foto");
        inputFoto.value = "";
        inputFoto.click();
      });
    });
  }

  async function mudarEstadoPedido(id, novoEstado, btn) {
    btn.disabled = true;
    var txt = btn.textContent;
    btn.textContent = "A atualizar...";
    aviso("", false);

    try {
      var r = await fetch(MZ.url + "/rest/v1/pedidos_revenda?id=eq." + encodeURIComponent(id), {
        method: "PATCH",
        headers: cabecalhos({ "Content-Type": "application/json" }),
        body: JSON.stringify({ status: novoEstado })
      });

      if (!r.ok) {
        var erro = await r.json().catch(function () { return null; });
        throw new Error(erro && erro.message ? erro.message : "Não foi possível atualizar.");
      }

      aviso("Estado do pedido atualizado.", false);
      await carregarTudo();
    } catch (e) {
      aviso(e.message || "Erro ao atualizar pedido.", true);
      btn.disabled = false;
      btn.textContent = txt;
    }
  }

  async function comprimirImagem(file) {
    return new Promise(function (resolve) {
      var reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = function (event) {
        var img = new Image();
        img.src = event.target.result;
        img.onload = function () {
          var canvas = document.createElement("canvas");
          var MAX_WIDTH = 1000;
          var scale = MAX_WIDTH / img.width;
          if (scale > 1) scale = 1;
          canvas.width = img.width * scale;
          canvas.height = img.height * scale;
          var ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          canvas.toBlob(function (blob) {
            resolve(new File([blob], "entrega.jpg", { type: "image/jpeg", lastModified: Date.now() }));
          }, "image/jpeg", 0.7);
        };
      };
    });
  }

  inputFoto.addEventListener("change", async function () {
    var f = inputFoto.files && inputFoto.files[0];
    if (!f || !pedidoAguardandoFoto) return;

    var idPedido = pedidoAguardandoFoto;
    pedidoAguardandoFoto = null;

    aviso("A enviar foto de entrega...", false);

    try {
      var comprimida = await comprimirImagem(f);
      var caminho = usuarioId + "/entregas/" + idPedido + "_" + Date.now() + ".jpg";

      var rUp = await fetch(MZ.url + "/storage/v1/object/fornecedor-fotos/" + caminho, {
        method: "POST",
        headers: {
          apikey: MZ.key,
          Authorization: "Bearer " + token,
          "Content-Type": "image/jpeg",
          "x-upsert": "true"
        },
        body: comprimida
      });

      if (!rUp.ok) throw new Error("Falha ao enviar a foto.");

      var urlFoto = MZ.url + "/storage/v1/object/public/fornecedor-fotos/" + caminho;

      var r = await fetch(MZ.url + "/rest/v1/pedidos_revenda?id=eq." + encodeURIComponent(idPedido), {
        method: "PATCH",
        headers: cabecalhos({ "Content-Type": "application/json" }),
        body: JSON.stringify({ status: "entregue", foto_entrega: urlFoto })
      });

      if (!r.ok) {
        var erro = await r.json().catch(function () { return null; });
        throw new Error(erro && erro.message ? erro.message : "Erro ao marcar entregue.");
      }

      aviso("Pedido marcado como entregue com foto.", false);
      await carregarTudo();
    } catch (e) {
      aviso(e.message || "Erro ao enviar foto de entrega.", true);
    }
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciar);
  } else {
    iniciar();
  }

})();
