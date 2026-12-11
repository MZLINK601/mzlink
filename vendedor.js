function formatarPreco(valor) { return Number(valor).toLocaleString('pt-MZ', { minimumFractionDigits: 0, maximumFractionDigits: 0 }) + " MT"; }
function calcularValores(preco) { const base = Math.round(Number(preco) || 0); const taxa = Math.min(Math.round(base * 0.04), 500); return { base: base, taxa: taxa, total: base + taxa }; }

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

        const dataExp = perfilLoja.premium_ate ? new Date(perfilLoja.premium_ate) : null;
        const isPremium = perfilLoja.plano === "premium" && (!dataExp || dataExp > new Date());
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

            // VERIFICA SE É SERVIÇO
            const isServico = (item.categoria === "servicos" || item.categoria === "profissionais" || item.categoria === "instituicoes" || item.categoria === "empresas");

            // LÓGICA INTELIGENTE: Produtos têm urgência, Serviços têm disponibilidade
            let stockHTML = "";
            if (isServico) {
                stockHTML = stockAtual > 0 
                    ? `<p class="card-subtext" style="color:var(--green); font-weight:600;">Disponível</p>` 
                    : `<p class="card-subtext" style="color:var(--red); font-weight:600;">Indisponível</p>`;
            } else {
                if (stockAtual === 0) {
                    stockHTML = `<p class="card-subtext" style="color:var(--red); font-weight:600;">Esgotado</p>`;
                } else if (stockAtual === 1) {
                    stockHTML = `<p class="card-subtext" style="color:var(--red); font-weight:800; display:flex; align-items:center; gap:4px;">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg> 
                        Última unidade!</p>`;
                } else if (stockAtual <= 3) {
                    stockHTML = `<p class="card-subtext" style="color:#d97706; font-weight:700; display:flex; align-items:center; gap:4px;">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg> 
                        Só restam ${stockAtual} unidades!</p>`;
                } else {
                    stockHTML = `<p class="card-subtext" style="color:var(--blue); font-weight:600;">${stockAtual} em stock</p>`;
                }
            }

            let precoHTML = ""; let botoesHTML = "";

            if (item.preco && Number(item.preco) > 0) {
                const precoFinal = calcularValores(item.preco).total;
                precoHTML = `<p class="card-price">${formatarPreco(precoFinal)}</p><p class="card-subtext">Proteção MZLINK</p>${stockHTML}`;
                
                if (stockAtual <= 0) {
                    botoesHTML = `<button type="button" class="btn-card" style="background:#cbd5e1; color:#475569; cursor:not-allowed;" disabled>Esgotado</button>`;
                } else {
                    botoesHTML = `<button onclick="iniciarCompraProtegida('${item.id}')" class="btn-card btn-comprar">Comprar</button>`;
                }
            } else {
                precoHTML = `<p class="card-price" style="color:var(--text-muted); font-size:1rem;">Preço a combinar</p>${stockHTML}`;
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

function fecharModalPagamento() { const m = document.getElementById('modalPagamento'); if (m) m.style.display = 'none'; }

let produtoAtualCompra = null; let valorAtualCompra = 0;

window.iniciarCompraProtegida = async function(produtoId) {
    const modal = document.getElementById('modalPagamento');
    if (!modal) return;
    
    const item = (window.dados || []).find(d => String(d.id) === String(produtoId)); 
    if (!item) { 
        const res = await fetch(`https://uuswtafwkgrzmzbkgnjq.supabase.co/rest/v1/profissionais?id=eq.${produtoId}`, { headers: { apikey: "sb_publishable_vd6DmOxZuXD0cVhIJMtbfQ_-8cWtU7P" }});
        const data = await res.json();
        if (data.length > 0) window.dados = [data[0]];
    }
    
    const prod = (window.dados || []).find(d => String(d.id) === String(produtoId));
    if (!prod) return alert("Produto não encontrado.");

    let sessao = null; try { sessao = JSON.parse(localStorage.getItem("mzlink_sessao")); } catch(e) {}
    if (!sessao) { alert("Precisas de estar logado."); window.location.href = "login.html"; return; }
    
    produtoAtualCompra = produtoId; 
    valorAtualCompra = calcularValores(prod.preco).total;
    document.getElementById('valorTotalPagamento').innerText = formatarPreco(valorAtualCompra);
    document.getElementById('inputComprovativoCompra').value = ""; 
    document.getElementById('modalPagamento').style.display = 'flex';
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
        const prod = await (await fetch(SUPABASE_URL + "/rest/v1/profissionais?id=eq." + produtoAtualCompra + "&select=whatsapp", { headers: { apikey: SUPABASE_KEY } })).json();
        
        const venda = await fetch(SUPABASE_URL + "/rest/v1/vendas_protegidas", {
            method: "POST", headers: { "apikey": SUPABASE_KEY, "Authorization": "Bearer " + sessao.access_token, "Content-Type": "application/json" },
            body: JSON.stringify({ produto_id: produtoAtualCompra, comprovativo: comprovativo, whatsapp_comprador: user.email, whatsapp_vendedor: prod[0].whatsapp })
        });

        if (venda.ok) {
            alert("Pedido enviado! A nossa equipa vai verificar o comprovativo.");
            fecharModalPagamento();
        } else { const err = await venda.json(); throw new Error(err.message || "Erro."); }
    } catch (err) { alert(err.message || "Erro ao processar."); } finally { this.innerText = "Confirmar Pagamento"; this.disabled = false; }
});

function fecharModalOrcamento() { const m = document.getElementById('modalOrcamento'); if (m) m.style.display = 'none'; }
document.getElementById('btnEnviarOrcamento')?.addEventListener('click', function() { alert("Orçamento enviado via WhatsApp (simulação)"); fecharModalOrcamento(); });
