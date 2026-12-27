(() => {
    const WA_PHONE = "5491158471492";
    const OFFLINE_QUEUE_URL = "https://script.google.com/macros/s/AKfycbxPhkCA-VOr7OuYkd9SKnaYCEA88UbO33bmRdmjY1rIcNDdeuFDovWGoaS0gJB7P7Jq/exec";

    const backdrop = document.getElementById("customRequestBackdrop");
    const form = document.getElementById("customRequestForm");
    const productInput = document.getElementById("creqProduct");
    const detailsInput = document.getElementById("creqDetails");
    const nameInput = document.getElementById("creqName");
    const phoneInput = document.getElementById("creqPhone");
    const paymentInput = document.getElementById("creqPayment");
    const sellerInput = document.getElementById("creqSeller");
    const statusEl = document.getElementById("creqStatus");
    const submitBtn = document.getElementById("creqSubmit");

    if (!backdrop || !form) return;

    function getRequestApiUrl() {
        const core = window.CatalogoCore || {};
        if (core.CHECKOUT_URL) {
            return core.CHECKOUT_URL.replace(/\/public\/checkout\/?$/, "/public/custom-request");
        }
        return "/api/v1/ecommerce/public/custom-request";
    }

    function openModal(prefillQuery) {
        if (prefillQuery && productInput) {
            productInput.value = prefillQuery;
        } else {
            const searchBox = document.getElementById("catalogSearch") || document.querySelector("input[type='search']");
            if (searchBox && searchBox.value.trim() && productInput && !productInput.value.trim()) {
                productInput.value = searchBox.value.trim();
            }
        }
        try {
            const savedRef = new URLSearchParams(window.location.search).get("ref") || localStorage.getItem("magosys_seller_ref") || "";
            if (savedRef && sellerInput && !sellerInput.value.trim()) {
                sellerInput.value = savedRef.toUpperCase();
            }
        } catch (_) {}

        statusEl.hidden = true;
        backdrop.hidden = false;
        document.body.style.overflow = "hidden";
        setTimeout(() => productInput && productInput.focus(), 50);
    }

    function closeModal() {
        backdrop.hidden = true;
        document.body.style.overflow = "";
    }

    document.querySelectorAll("[data-open-custom-request]").forEach((btn) => {
        btn.addEventListener("click", () => openModal(btn.getAttribute("data-prefill") || ""));
    });

    document.querySelectorAll("[data-close-custom-request]").forEach((btn) => {
        btn.addEventListener("click", closeModal);
    });

    backdrop.addEventListener("click", (e) => {
        if (e.target === backdrop) closeModal();
    });

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !backdrop.hidden) closeModal();
    });

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const reqCode = "REQ-" + Math.random().toString(36).substring(2, 7).toUpperCase();
        const payload = {
            request_code: reqCode,
            product_query: productInput.value.trim(),
            details: detailsInput.value.trim() || null,
            customer_name: nameInput.value.trim(),
            customer_phone: phoneInput.value.trim(),
            payment_preference: paymentInput.value,
            seller_alias: sellerInput.value.trim().toUpperCase() || null,
        };

        if (!payload.product_query || !payload.customer_name || !payload.customer_phone) return;

        submitBtn.disabled = true;
        statusEl.hidden = false;
        statusEl.classList.remove("is-success");
        statusEl.textContent = "Enviando solicitud...";

        const waLines = [
            `Hola MagosysTech, quiero encargar/cotizar un producto (*${reqCode}*):`,
            `• *Producto buscado:* ${payload.product_query}`,
            payload.details ? `• *Detalle:* ${payload.details}` : "",
            `• *Forma de pago:* ${payload.payment_preference}`,
            `• *Nombre:* ${payload.customer_name}`,
            `• *Teléfono:* ${payload.customer_phone}`,
            payload.seller_alias ? `• *Vendedor:* ${payload.seller_alias}` : "",
        ].filter(Boolean);
        const waUrl = `https://wa.me/${WA_PHONE}?text=${encodeURIComponent(waLines.join("\n"))}`;

        let savedInErp = false;
        try {
            const ctrl = new AbortController();
            const timer = setTimeout(() => ctrl.abort(), 6500);
            const res = await fetch(getRequestApiUrl(), {
                method: "POST",
                headers: { "Content-Type": "application/json", Accept: "application/json" },
                body: JSON.stringify(payload),
                signal: ctrl.signal,
            });
            clearTimeout(timer);
            savedInErp = res.ok;
        } catch (_) {
            savedInErp = false;
        }

        if (!savedInErp) {
            try {
                await fetch(OFFLINE_QUEUE_URL, {
                    method: "POST",
                    headers: { "Content-Type": "text/plain;charset=utf-8" },
                    body: JSON.stringify({ order_id: reqCode, payload: { type: "CUSTOM_REQUEST", ...payload } }),
                });
            } catch (_) {}
        }

        statusEl.classList.add("is-success");
        statusEl.textContent = "¡Solicitud registrada! Abriendo WhatsApp para cotizarte a la brevedad.";
        submitBtn.disabled = false;
        form.reset();

        window.open(waUrl, "_blank", "noopener,noreferrer");
        setTimeout(closeModal, 1200);
    });
})();
