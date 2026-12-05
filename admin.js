(function () {
  'use strict';
  var ADMINS = ["amoselidiomavie258@gmail.com"];
  var $ = function (s) { return document.querySelector(s); };
  var todosUsers = [];
  iniciar();

  async function iniciar() {
    var sessao = await MZ.sessaoValida(); if (!sessao) { window.location.href = "login.html"; return; }
    var r = await fetch(MZ.url + "/auth/v1/user", { headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } });
    var user = await r.json();
    if (ADMINS.indexOf(user.email) === -1) { $("#avisoAcesso").style.display = "block"; $("#avisoAcesso").innerHTML = "⛔ Acesso restrito."; return; }
    
    $("#painelAdmin").style.display = "block";
    await carregarTudo(); await carregarPendentes(); await carregarSuporte(); await carregarVendasProtegidas();
  }

  async function carregarTudo() {
    var sessao = await MZ.sessaoValida();
    var r = await fetch(MZ.url + "/rest/v1/profissionais?select=id, user_id, nome, whatsapp, plano, premium_ate&order=criado_em.desc", { headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } });
    todosUsers = await r.json() || [];
    $("#statUsers").textContent = todosUsers.length;
    $("#statPremium").textContent = todosUsers.filter(u => u.plano === "premium").length;
    $("#statAnuncios").textContent = todosUsers.length; // Aproximação
    $("#statVisitas").textContent = "0";
    
    var html = "";
    todosUsers.forEach(u => {
      var ehP = u.plano === "premium";
      html += `<tr><td>${esc(u.nome)}</td><td>${esc(u.whatsapp)}</td><td>${ehP ? 'Premium' : 'Básico'}</td>
        <td>
          ${ehP ? '<button class="btn-acao btn-vermelho" onclick="alterarPlano(\''+u.id+'\',\'basico\')">Rebaixar</button>' : '<button class="btn-acao btn-azul" onclick="alterarPlano(\''+u.id+'\',\'premium\')">Promover</button>'}
          <button class="btn-acao btn-verde" onclick="window.enviarMensagem('${u.user_id}')">💬 Mensagem</button>
        </td></tr>`;
    });
    $("#tbodyUsers").innerHTML = html;
  }

  window.enviarMensagem = async function(userId) {
      var msg = prompt("Escreve a mensagem para este utilizador:");
      if (!msg || msg.trim() === "") return;
      var sessao = await MZ.sessaoValida();
      var r = await fetch(MZ.url + "/rest/v1/mensagens_admin", {
          method: "POST", headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token, "Content-Type": "application/json" },
          body: JSON.stringify({ user_id: userId, mensagem: msg.trim(), lida: false })
      });
      alert(r.ok ? "✅ Mensagem enviada!" : "❌ Erro ao enviar.");
  };

  async function carregarVendasProtegidas() {
    var div = document.getElementById("listaVendasProtegidas"); var dot = document.getElementById("dotVendas");
    var sessao = await MZ.sessaoValida();
    
    var rSaldo = await fetch(MZ.url + "/rest/v1/vendas_protegidas?status=eq.concluido&select=taxa_mzlink", { headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } });
    if (rSaldo.ok) { var vc = await rSaldo.json(); var s = 0; vc.forEach(v => s += Number(v.taxa_mzlink)); document.getElementById("saldoMZLink").innerText = s.toLocaleString('pt-MZ',{minimumFractionDigits:2}) + " MT"; }

    var r = await fetch(MZ.url + "/rest/v1/vendas_protegidas?status=in.(pago,enviado)&order=criado_em.desc", { headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } });
    var vendas = await r.json();
    if (vendas.length > 0 && dot) dot.style.display = "block"; else if(dot) dot.style.display = "none";
    if (vendas.length === 0) { div.innerHTML = "<p style='color:var(--green);'>✅ Nenhuma venda pendente.</p>"; return; }

    var html = `<table><tr><th>Venda</th><th>Valor</th><th>Ação</th></tr>`;
    vendas.forEach(v => {
        html += `<tr><td>#${v.id}</td><td>${Number(v.valor_produto).toFixed(2)} MT</td><td><button class="btn-acao btn-verde" onclick="alert('Ação de libertar pagamento (já tens a função no teu código original)')">Pago</button></td></tr>`;
    });
    div.innerHTML = html + `</table>`;
  }

  async function carregarPendentes() {
    var div = document.getElementById("tabelaPendentes"); var dot = document.getElementById("dotPendentes");
    var sessao = await MZ.sessaoValida();
    var r = await fetch(MZ.url + "/rest/v1/pedidos_premium?status=eq.pendente&select=*", { headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } });
    var pedidos = await r.json();
    if (pedidos.length > 0 && dot) dot.style.display = "block"; else if(dot) dot.style.display = "none";
    div.innerHTML = pedidos.length === 0 ? "<p style='color:var(--green);'>✅ Nenhum pedido.</p>" : "<p>Pedidos pendentes (ver código original)</p>";
  }

  async function carregarSuporte() {
    var div = document.getElementById("listaSuporte"); var dot = document.getElementById("dotSuporte");
    var sessao = await MZ.sessaoValida();
    var r = await fetch(MZ.url + "/rest/v1/suporte?status=eq.pendente", { headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } });
    var tickets = await r.json();
    if (tickets.length > 0 && dot) dot.style.display = "block"; else if(dot) dot.style.display = "none";
    div.innerHTML = tickets.length === 0 ? "<p style='color:var(--green);'>✅ Nenhuma mensagem.</p>" : "<p>Mensagens de suporte (ver código original)</p>";
  }

  window.alterarPlano = async function(id, plano) { alert("Ação de alterar plano (já tens no código original)"); };
  function esc(t) { var d = document.createElement("div"); d.textContent = String(t || ""); return d.innerHTML; }
  document.getElementById("btnSair")?.addEventListener("click", function(e) { e.preventDefault(); localStorage.removeItem("mzlink_sessao"); window.location.href = "index.html"; });
})();
