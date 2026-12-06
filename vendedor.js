document.addEventListener("DOMContentLoaded", async function () {
    const SUPABASE_URL = "https://uuswtafwkgrzmzbkgnjq.supabase.co";
    const SUPABASE_KEY = "sb_publishable_vd6DmOxZuXD0cVhIJMtbfQ_-8cWtU7P";

    const lojaProfile = document.getElementById("lojaProfile");
    const results = document.getElementById("results");
    const urlParams = new URLSearchParams(window.location.search);
    const vendedorId = urlParams.get('id');

    if (!vendedorId) { lojaProfile.innerHTML = "<h2>Vendedor não encontrado.</h2><a href='index.html' class='btn-loja' style='background:var(--dark-green); margin-top:20px;'>Voltar</a>"; return; }

    try {
        const res = await fetch(SUPABASE_URL + `/rest/v1/profissionais?user_id=eq.${vendedorId}&order=criado_em.desc`, { headers: { apikey: SUPABASE_KEY } });
        const todosDados = await res.json();

        if (todosDados.length === 0) { lojaProfile.innerHTML = "<h2>Loja sem anúncios.</h2>"; return; }

        const perfilLoja = todosDados.find(item => item.categoria === 'loja') || todosDados[0];
        const listaAnuncios = todosDados.filter(item => item.categoria !== 'loja' && item.vendido !== true);

        const isPremium = perfilLoja.plano === "premium";
        const inicial = perfilLoja.nome.charAt(0).toUpperCase();
        let numLoja = String(perfilLoja.whatsapp || "").replace(/\D/g, "");
        if (numLoja && !numLoja.startsWith("258")) numLoja = "258" + numLoja;
        const msgLoja = encodeURIComponent("Olá " + perfilLoja.nome + ", vi a sua loja no MZLINK e gostaria de falar consigo.");

        lojaProfile.innerHTML = `
            <div class="loja-avatar">${inicial}</div>
            <h1 class="loja-nome">${perfilLoja.nome} <span class="${isPremium ? 'badge-premium' : 'badge-basico'}">${isPremium ? 'PREMIUM' : 'Básico'}</span></h1>
            <div class="loja-info"><span>📍 ${perfilLoja.local}</span></div>
            <div class="loja-acoes"><a href="https://wa.me/${numLoja}?text=${msgLoja}" target="_blank" class="btn-loja">Falar com a Loja</a></div>
        `;

        results.innerHTML = ""; 
        if (listaAnuncios.length === 0) { results.innerHTML = "<p style='text-align:center; color:var(--text-muted); grid-column: 1/-1;'>Este vendedor ainda não tem produtos.</p>"; }

        listaAnuncios.forEach(item => {
            const fotos = item.fotos || [];
            const imgHTML = fotos.length > 0 ? `<img src="${fotos[0]}" loading="lazy">` : `<div style="height:100%; background:var(--surface-2); display:flex; align-items:center; justify-content:center; color:var(--text-muted); font-size:0.8rem;">Sem foto</div>`;
            
            const stockAtual = item.stock !== null && item.stock !== undefined ? Number(item.stock) : 1;

            let precoHTML = ""; let botoesHTML = "";

            if (item.preco && Number(item.preco) > 0) {
                const precoBase = Number(item.preco); let taxa = precoBase * 0.04; if (taxa > 500) taxa = 500; const precoFinal = precoBase + taxa;
                
                let stockHTML = stockAtual > 0 ? `<p class="card-subtext" style="color:var(--blue); font-weight:600;">${stockAtual} em stock</p>` : `<p class="card-subtext" style="color:var(--red); font-weight:600;">Esgotado</p>`;
                precoHTML = `<p class="card-price">${formatarPreco(precoFinal)}</p><p class="card-subtext">Proteção MZLINK</p>${stockHTML}`;
                
                if (stockAtual <= 0) {
                    botoesHTML = `<button type="button" class="btn-card" style="background:#cbd5e1; color:#475569; cursor:not-allowed;" disabled>Esgotado</button>`;
                } else {
                    botoesHTML = `<button onclick="iniciarCompraProtegida('${item.id}', ${precoFinal})" class="btn-card btn-comprar">Comprar</button>`;
                }
            } else {
                precoHTML = `<p class="card-price" style="color:var(--text-muted); font-size:1rem;">Preço a combinar</p>`;
                botoesHTML = `<a href="https://wa.me/${numLoja}" class="btn-card btn-orcamento" target="_blank" style="text-decoration:none;">Orçamento</a>`;
            }

            results.innerHTML += `
                <div class="result-card">
                    <div class="card-image-wrapper"><div class="foto-principal-card">${imgHTML}</div></div>
                    <div class="card-info">
                        <div><h3 class="card-title">${item.tipo}</h3><div style="margin: 4px 0;"><span class="card-tag">${item.estado || 'Usado'}</span></div></div>
                        <div>${precoHTML}<div class="card-actions">${botoesHTML}</div></div>
                    </div>
                </div>
            `;
        });

    } catch (erro) { console.error(erro); lojaProfile.innerHTML = "<h2>Erro ao carregar a loja.</h2>"; }
});

function formatarPreco(valor) { return Number(valor).toLocaleString('pt-MZ', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " MT"; }
function fecharModalPagamento() { document.getElementById('modalPagamento').style.display = 'none'; }

let produtoAtualCompra = null; let valorAtualCompra = 0;

window.iniciarCompraProtegida = function(produtoId, valorTotal) {
    let sessao = null; try { sessao = JSON.parse(localStorage.getItem("mzlink_sessao")); } catch(e) {}
    if (!sessao) { alert("Precisas de estar logado."); window.location.href = "login.html"; return; }
    produtoAtualCompra = produtoId; valorAtualCompra = valorTotal;
    document.getElementById('valorTotalPagamento').innerText = formatarPreco(valorTotal);
    document.getElementById('inputComprovativoCompra').value = ""; document.getElementById('modalPagamento').style.display = 'flex';
};

document.getElementById('btnConfirmarPagamento')?.addEventListener('click', async function() {
    const comprovativo = document.getElementById('inputComprovativoCompra').value.trim();
    if (!comprovativo) return alert("Cola o código do comprovativo.");
    this.innerText = "A processar..."; this.disabled = true;
    try {
        let sessao = JSON.parse(localStorage.getItem("mzlink_sessao"));
        const SUPABASE_URL = "https://uuswtafwkgrzmzbkgnjq.supabase.co";
        const SUPABASE_KEY = "sb_publishable_vd6DmOxZuXD0cVhIJMtbfQ_-8cWtU7P";

        const user = await (await fetch(SUPABASE_URL + "/auth/v1/user", { headers: { apikey: SUPABASE_KEY, Authorization: "Bearer " + sessao.access_token } })).json();
        const prod = await (await fetch(SUPABASE_URL + "/rest/v1/profissionais?id=eq." + produtoAtualCompra + "&select=user_id,whatsapp,stock", { headers: { apikey: SUPABASE_KEY } })).json();
        
        const venda = await fetch(SUPABASE_URL + "/rest/v1/vendas_protegidas", {
            method: "POST", headers: { "apikey": SUPABASE_KEY, "Authorization": "Bearer " + sessao.access_token, "Content-Type": "application/json" },
            body: JSON.stringify({ produto_id: produtoAtualCompra, comprador_id: user.id, vendedor_id: prod[0].user_id, valor_produto: valorAtualCompra / 1.04, taxa_mzlink: valorAtualCompra - (valorAtualCompra / 1.04), valor_total: valorAtualCompra, status: "pago", comprovativo, whatsapp_comprador: user.email, whatsapp_vendedor: prod[0].whatsapp })
        });

        if (venda.ok) {
            // DESCONTO DE STOCK
            const stockAtual = prod[0].stock !== null ? Number(prod[0].stock) : 1;
            const novoStock = Math.max(0, stockAtual - 1);
            
            await fetch(SUPABASE_URL + "/rest/v1/profissionais?id=eq." + produtoAtualCompra, {
                method: "PATCH", headers: { "apikey": SUPABASE_KEY, "Authorization": "Bearer " + sessao.access_token, "Content-Type": "application/json" },
                body: JSON.stringify({ stock: novoStock, vendido: novoStock <= 0 })
            });

            alert("Pagamento Confirmado! O stock foi atualizado.");
            fecharModalPagamento();
            location.reload();
        } else { throw new Error(); }
    } catch (err) { alert("Erro ao processar."); } finally { this.innerText = "Confirmar Pagamento"; this.disabled = false; }
});

function fecharModalOrcamento() { const m = document.getElementById('modalOrcamento'); if (m) m.style.display = 'none'; }
document.getElementById('btnEnviarOrcamento')?.addEventListener('click', function() { alert("Orçamento enviado via WhatsApp (simulação)"); fecharModalOrcamento(); });
