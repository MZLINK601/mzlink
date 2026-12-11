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
    
    await Promise.all([
        carregarTudo(),
        carregarPagamentosPendentes(), 
        carregarDisputas(),
        carregarPendentes(),
        carregarAnuncios(),
        carregarSuporte(),
        carregarVendasProtegidas()
    ]);

    // LIGAR A PESQUISA E O FILTRO DE PLANO
    document.getElementById('busca')?.addEventListener('input', filtrarEExibirUsuarios);
    document.getElementById('filtroPlano')?.addEventListener('change', filtrarEExibirUsuarios);
  }

  function formatarData(dataStr) {
      if (!dataStr) return "";
      var d = new Date(dataStr);
      return String(d.getDate()).padStart(2, '0') + "/" + String(d.getMonth() + 1).padStart(2, '0') + "/" + d.getFullYear();
  }

  // ===== UTILIZADORES =====
  async function carregarTudo() {
    var sessao = await MZ.sessaoValida();
    var r = await fetch(MZ.url + "/rest/v1/profissionais?select=id, user_id, nome, whatsapp, criado_em, plano, premium_ate&order=criado_em.desc", { headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } });
    if (!r.ok) return;
    
    todosUsers = await r.json() || [];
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
    if (!lista.length) { tbody.innerHTML = '<tr><td colspan="4">Nenhum utilizador encontrado.</td></tr>'; return; }
    
    var html = "";
    var agora = new Date();
    
    lista.forEach(function(u) {
      var temPlanoPremium = u.plano === "premium";
      var dataExpiracao = u.premium_ate ? new Date(u.premium_ate) : null;
      var isPremiumValido = temPlanoPremium && (!dataExpiracao || dataExpiracao > agora);
      
      var textoPlano = "Básico";
      var corPlano = "var(--text-muted)";
      
      if (isPremiumValido) {
          textoPlano = "Premium";
          corPlano = "var(--gold)";
          if (dataExpiracao) textoPlano += "<br><small style='color:var(--text-muted); font-weight:normal;'>Até " + formatarData(u.premium_ate) + "</small>";
      } else if (temPlanoPremium && dataExpiracao && dataExpiracao <= agora) {
          textoPlano = "Expirado";
          corPlano = "var(--red)";
          textoPlano += "<br><small style='color:var(--text-muted); font-weight:normal;'>Expirou " + formatarData(u.premium_ate) + "</small>";
      }
      
      var botaoAcao = isPremiumValido 
          ? '<button class="btn-acao btn-vermelho" onclick="alterarPlano(\'' + esc(u.id) + '\', \'rebaixar\')" style="margin-right:5px;">Rebaixar</button>' 
          : '<button class="btn-acao btn-azul" onclick="alterarPlano(\'' + esc(u.id) + '\', \'promover\')" style="margin-right:5px;">Promover</button>';

      html += "<tr><td><strong>" + (esc(u.nome) || "—") + "</strong></td><td>" + (esc(u.whatsapp) || "—") + "</td><td><span style='color:" + corPlano + "; font-weight:bold;'>" + textoPlano + "</span></td><td>" + botaoAcao + '<button class="btn-acao btn-verde" onclick="window.enviarMensagem(\'' + esc(u.user_id) + '\')">Mensagem</button>' + "</td></tr>";
    });
    tbody.innerHTML = html;
  }

  // ===== FILTRAR UTILIZADORES =====
  function filtrarEExibirUsuarios() {
    var termo = (document.getElementById('busca')?.value || "").toLowerCase().trim();
    var plano = document.getElementById('filtroPlano')?.value || "";

    var listaFiltrada = todosUsers.filter(function(u) {
        var nome = String(u.nome || "").toLowerCase();
        var whatsapp = String(u.whatsapp || "").toLowerCase();
        var bateTermo = !termo || nome.includes(termo) || whatsapp.includes(termo);
        
        var isPremium = u.plano === "premium";
        var batePlano = !plano || (plano === "premium" && isPremium) || (plano === "basico" && !isPremium);

        return bateTermo && batePlano;
    });

    renderTabela(listaFiltrada);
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

  // ===== PAGAMENTOS POR CONFIRMAR =====
  async function carregarPagamentosPendentes() {
    var div = document.getElementById("listaPagamentosPendentes"); 
    var dot = document.getElementById("dotPagamentos");
    if (!div) return;

    try {
        var sessao = await MZ.sessaoValida();
        var r = await fetch(MZ.url + "/rest/v1/vendas_protegidas?status=eq.pendente&order=criado_em.desc", { headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } });
        
        if (!r.ok) throw new Error("Erro na rede");
        
        var vendas = await r.json();
        if (!Array.isArray(vendas)) vendas = [];

        if (vendas.length === 0) { 
            if (dot) dot.style.display = "none";
            div.innerHTML = "<p style='color:var(--green); font-weight:bold;'>Nenhum pagamento por confirmar.</p>"; 
            return; 
        }

        if (dot) dot.style.display = "block";

        var prodsIds = vendas.map(v => v.produto_id).filter(id => id);
        var mapProds = {};
        
        if (prodsIds.length > 0) {
            var rProds = await fetch(MZ.url + "/rest/v1/profissionais?id=in.(" + prodsIds.join(',') + ")&select=id,tipo", { headers: { apikey: MZ.key } });
            if (rProds.ok) {
                var prods = await rProds.json();
                prods.forEach(p => mapProds[p.id] = p.tipo);
            }
        }

        var html = `<table><tr><th>Produto</th><th>Valor Total</th><th>Comprovativo</th><th>Ação</th></tr>`;
        
        vendas.forEach(v => {
            var nomeProduto = mapProds[v.produto_id] || "Produto #" + v.produto_id;
            html += `<tr>
                <td style="font-weight:bold;">${esc(nomeProduto)}</td>
                <td style="color:var(--green); font-weight:bold;">${Math.round(v.valor_total)} MT</td>
                <td style="color:var(--gold); font-family:monospace;">${esc(v.comprovativo)}</td>
                <td>
                    <button class="btn-acao btn-verde" onclick="window.aprovarPagamento('${v.id}')">Confirmar</button>
                    <button class="btn-acao btn-vermelho" onclick="window.cancelarPagamento('${v.id}')">Cancelar</button>
                </td>
            </tr>`;
        });
        div.innerHTML = html + `</table>`;

    } catch (e) { 
        console.error("Erro pagamentos:", e);
        div.innerHTML = "<p style='color:red; font-weight:bold;'>Erro ao carregar. Recarrega a página.</p>";
        if (dot) dot.style.display = "none";
    }
  }

  window.aprovarPagamento = async function(vendaId) {
    if (!confirm("Confirmas que o SMS é válido e o dinheiro entrou na conta?")) return;
    var sessao = await MZ.sessaoValida();
    
    try {
        var r = await fetch(MZ.url + "/rest/v1/vendas_protegidas?id=eq." + vendaId, {
            method: "PATCH", 
            headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token, "Content-Type": "application/json" },
            body: JSON.stringify({ status: "pago" })
        });

        if (r.ok) {
            alert("✅ Pagamento confirmado!");
            location.reload();
        } else { alert("Erro ao confirmar."); }
    } catch (e) { alert("Erro de ligação."); }
  };

  window.cancelarPagamento = async function(vendaId) {
    if (!confirm("Cancelar este pedido? O stock será devolvido ao vendedor.")) return;
    var sessao = await MZ.sessaoValida();
    
    try {
        var r = await fetch(MZ.url + "/rest/v1/vendas_protegidas?id=eq." + vendaId, {
            method: "PATCH", 
            headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token, "Content-Type": "application/json" },
            body: JSON.stringify({ status: "cancelado" })
        });

        if (r.ok) {
            alert("Pedido cancelado e stock devolvido.");
            location.reload();
        } else { alert("Erro ao cancelar."); }
    } catch (e) { alert("Erro de ligação."); }
  };

  // ===== DISPUTAS =====
  async function carregarDisputas() {
    var div = document.getElementById("listaDisputas"); 
    var dot = document.getElementById("dotDisputas");
    if (!div) return;

    try {
        var sessao = await MZ.sessaoValida();
        var r = await fetch(MZ.url + "/rest/v1/vendas_protegidas?status=eq.disputa&order=criado_em.desc", { headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } });
        
        if (!r.ok) throw new Error();
        
        var vendas = await r.json();
        if (!Array.isArray(vendas)) vendas = [];

        if (vendas.length === 0) { 
            if (dot) dot.style.display = "none";
            div.innerHTML = "<p style='color:var(--green); font-weight:bold;'>Nenhuma disputa em aberto.</p>"; 
            return; 
        }

        if (dot) dot.style.display = "block";

        var prodsIds = vendas.map(v => v.produto_id).filter(id => id);
        var mapProds = {};
        
        if (prodsIds.length > 0) {
            var rProds = await fetch(MZ.url + "/rest/v1/profissionais?id=in.(" + prodsIds.join(',') + ")&select=id,tipo", { headers: { apikey: MZ.key } });
            if (rProds.ok) {
                var prods = await rProds.json();
                prods.forEach(p => mapProds[p.id] = p.tipo);
            }
        }

        var html = `<table><tr><th>Produto</th><th>Motivo</th><th>Valor</th><th>Ação</th></tr>`;
        
        vendas.forEach(v => {
            var nomeProduto = mapProds[v.produto_id] || "Produto #" + v.produto_id;
            var motivo = v.comprovativo.startsWith("DISPUTA:") ? v.comprovativo.replace("DISPUTA: ", "") : v.comprovativo;
            
            html += `<tr>
                <td style="font-weight:bold;">${esc(nomeProduto)}<br><small style="color:var(--text-muted);">#${v.id}</small></td>
                <td style="color:var(--red); font-size:0.8rem; max-width:150px;">${esc(motivo)}</td>
                <td style="color:var(--blue); font-weight:bold;">${Math.round(v.valor_total)} MT</td>
                <td>
                    <button class="btn-acao btn-vermelho" onclick="window.reembolsarComprador('${v.id}')" style="margin-bottom:5px;">Reembolsar</button>
                    <button class="btn-acao btn-verde" onclick="window.libertarPagamento('${v.id}', '${v.whatsapp_vendedor}')">Pagar Vendedor</button>
                </td>
            </tr>`;
        });
        div.innerHTML = html + `</table>`;

    } catch (e) { 
        div.innerHTML = "<p style='color:red;'>Erro ao carregar disputas.</p>";
        if (dot) dot.style.display = "none";
    }
  }

  window.reembolsarComprador = async function(vendaId) {
    if (!confirm("Confirmas o reembolso? O dinheiro volta ao comprador e o stock é devolvido.")) return;
    var sessao = await MZ.sessaoValida();
    
    try {
        var r = await fetch(MZ.url + "/rest/v1/vendas_protegidas?id=eq." + vendaId, {
            method: "PATCH", 
            headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token, "Content-Type": "application/json" },
            body: JSON.stringify({ status: "cancelado" })
        });

        if (r.ok) {
            alert("Reembolso efetuado! O stock foi devolvido.");
            location.reload();
        } else { alert("Erro ao reembolsar."); }
    } catch (e) { alert("Erro de ligação."); }
  };

  // ===== VENDAS PROTEGIDAS (A LIBERTAR) =====
  async function carregarVendasProtegidas() {
    var divVendas = document.getElementById("listaVendasProtegidas");
    var divSaldo = document.getElementById("saldoMZLink");
    var dot = document.getElementById("dotVendas");

    try {
        var sessao = await MZ.sessaoValida();

        var rSaldo = await fetch(MZ.url + "/rest/v1/vendas_protegidas?status=eq.concluido&select=taxa_mzlink", { headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } });
        if (rSaldo.ok) {
            var vc = await rSaldo.json();
            var saldoTotal = 0;
            vc.forEach(v => saldoTotal += Number(v.taxa_mzlink));
            if (divSaldo) divSaldo.innerText = Math.round(saldoTotal) + " MT";
        }

        var r = await fetch(MZ.url + "/rest/v1/vendas_protegidas?status=in.(pago,enviado,entregue)&order=criado_em.desc", { headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } });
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

        var html = `<table><tr><th>Produto</th><th>Vendedor</th><th>Valor</th><th>Ação</th></tr>`;
        vendas.forEach(function(v) {
            var nomeProduto = mapProdutos[v.produto_id] || "Produto #" + v.produto_id;
            var nomeVendedor = mapVendedores[v.vendedor_id] || "Vendedor";
            
            let avisoCliente = v.status === 'entregue' ? '<br><small style="color:var(--green); font-weight:bold;">CLIENTE CONFIRMOU RECEÇÃO</small>' : '';

            html += `<tr>
                <td style="font-weight: 700;">${esc(nomeProduto)}<br><small style="color: var(--green);">#${v.id}</small>${avisoCliente}</td>
                <td><div style="font-weight: 600;">${esc(nomeVendedor)}</div><small style="color: var(--text-muted); font-size: 0.7rem;">${esc(v.whatsapp_vendedor)}</small></td>
                <td style="font-weight: 700; color: var(--blue);">${Math.round(v.valor_produto)} MT</td>
                <td style="text-align:center;"><button class="btn-acao btn-verde" onclick="window.libertarPagamento('${v.id}', '${v.whatsapp_vendedor}')">Pago</button></td>
            </tr>`;
        });
        html += `</table>`;
        divVendas.innerHTML = html;

    } catch (e) { }
  }

  window.libertarPagamento = async function(vendaId, whatsappVendedor) {
    if (!confirm("Confirmas que já enviaste o dinheiro ao vendedor? Isto conclui a venda.")) return;
    var sessao = await MZ.sessaoValida();
    
    try {
        var r = await fetch(MZ.url + "/rest/v1/vendas_protegidas?id=eq." + vendaId, {
            method: "PATCH", headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token, "Content-Type": "application/json" },
            body: JSON.stringify({ status: "concluido" })
        });

        if (r.ok) {
            if (whatsappVendedor) {
                let numLimpo = String(whatsappVendedor).replace(/\D/g, "");
                if (numLimpo && !numLimpo.startsWith("258")) numLimpo = "258" + numLimpo;
                const msgZap = encodeURIComponent(`MZLINK: Venda #${vendaId} concluida! O teu dinheiro foi enviado. Obrigado!`);
                const usarWhatsApp = confirm("Pagamento libertado!\n\nNotificar vendedor via WhatsApp?");
                if (usarWhatsApp) window.open(`https://wa.me/${numLimpo}?text=${msgZap}`, "_blank");
            } else {
                alert("Pagamento libertado!");
            }
            location.reload();
        } else { alert("Erro."); }
    } catch (e) { alert("Erro de ligação."); }
  };

  // ===== SAQUE =====
  window.abrirModalSaque = async function() {
      var valorStr = prompt("Quanto queres sacar? (MT)");
      if (!valorStr || isNaN(valorStr) || Number(valorStr) <= 0) return;
      var numero = prompt("Para que número vais receber? (M-Pesa/e-Mola)");
      if (!numero) return;

      var valor = Math.round(Number(valorStr));
      var sessao = await MZ.sessaoValida();
      
      try {
          var r = await fetch(MZ.url + "/rest/v1/saques_mzlink", {
              method: "POST", headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token, "Content-Type": "application/json" },
              body: JSON.stringify({ valor: valor, metodo: "M-Pesa", numero: numero, status: "pendente" })
          });
          if (r.ok) { alert("✅ Saque de " + valor + " MT registado para o número " + numero); } 
          else { alert("❌ Erro ao registar saque."); }
      } catch (e) { alert("❌ Erro de ligação."); }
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
            html += `<tr><td>${esc(a.nome)}</td><td style="color:var(--green); font-weight:bold;">${Math.round(a.preco || 0)} MT</td><td>${a.stock || 0}</td>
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

  function esc(t) { var d = document.createElement("div"); d.textContent = String(t == null ? "" : t); return d.innerHTML; }

  var btnSair = $("#btnSair");
  if (btnSair) { btnSair.addEventListener("click", function (e) { e.preventDefault(); if (typeof MZ.limparSessao === "function") MZ.limparSessao(); localStorage.removeItem("mzlink_sessao"); window.location.href = "index.html"; }); }

})();
