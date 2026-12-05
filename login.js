document.addEventListener("DOMContentLoaded", function () {
    const SUPABASE_URL = "https://uuswtafwkgrzmzbkgnjq.supabase.co";
    const SUPABASE_KEY = "sb_publishable_vd6DmOxZuXD0cVhIJMtbfQ_-8cWtU7P";

    const formEmail = document.getElementById("formEmail");
    const formCodigo = document.getElementById("formCodigo");
    const emailInput = document.getElementById("email");
    const msgPrincipal = document.getElementById("msgPrincipal");
    const msgCodigo = document.getElementById("msgCodigo");
    const btnPedirCodigo = document.getElementById("btnPedirCodigo");
    const btnEntrarOtp = document.getElementById("btnEntrarOtp");

    // Guardamos o HTML original dos botões (com os SVGs) para restaurar depois
    const htmlOriginalBtnPedir = btnPedirCodigo.innerHTML;
    const htmlOriginalBtnEntrar = btnEntrarOtp.innerHTML;

    let emailTemporario = "";

    // --- PASSO 1: ENVIAR O CÓDIGO ---
    formEmail.addEventListener("submit", async function (e) {
        e.preventDefault();
        const email = emailInput.value.trim();
        
        msgPrincipal.textContent = "";
        btnPedirCodigo.innerHTML = "A enviar..."; // Apenas texto, sem SVG durante o loading
        btnPedirCodigo.disabled = true;

        try {
            // O 'create_user: true' cria a conta se for a primeira vez, ou só manda o código se já existir.
            let res = await fetch(SUPABASE_URL + "/auth/v1/otp", {
                method: "POST",
                headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY },
                body: JSON.stringify({ email: email, create_user: true })
            });

            if (res.ok) {
                emailTemporario = email;
                formEmail.style.display = "none";
                formCodigo.style.display = "block";
                msgCodigo.style.color = "#16a34a"; // Verde sucesso
                msgCodigo.textContent = "Código enviado! Verifica o teu e-mail (ou o Spam).";
            } else {
                const data = await res.json();
                msgPrincipal.style.color = "#dc2626"; // Vermelho erro
                msgPrincipal.textContent = data.msg || "Erro ao enviar o código. Tenta novamente.";
            }
        } catch (err) {
            msgPrincipal.style.color = "#dc2626";
            msgPrincipal.textContent = "Erro de rede. Verifica a tua ligação.";
        } finally {
            // Restaura o botão com o SVG original
            btnPedirCodigo.innerHTML = htmlOriginalBtnPedir;
            btnPedirCodigo.disabled = false;
        }
    });

    // --- PASSO 2: VALIDAR O CÓDIGO E ENTRAR ---
    formCodigo.addEventListener("submit", async function (e) {
        e.preventDefault();
        const codigo = document.getElementById("codigo").value.trim();

        btnEntrarOtp.innerHTML = "A validar...";
        btnEntrarOtp.disabled = true;
        msgCodigo.textContent = "";

        try {
            let res = await fetch(SUPABASE_URL + "/auth/v1/verify", {
                method: "POST",
                headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY },
                body: JSON.stringify({ type: "email", email: emailTemporario, token: codigo })
            });

            const data = await res.json();

            if (res.ok) {
                // Código correto! Guarda a sessão e entra.
                const sessao = {
                    access_token: data.access_token,
                    refresh_token: data.refresh_token,
                    user: data.user,
                    name: data.user.email.split('@')[0]
                };
                localStorage.setItem("mzlink_sessao", JSON.stringify(sessao));
                
                msgCodigo.style.color = "#16a34a";
                msgCodigo.textContent = "Sucesso! A entrar no MZLINK...";
                setTimeout(() => window.location.href = "index.html", 800);
            } else {
                msgCodigo.style.color = "#dc2626";
                msgCodigo.textContent = "Código inválido ou expirado. Tenta novamente.";
            }
        } catch (err) {
            msgCodigo.style.color = "#dc2626";
            msgCodigo.textContent = "Erro ao validar o código.";
        } finally {
            // Restaura o botão com o SVG original
            btnEntrarOtp.innerHTML = htmlOriginalBtnEntrar;
            btnEntrarOtp.disabled = false;
        }
    });
});
