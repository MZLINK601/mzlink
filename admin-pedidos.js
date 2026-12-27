/* ============================================================
   MZLINK · Admin de Pedidos de Revenda
   ============================================================ */

(async function () {
  'use strict';

  var telaCarregando = document.getElementById("telaCarregando");
  var telaSemPermissao = document.getElementById("telaSemPermissao");
  var painelPedidos = document.getElementById("painelPedidos");
  var listaEl = document.getElementById("listaAdminPedidos");
  var msgEl = document.getElementById("msgAdminPedidos");
  var btnRecarregar = document.getElementById("btnRecarregarPedidos");

  var token = null;
  var afiliadosMap = {};

  function mostrarTela(qual) {
    [telaCarregando, telaSemPermissao, painelPedidos].forEach(function (el) {
      if (el) el.classList.add("bloco-oculto");
    });
    if (qual) qual.classList.remove("bloco-oculto");
  }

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
    if (!sessao || !sessao.access_token) {
      window.location.href = "login.html";
      return;
    }
    token = sessao.access_token;

    var ehAdmin = false;
    try {
      var rAdm = await fetch(MZ.url + "/rest/v1/rpc/is_admin", {
        method: "POST",
        headers: cabecalhos({ "Content-Type": "application/json" }),
        body: "{}"
      });
      if (rAdm.ok) ehAdmin = (await rAdm.json()) === true;
    } catch (e) {}

    if (!ehAdmin) {
      mostrarTela(telaSemPermissao);
      return;
    }

    mostrarTela(painelPedidos);
    await correrFecho48h();
    await carregarPedidos();
  }

  async function correrFecho48h() {
    try {
      await fetch(MZ.url + "/rest/v1/rpc/fechar_pedidos_entregues_48h", {
        method: "POST",
        headers: cabecalhos({ "Content-Type": "application/json" }),
        body: "{}"
      });
    } catch (e) {}
  }

  async function carregarPedidos() {
    listaEl.innerHTML = '<p class="sub">A carregar pedidos...</p>';
    aviso("", false);

    try {
      var rAf = await fetch(MZ.url + "/rest/v1/afiliados?select=id,nome,telefone_pagamento", {
        headers: cabecalhos()
      });
      if (rAf.ok) {
        var listaAf = await rAf.json();
        afiliadosMap = {};
        listaAf.forEach(function (a) { afiliadosMap[String(a.id)] = a; });
      }
    } catch (e) {}

    try {
      var r = await fetch(MZ.url + "/rest/v1/pedidos_revenda?order=criado_em.desc", {
        headers: cabecalhos()
      });
      if (!r.ok) throw new Error();
      var pedidos = await r.json();
      renderizar(pedidos);
    } catch (e) {
      listaEl.innerHTML = '<p class="sub">Erro ao carregar pedidos.</p>';
    }
  }

  function renderizar(pedidos) {
    if (!pedidos || !pedidos.length) {
      listaEl.innerHTML = '<p class="sub">Ainda não existem pedidos.</p>';
      return;
    }

    listaEl.innerHTML = "";

    pedidos.forEach(function (p) {
      var div = document.createElement("div");
      div.className = "ped-item";

      var clienteHtml =
        '<p class="ped-meta"><strong>Cliente:</strong> ' + esc(p.comprador_nome) +
        ' · <strong>WhatsApp:</strong> ' + esc(p.comprador_whatsapp) +
        '<br><strong>Bairro:</strong> ' + esc(p.comprador_bairro) +
        '<br><strong>Comprovativo:</strong> ' + esc(p.comprovativo) +
        (p.ref_codigo ? ' · <strong>Ref:</strong> ' + esc(p.ref_codigo) : '') + '</p>';

      var finHtml =
        '<div class="ped-fin">' +
          'Total cliente: <strong>' + formatarMT(p.preco_publico_total) + '</strong><br>' +
          'Fornecedor: ' + formatarMT(p.parte_fornecedor) +
            (p.pago_fornecedor_feito ? ' (pago)' : ' (pendente)') + '<br>' +
          'Afiliado: ' + formatarMT(p.parte_afiliado) +
            (p.pago_afiliado_feito ? ' (pago)' : ' (pendente)') + '<br>' +
          'MZLINK: <strong>' + formatarMT(p.parte_mzlink) + '</strong>' +
        '</div>';

      var fotoHtml = p.foto_entrega
        ? '<p class="ped-meta"><a href="' + esc(p.foto_entrega) + '" target="_blank" rel="noopener" style="color:#93c5fd; text-decoration:underline;">Ver foto de entrega</a></p>'
        : "";

      var motivoHtml = p.motivo_disputa
        ? '<p class="ped-meta" style="color:#fca5a5;"><strong>Motivo da disputa:</strong> ' + esc(p.motivo_disputa) + '</p>'
        : "";

      var acoes = "";
      if (p.status === "aguarda_confirmacao") {
        acoes += '<button type="button" class="mz-btn mz-btn-green" data-acao="confirmar_pagamento" data-id="' + p.id + '">Confirmar pagamento</button>';
      }

      if (["confirmado", "pago"].indexOf(p.status) !== -1) {
        if (!p.pago_fornecedor_feito) {
          acoes += '<button type="button" class="mz-btn mz-btn-gold" data-acao="pago_fornecedor" data-id="' + p.id + '">Marcar pago ao fornecedor</button>';
        }
        if (Number(p.parte_afiliado) > 0 && !p.pago_afiliado_feito) {
          acoes += '<button type="button" class="mz-btn mz-btn-gold" data-acao="pago_afiliado" data-id="' + p.id + '">Marcar pago ao afiliado</button>';
        }
        if (p.status !== "pago") {
          acoes += '<button type="button" class="mz-btn mz-btn-green" data-acao="marcar_pago" data-id="' + p.id + '">Concluir como Pago</button>';
        }
      }

      if (Number(p.parte_afiliado || 0) > 0 && (p.status === "confirmado" || p.status === "pago" || p.pago_afiliado_feito === true)) {
        var af = afiliadosMap[String(p.afiliado_id)];
        var tel = af && af.telefone_pagamento ? String(af.telefone_pagamento).replace(/\D/g, "") : "";
        if (tel && tel.indexOf("258") !== 0) tel = "258" + tel;
        if (tel) {
          var msgAviso = "Pedido concluido! Parabens! A sua comissao de " +
            formatarMT(p.parte_afiliado) + " (pedido " + (p.codigo_pedido || p.id) +
            ") ja esta disponivel na sua conta MZLINK. Continue vendendo!";
          var linkZap = "https://wa.me/" + tel + "?text=" + encodeURIComponent(msgAviso);
          acoes += '<a class="mz-btn mz-btn-gold" target="_blank" rel="noopener" href="' + linkZap + '" style="text-decoration:none;">Enviar Parabens (WhatsApp)</a>';
        }
      }

      if (p.status === "em_disputa") {
        acoes += '<button type="button" class="mz-btn mz-btn-green" data-acao="confirmar_disputa" data-id="' + p.id + '">Libertar para fornecedor</button>';
        acoes += '<button type="button" class="mz-btn mz-btn-red" data-acao="cancelar_disputa" data-id="' + p.id + '">Reembolsar / Cancelar</button>';
        acoes += '<button type="button" class="mz-btn mz-btn-outline" data-acao="devolvido_disputa" data-id="' + p.id + '">Marcar devolvido</button>';
      }

      if (p.status === "entregue") {
        acoes += '<button type="button" class="mz-btn mz-btn-outline" data-acao="confirmar_manual" data-id="' + p.id + '">Confirmar recepção manualmente</button>';
      }

      div.innerHTML =
        '<div class="ped-top">' +
          '<div>' +
            '<div class="ped-codigo">' + esc(p.codigo_pedido || ("#" + p.id)) + '</div>' +
            '<p class="ped-meta">Produto #' + esc(p.produto_id) + ' · ' + esc(p.status) + '</p>' +
          '</div>' +
          '<span class="badge b-' + esc(p.status) + '">' + esc(p.status) + '</span>' +
        '</div>' +
        clienteHtml +
        finHtml +
        fotoHtml +
        motivoHtml +
        (acoes ? '<div class="acoes">' + acoes + '</div>' : '');

      listaEl.appendChild(div);
    });

    listaEl.querySelectorAll("[data-acao]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        executarAcao(btn.getAttribute("data-acao"), btn.getAttribute("data-id"), btn);
      });
    });
  }

     async function executarAcao(acao, id, btn) {
    if (acao === "confirmar_pagamento") {
      var ok = window.confirm("Confirma na tua carteira M-Pesa/e-Mola que o dinheiro entrou. Não confirmes só pela captura do cliente.");
      if (!ok) {
        btn.disabled = false;
        return;
      }
    }

    btn.disabled = true;
    var txt = btn.textContent;
    btn.textContent = "A atualizar...";
    aviso("", false);

    var body = {};
    if (acao === "confirmar_pagamento") body = { status: "pago_retido" };
    else if (acao === "pago_fornecedor") body = { pago_fornecedor_feito: true };
    else if (acao === "pago_afiliado") body = { pago_afiliado_feito: true };
    else if (acao === "marcar_pago") body = { status: "pago" };
    else if (acao === "confirmar_disputa") body = { status: "confirmado" };
    else if (acao === "cancelar_disputa") body = { status: "cancelado", motivo_cancelamento: "Reembolsado pelo Admin" };
    else if (acao === "devolvido_disputa") body = { status: "devolvido" };
    else if (acao === "confirmar_manual") body = { status: "confirmado" };

    try {
      var r = await fetch(MZ.url + "/rest/v1/pedidos_revenda?id=eq." + encodeURIComponent(id), {
        method: "PATCH",
        headers: cabecalhos({ "Content-Type": "application/json" }),
        body: JSON.stringify(body)
      });
      if (!r.ok) {
        var erro = await r.json().catch(function () { return null; });
        throw new Error(erro && erro.message ? erro.message : "Erro ao atualizar.");
      }

      aviso("Pedido atualizado.", false);
      await carregarPedidos();
    } catch (e) {
      aviso(e.message || "Erro ao atualizar pedido.", true);
      btn.disabled = false;
      btn.textContent = txt;
    }
  }

  if (btnRecarregar) {
    btnRecarregar.addEventListener("click", async function () {
      btnRecarregar.disabled = true;
      btnRecarregar.textContent = "A atualizar...";
      await correrFecho48h();
      await carregarPedidos();
      btnRecarregar.disabled = false;
      btnRecarregar.textContent = "Atualizar pedidos";
    });
  }

  await iniciar();

})();
