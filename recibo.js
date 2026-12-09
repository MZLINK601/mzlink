document.addEventListener("DOMContentLoaded", async function () {
    const listaDiv = document.getElementById("listaRecibos");

    // 1. Verificar Sessão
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
        // 2. Buscar os dados do utilizador
        const userRes = await fetch(MZ.url + "/auth/v1/user", { headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } });
        const user = await userRes.json();

        // 3. Buscar todas as vendas onde este utilizador é o comprador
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

        // 4. Buscar os nomes dos produtos e vendedores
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

        // 5. Desenhar os recibos no ecrã
        listaDiv.innerHTML = "";
        
        vendas.forEach(venda => {
            const nomeProduto = mapProdutos[venda.produto_id] || "Produto #" + venda.produto_id;
            const nomeVendedor = mapVendedores[venda.vendedor_id] || "Vendedor MZLINK";
            const data = new Date(venda.criado_em).toLocaleDateString('pt-MZ');
            
            // Formatar o status
            let statusClass = "status-pendente";
            let statusTexto = "Pendente";
            
            if (venda.status === "pago") { statusClass = "status-pago"; statusTexto = "Pago"; }
            else if (venda.status === "enviado") { statusClass = "status-enviado"; statusTexto = "Enviado"; }
            else if (venda.status === "concluido") { statusClass = "status-concluido"; statusTexto = "Concluído"; }
            else if (venda.status === "cancelado") { statusClass = "status-cancelado"; statusTexto = "Cancelado"; }

            // Formatar valor sem centavos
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
                        <p>Comprovativo enviado: <strong>${venda.comprovativo}</strong></p>
                    </div>
                </div>
            `;
        });

    } catch (erro) {
        console.error("Erro ao carregar compras:", erro);
        listaDiv.innerHTML = `
            <div class="empty-state">
                <p>Erro de ligação. Tenta novamente mais tarde.</p>
            </div>`;
    }
});
