document.addEventListener("DOMContentLoaded", async function () {
    const listaDiv = document.getElementById("listaRecibos");

    let sessao = null;
    try { sessao = await MZ.sessaoValida(); } catch(e) {}
    
    if (!sessao || !sessao.access_token) {
        listaDiv.innerHTML = `
            <div class="empty-state">
                <p>Precisas de estar logado para ver as tuas compras.</p>
                <a href="login.html" class="btn-inicio">Fazer Login</a>
            </div>`;
        return;
    }

    try {
        const userRes = await fetch(MZ.url + "/auth/v1/user", { headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } });
        const user = await userRes.json();

        const vendasRes = await fetch(MZ.url + "/rest/v1/vendas_protegidas?comprador_id=eq." + user.id + "&order=criado_em.desc", {
            headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token }
        });
        
        let vendas = await vendasRes.json();

        if (!Array.isArray(vendas) || vendas.length === 0) {
            listaDiv.innerHTML = `
                <div class="empty-state">
                    <p>Ainda não fizeste nenhuma compra protegida.</p>
                    <a href="index.html" class="btn-inicio">Explorar Produtos</a>
                </div>`;
            return;
        }

        const prodIds = vendas.map(v => v.produto_id).filter(id => id);
        const vendedorIds = vendas.map(v => v.vendedor_id).filter(id => id);
        let mapProdutos = {}; let mapVendedores = {};

        if (prodIds.length > 0) {
            const rProds = await fetch(MZ.url + "/rest/v1/profissionais?id=in.(" + prodIds.join(',') + ")&select=id,tipo", { headers: { apikey: MZ.key } });
            if (rProds.ok) { const prods = await rProds.json(); prods.forEach(p => mapProdutos[p.id] = p.tipo); }
        }

        if (vendedorIds.length > 0) {
            const rVends = await fetch(MZ.url + "/rest/v1/profissionais?user_id=in.(" + vendedorIds.join(',') + ")&select=user_id,nome&categoria=eq.loja", { headers: { apikey: MZ.key } });
            if (rVends.ok) { const vends = await rVends.json(); vends.forEach(v => mapVendedores[v.user_id] = v.nome); }
        }

        listaDiv.innerHTML = "";
        
        vendas.forEach(venda => {
            const nomeProduto = mapProdutos[venda.produto_id] || "Produto #" + venda.produto_id;
            const nomeVendedor = mapVendedores[venda.vendedor_id] || "Vendedor MZLINK";
            const data = new Date(venda.criado_em).toLocaleDateString('pt-MZ');
            
            let statusClass = "status-pendente";
            let statusTexto = "Aguarda Confirmação";
            let acoesHTML = "";

            // Se o status for 'disputa', o comprovativo guarda o motivo
            let motivoDisputa = "";
            if (venda.status === "disputa" && venda.comprovativo.startsWith("DISPUTA:")) {
                motivoDisputa = venda.comprovativo.replace("DISPUTA: ", "");
            }

            if (venda.status === "pendente") { 
                statusClass = "status-pendente"; statusTexto = "Aguarda Confirmação"; 
                acoesHTML = `<p style="font-size:0.8rem; color:var(--text-muted); text-align:center; margin-top:10px;">O Admin está a verificar o teu comprovativo.</p>`;
            }
            else if (venda.status === "pago") { 
                statusClass = "status-pago"; statusTexto = "Pago"; 
                acoesHTML = `<p style="font-size:0.8rem; color:var(--text-muted); text-align:center; margin-top:10px;">O vendedor foi notificado para entregar o produto.</p>`;
            }
            else if (venda.status === "enviado") { 
                statusClass = "status-enviado"; statusTexto = "Enviado"; 
                acoesHTML = `
                    <div style="display:flex; gap:10px; margin-top:15px;">
                        <button onclick="confirmarRececao('${venda.id}')" style="flex:1; background:var(--green); color:white; border:none; padding:12px; border-radius:8px; font-weight:700; cursor:pointer;">Recebi o Produto</button>
                        <button onclick="abrirDisputa('${venda.id}')" style="flex:1; background:var(--surface); color:var(--red); border:1px solid var(--red); padding:12px; border-radius:8px; font-weight:700; cursor:pointer;">Tenho um Problema</button>
                    </div>`;
            }
            else if (venda.status === "entregue") { 
                statusClass = "status-pago"; statusTexto = "Entregue"; 
                acoesHTML = `<p style="font-size:0.8rem; color:var(--text-muted); text-align:center; margin-top:10px;">À espera que o Admin liberte o pagamento.</p>`;
            }
            else if (venda.status === "concluido") { 
                statusClass = "status-concluido"; statusTexto = "Concluído"; 
                acoesHTML = `<p style="font-size:0.8rem; color:var(--green); text-align:center; margin-top:10px; font-weight:bold;">Compra finalizada com sucesso.</p>`;
            }
            else if (venda.status === "disputa") { 
                statusClass = "status-cancelado"; statusTexto = "Em Disputa"; 
                acoesHTML = `
                    <div style="background:rgba(220,38,38,0.1); border:1px solid var(--red); padding:10px; border-radius:8px; margin-top:10px;">
                        <p style="font-size:0.8rem; color:var(--red); font-weight:bold; margin:0;">A nossa equipa está a analisar o teu caso.</p>
                        <p style="font-size:0.75rem; color:var(--text-muted); margin-top:5px;">Motivo: "${motivoDisputa}"</p>
                    </div>`;
            }
            else if (venda.status === "cancelado") { 
                statusClass = "status-cancelado"; statusTexto = "Reembolsado"; 
                acoesHTML = `<p style="font-size:0.8rem; color:var(--red); text-align:center; margin-top:10px; font-weight:bold;">O teu dinheiro foi devolvido.</p>`;
            }

            const valorTotal = Math.round(venda.valor_total);

            listaDiv.innerHTML += `
                <div class="recibo-card">
                    <div class="recibo-header">
                        <div class="recibo-info">
                            <h3>${nomeProduto}</h3>
                            <p>Pedido #${venda.id} • ${data}</p>
                        </div>
                        <span class="status-badge ${statusClass}">${statusTexto}</span>
                    </div>
                    
                    <div class="recibo-detalhes">
                        <div class="detalhe-item">
                            <p>Vendedor</p>
                            <strong>${nomeVendedor}</strong>
                        </div>
                        <div class="detalhe-item">
                            <p>Total Pago</p>
                            <strong class="valor-total">${valorTotal} MT</strong>
                        </div>
                    </div>

                    <div class="recibo-footer">
                        <p>Comprovativo: <strong>${venda.status === "disputa" ? "Em análise" : venda.comprovativo}</strong></p>
                    </div>
                    
                    ${acoesHTML}
                </div>
            `;
        });

    } catch (erro) {
        console.error("Erro ao carregar compras:", erro);
        listaDiv.innerHTML = `<div class="empty-state"><p>Erro de ligação. Tenta novamente mais tarde.</p></div>`;
    }
});

// ===== CONFIRMAR RECEÇÃO =====
window.confirmarRececao = async function(vendaId) {
    if (!confirm("Confirmas que já recebeste o produto em bom estado? O dinheiro será libertado para o vendedor.")) return;
    
    let sessao = await MZ.sessaoValida();
    try {
        const r = await fetch(MZ.url + "/rest/v1/vendas_protegidas?id=eq." + vendaId, {
            method: "PATCH",
            headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token, "Content-Type": "application/json" },
            body: JSON.stringify({ status: "entregue" })
        });
        
        if (r.ok) {
            alert("Obrigado! O vendedor foi notificado e vai receber o pagamento.");
            location.reload();
        } else {
            alert("Erro ao confirmar. Tenta novamente.");
        }
    } catch (e) { alert("Erro de ligação."); }
};

// ===== ABRIR DISPUTA =====
window.abrirDisputa = async function(vendaId) {
    const motivo = prompt("Descreve o problema (ex: produto avariado, não recebi o produto, produto diferente):");
    if (!motivo || motivo.trim() === "") return;

    let sessao = await MZ.sessaoValida();
    try {
        const r = await fetch(MZ.url + "/rest/v1/vendas_protegidas?id=eq." + vendaId, {
            method: "PATCH",
            headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token, "Content-Type": "application/json" },
            body: JSON.stringify({ status: "disputa", comprovativo: "DISPUTA: " + motivo.trim() })
        });
        
        if (r.ok) {
            alert("O teu problema foi enviado ao Admin. Vamos contactar-te em breve.");
            location.reload();
        } else {
            alert("Erro ao abrir disputa.");
        }
    } catch (e) { alert("Erro de ligação."); }
};
