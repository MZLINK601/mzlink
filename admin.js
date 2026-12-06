(function () {
  'use strict';

  var ADMINS = ["amoselidiomavie258@gmail.com"];
  var $ = function (s) { return document.querySelector(s); };
  var todosUsers = [];

  iniciar();

  async function iniciar() {
    var sessao = await MZ.sessaoValida();
    if (!sessao) { window.location.href = "login.html"; return; }

    var r = await fetch(MZ.url + "/auth/v1/user", { headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } });
    if (!r.ok) { window.location.href = "login.html"; return; }
    var user = await r.json();

    if (ADMINS.indexOf(user.email) === -1) {
      var aviso = $("#avisoAcesso");
      aviso.style.display = "block";
      aviso.innerHTML = "⛔ Acesso restrito.<br><br>Esta conta (<strong>" + esc(user.email) + "</strong>) não é admin.";
      return;
    }

    $("#painelAdmin").style.display = "block";
    
    // Carrega tudo em paralelo para ser rápido
    await Promise.all([
        carregarTudo(),
        carregarPendentes(),
        carregarAnuncios(),
        carregarSuporte(),
        carregarVendasProtegidas()
    ]);
  }

  // ===== UTILIZADORES =====
  async function carregarTudo() {
    var sessao = await MZ.sessaoValida();
    var r = await fetch(MZ.url + "/rest/v1/profissionais?select=id, user_id, nome, whatsapp, criado_em, plano, premium_ate&order=criado_em.desc", { headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } });
    if (!r.ok) { $("#tbodyUsers").innerHTML = '<tr><td colspan="4" class="sem-resultados">Erro ao carregar.</td></tr>'; return; }
    
    var lista = await r.json();
    todosUsers = lista || [];
    $("#statUsers").textContent = todosUsers.length;
    $("#statPremium").textContent = todosUsers.filter(u => u.plano === "premium").length;
    
    await atualizarEstatisticasExtras(sessao);
    renderTabela(todosUsers);
  }

  async function atualizarEstatisticasExtras(sessao) {
    try {
        var rAnuncios = await fetch(MZ.url + "/rest/v1/profissionais?select=id", { headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } });
        if (rAnuncios.ok) { var anuncios = await rAnuncios.json(); $("#statAnuncios").textContent = anuncios.length; }
        
        var rVisitas = await fetch(MZ.url + "/rest/v1/visitas?select=id", { headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } });
        if (rVisitas.ok) { var visitas = await rVisitas.json(); $("#statVisitas").textContent = visitas.length; }
    } catch (e) { }
  }

  function renderTabela(lista) {
    var tbody = $("#tbodyUsers");
    if (!lista.length) { tbody.innerHTML = '<tr><td colspan="4">Nenhum utilizador.</td></tr>'; return; }
    var html = "";
    lista.forEach(function(u) {
      var ehPremium = u.plano === "premium";
      var textoPremium = "Premium";
      if (ehPremium && u.premium_ate) { textoPremium += " (até " + new Date(u.premium_ate).toLocaleDateString('pt-MZ') + ")"; }
      
      html += "<tr><td><strong>" + (esc(u.nome) || "—") + "</strong></td><td>" + (esc(u.whatsapp) || "—") + "</td><td><span style='color:" + (ehPremium ? 'var(--gold)' : 'var(--text-muted)') + "; font-weight:bold;'>" + (ehPremium ? textoPremium : "Básico") + "</span></td><td>" + 
              (ehPremium ? '<button class="btn-acao btn-vermelho" onclick="alterarPlano(\'' + esc(u.id) + '\', \'rebaixar\')" style="margin-right:5px;">Rebaixar</button>' : '<button class="btn-acao btn-azul" onclick="alterarPlano(\'' + esc(u.id) + '\', \'promover\')" style="margin-right:5px;">Promover</button>') + 
              '<button class="btn-acao btn-verde" onclick="window.enviarMensagem(\'' + esc(u.user_id) + '\')">Mensagem</button>' + 
              "</td></tr>";
    });
    tbody.innerHTML = html;
  }

  window.alterarPlano = async function(id, acao) {
    var novoPlano = acao === "promover" ? "premium" : "basico";
    if (!confirm(acao === "promover" ? "Promover a Premium por 30 dias?" : "Rebaixar para Básico?")) return;
    try {
      var sessao = await MZ.sessaoValida();
      var dataExpiracao = null;
      if (novoPlano === "premium") { var d = new Date(); d.setDate(d.getDate() + 30); dataExpiracao = d.toISOString(); }
      var r = await fetch(MZ.url + "/rest/v1/profissionais?id=eq." + encodeURIComponent(id), {
          method: "PATCH", headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token, "Content-Type": "application/json" },
          body: JSON.stringify({ plano: novoPlano, premium_ate: dataExpiracao })
      });
      if (!r.ok) { alert("Erro."); return; }
      alert("Atualizado!"); await carregarTudo();
    } catch (e) { alert("Erro de ligação."); }
  };

  window.enviarMensagem = async function(userId) {
      var msg = prompt("Escreve a mensagem para este utilizador:");
      if (!msg || msg.trim() === "") return;
      var sessao = await MZ.sessaoValida();
      var r = await fetch(MZ.url + "/rest/v1/mensagens_admin", {
          method: "POST", headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token, "Content-Type": "application/json" },
          body: JSON.stringify({ user_id: userId, mensagem: msg.trim(), lida: false })
      });
      alert(r.ok ? "Mensagem enviada!" : "Erro ao enviar.");
  };

  // ===== ANÚNCIOS =====
  async function carregarAnuncios() {
    var div = document.getElementById("listaAnuncios");
    try {
        var sessao = await MZ.sessaoValida();
        var r = await fetch(MZ.url + "/rest/v1/profissionais?select=id, nome, preco, stock, criado_em&order=criado_em.desc&limit=20", { headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } });
        var anuncios = await r.json();
        if (anuncios.length === 0) { div.innerHTML = "<p>Nenhum anúncio.</p>"; return; }
        
        var html = `<table><tr><th>Título</th><th>Preço</th><th>Stock</th><th>Ação</th></tr>`;
        anuncios.forEach(a => {
            html += `<tr><td>${esc(a.nome)}</td><td style="color:var(--green); font-weight:bold;">${esc(a.preco || 'A combinar')} MT</td><td>${a.stock || 0}</td>
            <td><button class="btn-acao btn-vermelho" onclick="window.apagarAnuncio('${a.id}')">Apagar</button></td></tr>`;
        });
        div.innerHTML = html + `</table>`;
    } catch (e) { div.innerHTML = "Erro."; }
  }

  window.apagarAnuncio = async function(id) {
    if (!confirm("Apagar este anúncio?")) return;
    var sessao = await MZ.sessaoValida();
    var r = await fetch(MZ.url + "/rest/v1/profissionais?id=eq." + id, { method: "DELETE", headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } });
    if (r.ok) { carregarAnuncios(); carregarTudo(); }
  };

  // ===== PEDIDOS PREMIUM =====
  async function carregarPendentes() {
    var div = document.getElementById("tabelaPendentes"); var dot = document.getElementById("dotPendentes");
    try {
      var sessao = await MZ.sessaoValida();
      var r = await fetch(MZ.url + "/rest/v1/pedidos_premium?status=eq.pendente&select=*", { headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } });
      var pedidos = await r.json();
      
      if (pedidos.length > 0 && dot) dot.style.display = "block"; else if (dot) dot.style.display = "none";
      if (pedidos.length === 0) { div.innerHTML = "<p style='color:var(--green);'>Nenhum pedido.</p>"; return; }
      
      var html = `<table><tr><th>Loja</th><th>Comprovativo</th><th>Ação</th></tr>`;
      pedidos.forEach(p => {
          html += `<tr><td>${esc(p.nome_loja)}</td><td style="color:var(--gold); font-weight:bold;">${esc(p.numero_comprovativo)}</td>
          <td><button class="btn-acao btn-verde" onclick="window.aprovarPremium('${p.id}', '${p.user_id}')">Aprovar</button></td></tr>`;
      });
      div.innerHTML = html + `</table>`;
    } catch (e) { }
  }

  window.aprovarPremium = async function(idPedido, userId) {
    if (!confirm("Ativar Premium?")) return;
    var sessao = await MZ.sessaoValida();
    await fetch(MZ.url + "/rest/v1/pedidos_premium?id=eq." + idPedido, { method: "PATCH", headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token, "Content-Type": "application/json" }, body: JSON.stringify({ status: "aprovado" }) });
    var d = new Date(); d.setDate(d.getDate() + 30);
    await fetch(MZ.url + "/rest/v1/profissionais?user_id=eq." + userId, { method: "PATCH", headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token, "Content-Type": "application/json" }, body: JSON.stringify({ plano: "premium", premium_ate: d.toISOString() }) });
    alert("Promovido!"); carregarTudo(); carregarPendentes(); 
  };

  // ===== SUPORTE =====
  async function carregarSuporte() {
    var div = document.getElementById("listaSuporte"); var dot = document.getElementById("dotSuporte");
    try {
        var sessao = await MZ.sessaoValida();
        var r = await fetch(MZ.url + "/rest/v1/suporte?status=eq.pendente&order=criado_em.desc", { headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } });
        var tickets = await r.json();
        
        if (tickets.length > 0 && dot) dot.style.display = "block"; else if (dot) dot.style.display = "none";
        if (tickets.length === 0) { div.innerHTML = "<p style='color:var(--green);'>Nenhuma mensagem.</p>"; return; }
        
        var html = `<table><tr><th>Email</th><th>Mensagem</th><th>Ação</th></tr>`;
        tickets.forEach(t => {
            html += `<tr><td style="font-size:0.75rem;">${esc(t.email)}</td><td>${esc(t.mensagem)}</td>
            <td><button class="btn-acao btn-verde" onclick="window.resolverTicket('${t.id}')">Resolver</button></td></tr>`;
        });
        div.innerHTML = html + `</table>`;
    } catch (e) { }
  }

  window.resolverTicket = async function(id) {
    if (!confirm("Marcar como resolvido?")) return;
    var sessao = await MZ.sessaoValida();
    await fetch(MZ.url + "/rest/v1/suporte?id=eq." + id, { method: "PATCH", headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token, "Content-Type": "application/json" }, body: JSON.stringify({ status: "resolvido" }) });
    carregarSuporte();
  };

  // ===== VENDAS PROTEGIDAS E SALDO =====
  async function carregarVendasProtegidas() {
    var divVendas = document.getElementById("listaVendasProtegidas");
    var divSaldo = document.getElementById("saldoMZLink");
    var dot = document.getElementById("dotVendas");

    try {
        var sessao = await MZ.sessaoValida();

        // Saldo
        var rSaldo = await fetch(MZ.url + "/rest/v1/vendas_protegidas?status=eq.concluido&select=taxa_mzlink", { headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } });
        if (rSaldo.ok) {
            var vc = await rSaldo.json();
            var saldoTotal = 0;
            vc.forEach(v => saldoTotal += Number(v.taxa_mzlink));
            if (divSaldo) divSaldo.innerText = saldoTotal.toLocaleString('pt-MZ', { minimumFractionDigits: 2 }) + " MT";
        }

        // Vendas Pendentes
        var r = await fetch(MZ.url + "/rest/v1/vendas_protegidas?status=in.(pago,enviado)&order=criado_em.desc", { headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } });
        var vendas = await r.json();

        if (vendas.length > 0 && dot) dot.style.display = "block"; else if (dot) dot.style.display = "none";
        if (vendas.length === 0) { divVendas.innerHTML = "<p style='color:var(--green);'>Nenhuma venda pendente.</p>"; return; }

        var produtosIds = vendas.map(v => v.produto_id).filter(id => id);
        var vendedoresIds = vendas.map(v => v.vendedor_id).filter(id => id);
        var mapProdutos = {}; var mapVendedores = {};

        if (produtosIds.length > 0) {
            var rProds = await fetch(MZ.url + "/rest/v1/profissionais?id=in.(" + produtosIds.join(',') + ")&select=id,tipo", { headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } });
            if (rProds.ok) { var prods = await rProds.json(); prods.forEach(p => mapProdutos[p.id] = p.tipo); }
        }
        if (vendedoresIds.length > 0) {
            var rVends = await fetch(MZ.url + "/rest/v1/profissionais?user_id=in.(" + vendedoresIds.join(',') + ")&select=user_id,nome", { headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } });
            if (rVends.ok) { var vends = await rVends.json(); vends.forEach(v => mapVendedores[v.user_id] = v.nome); }
        }

        var html = `<table>
            <tr><th>Produto</th><th>Vendedor</th><th>Valor</th><th>Ação</th></tr>`;

        vendas.forEach(function(v) {
            var nomeProduto = mapProdutos[v.produto_id] || "Produto #" + v.produto_id;
            var nomeVendedor = mapVendedores[v.vendedor_id] || "Vendedor";

            html += `<tr>
                <td style="font-weight: 700;">${esc(nomeProduto)}<br><small style="color: var(--green);">#${v.id}</small></td>
                <td><div style="font-weight: 600;">${esc(nomeVendedor)}</div><small style="color: var(--text-muted); font-size: 0.7rem;">${esc(v.whatsapp_vendedor)}</small></td>
                <td style="font-weight: 700; color: var(--blue);">${Number(v.valor_produto).toFixed(2)} MT</td>
                <td style="text-align:center;"><button class="btn-acao btn-verde" onclick="window.libertarPagamento('${v.id}', '${v.produto_id}', '${v.whatsapp_vendedor}')">Pago</button></td>
            </tr>`;
        });
        html += `</table>`;
        divVendas.innerHTML = html;

    } catch (e) { }
  }

  window.libertarPagamento = async function(vendaId, produtoId, whatsappVendedor) {
    if (!confirm("Confirmas que já enviaste o dinheiro ao vendedor? Isto conclui a venda e remove o stock restante.")) return;
    var sessao = await MZ.sessaoValida();
    
    try {
        // 1. Atualiza a venda para concluída
        var r1 = await fetch(MZ.url + "/rest/v1/vendas_protegidas?id=eq." + vendaId, {
            method: "PATCH", headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token, "Content-Type": "application/json" },
            body: JSON.stringify({ status: "concluido" })
        });

        // 2. Marca o produto como vendido/esgotado
        var r2 = await fetch(MZ.url + "/rest/v1/profissionais?id=eq." + produtoId, {
            method: "PATCH", headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token, "Content-Type": "application/json" },
            body: JSON.stringify({ vendido: true, stock: 0 })
        });

        if (r1.ok && r2.ok) {
            if (whatsappVendedor) {
                let numLimpo = String(whatsappVendedor).replace(/\D/g, "");
                if (numLimpo && !numLimpo.startsWith("258")) numLimpo = "258" + numLimpo;
                const msgZap = encodeURIComponent(`MZLINK: Venda #${vendaId} concluida! O teu dinheiro foi enviado. O anuncio foi removido. Obrigado!`);
                
                const usarWhatsApp = confirm("Pagamento libertado!\n\nComo queres notificar o vendedor?\n[OK] = WhatsApp\n[Cancelar] = Copiar SMS");
                
                if (usarWhatsApp) { window.open(`https://wa.me/${numLimpo}?text=${msgZap}`, "_blank"); } 
                else { await navigator.clipboard.writeText(`Número: ${numLimpo}\nMensagem: Venda #${vendaId} concluida! O teu dinheiro foi enviado.`); alert("Mensagem copiada!"); }
            } else {
                alert("Pagamento libertado!");
            }
            
            carregarVendasProtegidas(); 
            carregarTudo(); 
        } else { alert("Erro no banco de dados."); }
    } catch (e) { alert("Erro de ligação."); }
  };

  // ===== SAQUE DA CARTEIRA =====
  window.abrirModalSaque = async function() {
      var valorStr = prompt("Quanto queres sacar? (MT)");
      if (!valorStr || isNaN(valorStr) || Number(valorStr) <= 0) return;
      
      var numero = prompt("Para que número vais receber? (M-Pesa/e-Mola)");
      if (!numero) return;

      var valor = Number(valorStr);
      var sessao = await MZ.sessaoValida();
      
      try {
          var r = await fetch(MZ.url + "/rest/v1/saques_mzlink", {
              method: "POST",
              headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token, "Content-Type": "application/json" },
              body: JSON.stringify({ valor: valor, metodo: "M-Pesa", numero: numero, status: "pendente" })
          });
          if (r.ok) { alert("✅ Saque de " + valor.toFixed(2) + " MT registado para o número " + numero); } 
          else { alert("❌ Erro ao registar saque."); }
      } catch (e) { alert("❌ Erro de ligação."); }
  };

  function esc(t) { var d = document.createElement("div"); d.textContent = String(t == null ? "" : t); return d.innerHTML; }

  var btnSair = $("#btnSair");
  if (btnSair) { btnSair.addEventListener("click", function (e) { e.preventDefault(); if (typeof MZ.limparSessao === "function") MZ.limparSessao(); localStorage.removeItem("mzlink_sessao"); window.location.href = "index.html"; }); }

})();
