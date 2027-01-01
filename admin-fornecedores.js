/* ============================================================
   MZLINK · Admin de Fornecedores (com Selo Verificado)
   ============================================================ */

(function injetarEstiloVerif() {
  if (document.getElementById("mz-verif-style")) return;
  var st = document.createElement("style");
  st.id = "mz-verif-style";
  st.innerHTML =
    ".pill-verificado{background:rgba(212,175,55,0.18)!important;color:#f3dc8a!important;border:1px solid rgba(212,175,55,0.45)!important;}" +
    ".forn-pills{display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end;}";
  document.head.appendChild(st);
})();

(async function () {
  'use strict';

  var telaCarregando = document.getElementById("telaCarregando");
  var telaSemPermissao = document.getElementById("telaSemPermissao");
  var painelAdmin = document.getElementById("painelAdmin");
  var btnRecarregar = document.getElementById("btnRecarregarAdmin");

  var listaProdutosEl = document.getElementById("listaProdutosAdmin");
  var listaFornecedoresEl = document.getElementById("listaFornecedores");
  var msgProdutos = document.getElementById("msgProdutosAdmin");
  var msgFornecedores = document.getElementById("msgFornecedoresAdmin");
  var botoesFiltro = document.querySelectorAll("#filtrosProdutos .filtro-btn");

  var token = null;
  var fornecedoresCache = [];
  var taxasCache = [];
  var produtosCache = [];
  var filtroAtual = "pendente";

  function mostrarTela(qual) {
    [telaCarregando, telaSemPermissao, painelAdmin].forEach(function (el) {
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

  function avisoProduto(texto, erro) {
    msgProdutos.textContent = texto || "";
    msgProdutos.className = "mz-msg " + (erro ? "erro" : "ok");
  }

  function avisoFornecedor(texto, erro) {
    msgFornecedores.textContent = texto || "";
    msgFornecedores.className = "mz-msg " + (erro ? "erro" : "ok");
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
      if (rAdm.ok) {
        var val = await rAdm.json();
        ehAdmin = (val === true);
      }
    } catch (e) {}

    if (!ehAdmin) {
      try {
        var rUser = await fetch(MZ.url + "/auth/v1/user", { headers: cabecalhos() });
        if (rUser.ok) {
          var user = await rUser.json();
          var rCheck = await fetch(
            MZ.url + "/rest/v1/admins?select=user_id&user_id=eq." + encodeURIComponent(user.id),
            { headers: cabecalhos() }
          );
          if (rCheck.ok) {
            var rows = await rCheck.json();
            ehAdmin = rows && rows.length > 0;
          }
        }
      } catch (e) {}
    }

    if (!ehAdmin) {
      mostrarTela(telaSemPermissao);
      return;
    }

    mostrarTela(painelAdmin);
    await carregarTudo();
  }

  async function carregarTudo() {
    try {
      var rForn = await fetch(MZ.url + "/rest/v1/fornecedores?order=criado_em.desc", { headers: cabecalhos() });
      var rTaxas = await fetch(MZ.url + "/rest/v1/taxas_entrega?select=*", { headers: cabecalhos() });
      var rProd = await fetch(MZ.url + "/rest/v1/produtos_revenda?order=criado_em.desc", { headers: cabecalhos() });

      fornecedoresCache = rForn.ok ? await rForn.json() : [];
      taxasCache = rTaxas.ok ? await rTaxas.json() : [];
      produtosCache = rProd.ok ? await rProd.json() : [];

      renderizarFornecedores();
      renderizarProdutos();
    } catch (e) {
      console.error(e);
      avisoProduto("Erro ao carregar dados.", true);
      avisoFornecedor("Erro ao carregar dados.", true);
    }
  }

  function obterFornecedor(id) {
    return fornecedoresCache.find(function (f) { return String(f.id) === String(id); }) || null;
  }

  function obterTaxaZona(fornecedorId, zona) {
    var t = taxasCache.find(function (x) {
      return String(x.fornecedor_id) === String(fornecedorId) && x.zona === zona;
    });
    if (!t || t.valor_entrega === null || t.valor_entrega === undefined) return null;
    return Number(t.valor_entrega);
  }

  function ouvirFiltros() {
    botoesFiltro.forEach(function (btn) {
      btn.addEventListener("click", function () {
        botoesFiltro.forEach(function (b) { b.classList.remove("ativo"); });
        btn.classList.add("ativo");
        filtroAtual = btn.getAttribute("data-filtro") || "pendente";
        renderizarProdutos();
      });
    });
  }

  if (btnRecarregar) {
    btnRecarregar.addEventListener("click", async function () {
      btnRecarregar.disabled = true;
      btnRecarregar.textContent = "A atualizar...";
      await carregarTudo();
      btnRecarregar.disabled = false;
      btnRecarregar.textContent = "Atualizar dados";
    });
  }

  ouvirFiltros();

  function renderizarProdutos() {
    var lista = produtosCache.slice();

    if (filtroAtual === "revisao") {
      lista = lista.filter(function (p) { return p.requer_revisao === true; });
    } else if (filtroAtual !== "todos") {
      lista = lista.filter(function (p) { return p.status === filtroAtual; });
    }

    if (!lista.length) {
      listaProdutosEl.innerHTML = '<p class="sub">Nenhum produto neste filtro.</p>';
      return;
    }

    listaProdutosEl.innerHTML = "";

    lista.forEach(function (item) {
      var forn = obterFornecedor(item.fornecedor_id);
      var fornNome = forn ? forn.nome_loja : "Fornecedor desconhecido";
      var fornZona = forn ? forn.zona : "—";

      var fotoHtml = (item.fotos && item.fotos.length > 0)
        ? '<a href="' + esc(item.fotos[0]) + '" onclick="return abrirFotoAdmin(this.href, event)"><img src="' + esc(item.fotos[0]) + '" alt=""></a>'
        : '<div class="prod-sem-foto">Sem foto</div>';

      var revisaoBadge = item.requer_revisao
        ? '<span class="badge b-revisao">Requer revisão</span>'
        : "";

      var motivoHtml = (item.status === "rejeitado" && item.motivo_rejeicao)
        ? '<p class="prod-meta" style="color:#f87171;">Motivo: ' + esc(item.motivo_rejeicao) + '</p>'
        : "";

      var botoes = "";
      if (item.status !== "aprovado") {
        botoes += '<button type="button" class="mz-btn mz-btn-green" data-aprovar="' + item.id + '">Aprovar</button>';
        botoes += '<button type="button" class="mz-btn mz-btn-red" data-rejeitar="' + item.id + '">Rejeitar</button>';
      } else {
        botoes += '<button type="button" class="mz-btn mz-btn-red" data-rejeitar="' + item.id + '">Suspender / Rejeitar</button>';
      }

      var div = document.createElement("div");
      div.className = "prod-item" + (item.status === "aprovado" ? " aprovado-item" : "");
      div.innerHTML =
        fotoHtml +
        '<div class="prod-info">' +
          '<h4>' + esc(item.nome) + '</h4>' +
          '<p class="prod-meta">' +
            esc(item.categoria) + ' · Stock: ' + Number(item.quantidade || 0) +
            ' · Zona: ' + esc(item.zona || fornZona) + '<br>' +
            'Fornecedor: <strong>' + esc(fornNome) + '</strong><br>' +
            'Preço do fornecedor: <strong>' + formatarMT(item.preco_fornecedor) + '</strong> (transporte incluído)' +
          '</p>' +
          '<div>' +
            '<span class="badge b-' + esc(item.status) + '">' + esc(item.status) + '</span>' +
            revisaoBadge +
          '</div>' +
          motivoHtml +
          '<div class="prod-acoes">' +
            '<div class="prod-botoes">' + botoes + '</div>' +
          '</div>' +
        '</div>';

      listaProdutosEl.appendChild(div);
    });

    listaProdutosEl.querySelectorAll("[data-aprovar]").forEach(function (btn) {
      btn.addEventListener("click", function () { aprovarProduto(btn.getAttribute("data-aprovar"), btn); });
    });

    listaProdutosEl.querySelectorAll("[data-rejeitar]").forEach(function (btn) {
      btn.addEventListener("click", function () { rejeitarProduto(btn.getAttribute("data-rejeitar"), btn); });
    });
  }

     async function aprovarProduto(id, btn) {
    var prod = produtosCache.find(function (p) { return String(p.id) === String(id); });
    if (!prod) return;

    var forn = obterFornecedor(prod.fornecedor_id);
    if (!forn) { avisoProduto("Fornecedor não encontrado.", true); return; }
    if (!forn.ativo) { avisoProduto("Ativa primeiro o fornecedor antes de aprovar o produto.", true); return; }

    btn.disabled = true;
    btn.textContent = "A aprovar...";
    avisoProduto("", false);

    try {
      var r = await fetch(MZ.url + "/rest/v1/produtos_revenda?id=eq." + encodeURIComponent(id), {
        method: "PATCH",
        headers: cabecalhos({ "Content-Type": "application/json" }),
        body: JSON.stringify({ status: "aprovado", motivo_rejeicao: null })
      });

      if (!r.ok) {
        var erro = await r.json().catch(function () { return null; });
        throw new Error(erro && erro.message ? erro.message : "Não foi possível aprovar.");
      }

      avisoProduto("Produto aprovado.", false);
      await carregarTudo();
    } catch (err) {
      avisoProduto(err.message || "Erro ao aprovar.", true);
      btn.disabled = false;
      btn.textContent = "Aprovar";
    }
  }

  async function rejeitarProduto(id, btn) {
    var motivo = window.prompt("Motivo da rejeição (obrigatório):", "");
    if (motivo === null) return;
    motivo = motivo.trim();
    if (!motivo) {
      avisoProduto("Escreve o motivo da rejeição.", true);
      return;
    }

    btn.disabled = true;
    btn.textContent = "A rejeitar...";
    avisoProduto("", false);

    try {
      var r = await fetch(MZ.url + "/rest/v1/produtos_revenda?id=eq." + encodeURIComponent(id), {
        method: "PATCH",
        headers: cabecalhos({ "Content-Type": "application/json" }),
        body: JSON.stringify({ status: "rejeitado", motivo_rejeicao: motivo })
      });

      if (!r.ok) throw new Error("Não foi possível rejeitar.");

      avisoProduto("Produto rejeitado.", false);
      await carregarTudo();
    } catch (err) {
      avisoProduto(err.message || "Erro ao rejeitar.", true);
      btn.disabled = false;
      btn.textContent = "Rejeitar";
    }
  }

  function renderizarFornecedores() {
    if (!fornecedoresCache.length) {
      listaFornecedoresEl.innerHTML = '<p class="sub">Ainda não há fornecedores registados.</p>';
      return;
    }

    listaFornecedoresEl.innerHTML = "";

    fornecedoresCache.forEach(function (f) {
      var ativo = f.ativo === true;
      var verificado = f.verificado === true;

      var pillAtivo = ativo
        ? '<span class="pill pill-ativo">Ativo</span>'
        : '<span class="pill pill-inativo">Inativo</span>';

      var pillVerif = verificado
        ? '<span class="pill pill-verificado">Verificado</span>'
        : "";

      var taxaMaputo = obterTaxaZona(f.id, "Maputo");
      var taxaMatola = obterTaxaZona(f.id, "Matola");

      var div = document.createElement("div");
      div.className = "forn-item";
      div.innerHTML =
        '<div class="forn-cabeca">' +
          '<div>' +
            '<div class="forn-nome">' + esc(f.nome_loja) + '</div>' +
            '<div class="forn-meta">' + esc(f.zona) + ' · ' + esc(f.email || "sem email") + '</div>' +
          '</div>' +
          '<div class="forn-pills">' + pillAtivo + pillVerif + '</div>' +
        '</div>' +
        '<div class="taxas-acoes">' +
          '<button type="button" class="mz-btn ' + (ativo ? 'mz-btn-red' : 'mz-btn-green') + '" data-toggle-forn="' + f.id + '">' +
            (ativo ? 'Desativar fornecedor' : 'Ativar fornecedor') +
          '</button>' +
          '<button type="button" class="mz-btn ' + (verificado ? 'mz-btn-outline' : 'mz-btn-gold') + '" data-toggle-verif="' + f.id + '">' +
            (verificado ? 'Remover verificado' : 'Marcar como verificado') +
          '</button>' +
        '</div>' +
        '<div class="taxas-grid">' +
          '<div>' +
            '<label class="mz-label" for="taxa_maputo_' + f.id + '">Entrega Maputo (MT)</label>' +
            '<input type="number" min="0" step="1" class="mz-input" id="taxa_maputo_' + f.id + '" ' +
              'placeholder="Por definir" value="' + (taxaMaputo === null ? '' : taxaMaputo) + '">' +
          '</div>' +
          '<div>' +
            '<label class="mz-label" for="taxa_matola_' + f.id + '">Entrega Matola (MT)</label>' +
            '<input type="number" min="0" step="1" class="mz-input" id="taxa_matola_' + f.id + '" ' +
              'placeholder="Por definir" value="' + (taxaMatola === null ? '' : taxaMatola) + '">' +
          '</div>' +
          '<div class="taxa-guardar-wrap">' +
            '<button type="button" class="mz-btn mz-btn-gold mz-btn-full" data-guardar-taxas="' + f.id + '">Guardar taxas</button>' +
          '</div>' +
        '</div>';

      listaFornecedoresEl.appendChild(div);
    });

    listaFornecedoresEl.querySelectorAll("[data-toggle-forn]").forEach(function (btn) {
      btn.addEventListener("click", async function () {
        var id = btn.getAttribute("data-toggle-forn");
        var f = obterFornecedor(id);
        if (!f) return;

        btn.disabled = true;
        btn.textContent = "A atualizar...";

        try {
          var r = await fetch(MZ.url + "/rest/v1/fornecedores?id=eq." + encodeURIComponent(id), {
            method: "PATCH",
            headers: cabecalhos({ "Content-Type": "application/json" }),
            body: JSON.stringify({ ativo: !f.ativo })
          });

          if (!r.ok) throw new Error();
          avisoFornecedor("Estado do fornecedor atualizado.", false);
          await carregarTudo();
        } catch (e) {
          avisoFornecedor("Erro ao atualizar fornecedor.", true);
          btn.disabled = false;
        }
      });
    });

    listaFornecedoresEl.querySelectorAll("[data-toggle-verif]").forEach(function (btn) {
      btn.addEventListener("click", async function () {
        var id = btn.getAttribute("data-toggle-verif");
        var f = obterFornecedor(id);
        if (!f) return;

        btn.disabled = true;
        btn.textContent = "A atualizar...";

        try {
          var r = await fetch(MZ.url + "/rest/v1/fornecedores?id=eq." + encodeURIComponent(id), {
            method: "PATCH",
            headers: cabecalhos({ "Content-Type": "application/json" }),
            body: JSON.stringify({ verificado: !f.verificado })
          });

          if (!r.ok) throw new Error();
          avisoFornecedor(f.verificado
            ? "Selo Verificado removido."
            : "Fornecedor marcado como Verificado.", false);
          await carregarTudo();
        } catch (e) {
          avisoFornecedor("Erro ao atualizar selo.", true);
          btn.disabled = false;
        }
      });
    });

    listaFornecedoresEl.querySelectorAll("[data-guardar-taxas]").forEach(function (btn) {
      btn.addEventListener("click", async function () {
        var id = btn.getAttribute("data-guardar-taxas");
        var inMaputo = document.getElementById("taxa_maputo_" + id);
        var inMatola = document.getElementById("taxa_matola_" + id);

        function lerValor(inp) {
          if (!inp) return null;
          var v = inp.value.trim();
          if (v === "") return null;
          var n = Math.round(Number(v));
          if (isNaN(n) || n < 0) return null;
          return n;
        }

        var valMaputo = lerValor(inMaputo);
        var valMatola = lerValor(inMatola);

        btn.disabled = true;
        btn.textContent = "A guardar...";

        try {
          var payload = [
            { fornecedor_id: id, zona: "Maputo", valor_entrega: valMaputo },
            { fornecedor_id: id, zona: "Matola", valor_entrega: valMatola }
          ];

          var r = await fetch(MZ.url + "/rest/v1/taxas_entrega?on_conflict=fornecedor_id,zona", {
            method: "POST",
            headers: cabecalhos({
              "Content-Type": "application/json",
              "Prefer": "resolution=merge-duplicates,return=minimal"
            }),
            body: JSON.stringify(payload)
          });

          if (!r.ok) {
            var err = await r.json().catch(function () { return null; });
            throw new Error(err && err.message ? err.message : "Erro ao guardar taxas.");
          }

          avisoFornecedor("Taxas guardadas com sucesso.", false);
          await carregarTudo();
        } catch (e) {
          avisoFornecedor(e.message || "Erro ao guardar taxas.", true);
          btn.disabled = false;
          btn.textContent = "Guardar taxas";
        }
      });
    });
  }

  window.abrirFotoAdmin = function (url, ev) {
    if (ev) { ev.preventDefault(); ev.stopPropagation(); }
    if (!url) return false;
    var modal = document.getElementById("modalFotoAdmin");
    var img = document.getElementById("imgFotoAdmin");
    if (!modal || !img) return false;
    img.src = url;
    modal.classList.add("visivel");
    return false;
  };

  window.fecharFotoAdmin = function (ev) {
    if (ev) ev.stopPropagation();
    var modal = document.getElementById("modalFotoAdmin");
    if (modal) modal.classList.remove("visivel");
  };

  document.addEventListener("keydown", function (e) {
    var modal = document.getElementById("modalFotoAdmin");
    if (!modal || !modal.classList.contains("visivel")) return;
    if (e.key === "Escape") fecharFotoAdmin();
  });

  await iniciar();

})();
