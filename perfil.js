document.addEventListener("DOMContentLoaded", async function () {
    if (typeof MZ === "undefined" || !MZ.sessaoValida) return;
    const sessao = await MZ.sessaoValida();
    if (!sessao || !sessao.access_token) { window.location.href = "login.html"; return; }

    try {
        const userRes = await fetch(MZ.url + "/auth/v1/user", { headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } });
        const user = await userRes.json();
        const perfilRes = await fetch(MZ.url + "/rest/v1/profissionais?user_id=eq." + user.id + "&limit=1", { headers: { apikey: MZ.key, Authorization: "Bearer " + sessao.access_token } });
        const perfil = (await perfilRes.json())[0] || null;

        renderizarPerfil(user, perfil);
        carregarMensagens(user.id);
        carregarVendas(user.id);
    } catch (e) { document.getElementById("conteudo").innerHTML = "Erro ao carregar."; }
});

function renderizarPerfil(user, perfil) {
    const nome = perfil?.nome || "Utilizador";
    const isPremium = perfil?.plano === "premium";
    const plano = isPremium ? "premium" : "basico";
    
    document.getElementById("conteudo").innerHTML = `
        <div class="hero">
            <div class="avatar-grande ${isPremium ? 'premium' : ''}">${nome.charAt(0).toUpperCase()}</div>
            <h1>${nome}</h1>
            <p class="email">${user.email}</p>
            <div class="plano-badge ${plano}">${isPremium ? "👑 MEMBRO PREMIUM" : "Conta Básica"}</div>
        </div>
        <div class="saldo-grid">
            <div class="saldo-card pendente"><p>A Receber</p><h3 id="saldoPendente">0,00 MT</h3></div>
            <div class="saldo-card recebido"><p>Recebido</p><h3 id="saldoRecebido">0,00 MT</h3></div>
        </div>
        <div class="card">
            <h2>Informações</h2>
            <div class="campo"><div><label>Nome</label><span class="valor">${nome}</span></div></div>
            <div class="campo"><div><label>WhatsApp</label><span class="valor">${perfil?.whatsapp || 'N/D'}</span></div></div>
            <div class="campo"><div><label>Email</label><span class="valor">${user.email}</span></div></div>
        </div>
        <div class="card">
            <h2>Ações</h2>
            <a href="index.html" class="btn-acao principal">Ir para o Início</a>
            <button onclick="localStorage.removeItem('mzlink_sessao'); window.location.href='index.html'" class="btn-acao sair">Sair</button>
        </div>
    `;
}

async function carregarMensagens(userId) {
    const r = await fetch(MZ.url + "/rest/v1/mensagens_admin?user_id=eq." + userId + "&order=criado_em.desc", { headers: { apikey: MZ.key, Authorization: "Bearer " + (await MZ.sessaoValida()).access_token } });
    const msgs = await r.json();
    
    if (msgs.length > 0) {
        document.getElementById('seccaoMensagens').style.display = 'block';
        document.getElementById('listaMensagens').innerHTML = msgs.map(m => `
            <div style="background: var(--surface-2); padding: 15px; border-radius: 8px; margin-bottom: 10px; border-left: 3px solid var(--blue);">
                <p style="font-size:0.75rem; color:var(--text-muted);">${new Date(m.criado_em).toLocaleString('pt-MZ')}</p>
                <p style="font-weight:500;">${m.mensagem}</p>
            </div>
        `).join('');
        
        // Marca como lidas
        const naoLidas = msgs.filter(m => !m.lida).map(m => m.id);
        if (naoLidas.length > 0) {
            await fetch(MZ.url + "/rest/v1/mensagens_admin?id=in.(" + naoLidas.join(",") + ")", {
                method: "PATCH", headers: { apikey: MZ.key, Authorization: "Bearer " + (await MZ.sessaoValida()).access_token, "Content-Type": "application/json" },
                body: JSON.stringify({ lida: true })
            });
        }
    }
}

async function carregarVendas(userId) {
    const r = await fetch(MZ.url + "/rest/v1/vendas_protegidas?vendedor_id=eq." + userId + "&select=valor_produto,status", { headers: { apikey: MZ.key, Authorization: "Bearer " + (await MZ.sessaoValida()).access_token } });
    const vendas = await r.json();
    
    let pendente = 0, recebido = 0;
    vendas.forEach(v => {
        if (v.status === 'pago' || v.status === 'enviado') pendente += Number(v.valor_produto);
        else if (v.status === 'concluido') recebido += Number(v.valor_produto);
    });
    
    document.getElementById("saldoPendente").innerText = pendente.toLocaleString('pt-MZ', { minimumFractionDigits: 2 }) + " MT";
    document.getElementById("saldoRecebido").innerText = recebido.toLocaleString('pt-MZ', { minimumFractionDigits: 2 }) + " MT";
        }
