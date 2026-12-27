
(function () {
    const core = window.CatalogoCore;
    if (!core) return;

    if (!window.requestAnimationFrame) {
        window.requestAnimationFrame = (callback) => setTimeout(() => callback(Date.now()), 0);
    }

    const cfg = window.MAGOSYS_CONFIG || {};
    const CART_KEY = cfg.CART_KEY || "magosys_cart_v1";
    const WHATSAPP_PHONE = cfg.WHATSAPP_PHONE || core.WHATSAPP_PHONE;

    const PAYMENTS = {
        EFECTIVO: "Efectivo (contado)",
        TRANSFERENCIA: "Transferencia bancaria",
        MERCADO_PAGO: "Mercado Pago (QR / dinero en cuenta)",
        TARJETA_CUOTAS: "Tarjeta de crédito / cuotas (consultar bancos)"
    };

    let products = [];
    let cart = loadCart();
    let query = "";
    let availability = "all";
    let categoryFilter = "all";
    let sort = "featured";
    let paymentMethod = "EFECTIVO";
    let isSubmitting = false;
    let lastFocused = null;

    const $ = (selector, root) => (root || document).querySelector(selector);
    const $$ = (selector, root) => Array.from((root || document).querySelectorAll(selector));

    
    function loadCart() {
        try { localStorage.removeItem(CART_KEY); } catch (_) {}
        try { sessionStorage.removeItem(CART_KEY); } catch (_) {}
        return [];
        try {
            const raw = sessionStorage.getItem(CART_KEY);
            if (!raw) return [];
            const parsed = JSON.parse(raw);
            if (!Array.isArray(parsed)) return [];
            return parsed
                .filter((item) => item && item.id)
                .map((item) => ({
                    id: String(item.id),
                    qty: Math.min(99, Math.max(1, parseInt(item.qty, 10) || 1))
                }));
        } catch (error) {
            return [];
        }
    }

    function saveCart() {
        try {
            sessionStorage.setItem(CART_KEY, JSON.stringify(cart));
        } catch (error) {
            
        }
    }

    function cartEntries() {
        return cart
            .map((entry) => {
                const product = core.getProductById(entry.id);
                if (!product) return null;
                const price = core.getPrice(product, paymentMethod);
                const cashPrice = core.getPrice(product, "CONTADO");
                const cuotas = cuantasFor(paymentMethod);
                return {
            website: (($("#checkoutWebsite") || {}).value || "").trim(),
                    product,
                    qty: entry.qty,
                    cashTotal: cashPrice.numeric === null ? null : cashPrice.numeric * entry.qty,
                    lineTotal: price.numeric === null ? null : price.numeric * entry.qty * (cuotas || 1)
                };
            })
            .filter(Boolean);
    }

    function provinceFromPostalDigits(cpNum) {
        if (cpNum === null || Number.isNaN(cpNum)) return null;
        if (cpNum >= 1000 && cpNum <= 1499) return "CABA";
        if ((cpNum >= 1500 && cpNum <= 1999) || (cpNum >= 2700 && cpNum <= 2999) || (cpNum >= 6000 && cpNum <= 8199)) return "Buenos Aires";
        if ((cpNum >= 2000 && cpNum <= 2699) || (cpNum >= 3000 && cpNum <= 3099)) return "Santa Fe";
        if (cpNum >= 3100 && cpNum <= 3299) return "Entre Ríos";
        if (cpNum >= 3300 && cpNum <= 3399) return "Misiones";
        if (cpNum >= 3400 && cpNum <= 3499) return "Corrientes";
        if ((cpNum >= 3500 && cpNum <= 3599) || (cpNum >= 3700 && cpNum <= 3799)) return "Chaco";
        if (cpNum >= 3600 && cpNum <= 3699) return "Formosa";
        if (cpNum >= 4000 && cpNum <= 4199) return "Tucumán";
        if (cpNum >= 4200 && cpNum <= 4399) return "Santiago del Estero";
        if (cpNum >= 4400 && cpNum <= 4599) return "Salta";
        if (cpNum >= 4600 && cpNum <= 4699) return "Jujuy";
        if (cpNum >= 4700 && cpNum <= 4799) return "Catamarca";
        if ((cpNum >= 5000 && cpNum <= 5299) || (cpNum >= 5800 && cpNum <= 5999)) return "Córdoba";
        if (cpNum >= 5300 && cpNum <= 5399) return "La Rioja";
        if (cpNum >= 5400 && cpNum <= 5499) return "San Juan";
        if (cpNum >= 5500 && cpNum <= 5699) return "Mendoza";
        if (cpNum >= 5700 && cpNum <= 5799) return "San Luis";
        if ((cpNum >= 6200 && cpNum <= 6399) || (cpNum >= 8200 && cpNum <= 8299)) return "La Pampa";
        if (cpNum >= 8300 && cpNum <= 8399) return "Neuquén";
        if (cpNum >= 8400 && cpNum <= 8599) return "Río Negro";
        if (cpNum >= 9000 && cpNum <= 9299) return "Chubut";
        if (cpNum >= 9300 && cpNum <= 9409) return "Santa Cruz";
        if (cpNum >= 9410 && cpNum <= 9499) return "Tierra del Fuego";
        return null;
    }

    function normalizeStr(s) {
        return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().trim();
    }

    function syncProvinceWithPostalCode(forceOverride) {
        const postalInput = $("[data-postal-code]");
        const provinceSelect = $("[data-province]");
        if (!postalInput || !provinceSelect) return { valid: true };
        const cpNum = extractPostalDigits(postalInput.value);
        const expectedProv = provinceFromPostalDigits(cpNum);
        if (!expectedProv) {
            provinceSelect.disabled = false;
            provinceSelect.title = "";
            return { valid: true };
        }

        const options = Array.from(provinceSelect.options || []);
        const targetNorm = normalizeStr(expectedProv);
        const matchedOpt = options.find((opt) => {
            const v = normalizeStr(opt.value || opt.text);
            if (targetNorm === "CABA") return v.includes("CABA") || v.includes("CAPITAL");
            if (targetNorm === "BUENOS AIRES") return v.includes("BUENOS AIRES") && !v.includes("CIUDAD");
            return v === targetNorm || v.includes(targetNorm);
        });

        if (matchedOpt) {
            provinceSelect.value = matchedOpt.value;
            provinceSelect.disabled = true;
            provinceSelect.title = "Provincia detectada automáticamente por tu Código Postal";
        } else {
            provinceSelect.disabled = false;
            provinceSelect.title = "";
        }

        const currentNorm = normalizeStr(provinceSelect.value);
        const isCabaMatch = targetNorm === "CABA" && (currentNorm.includes("CABA") || currentNorm.includes("CAPITAL"));
        const isBaMatch = targetNorm === "BUENOS AIRES" && currentNorm.includes("BUENOS AIRES") && !currentNorm.includes("CIUDAD");
        const isExactMatch = currentNorm === targetNorm || currentNorm.includes(targetNorm);

        if (provinceSelect.value && !(isCabaMatch || isBaMatch || isExactMatch)) {
            return {
                valid: false,
                message: `El código postal ${cpNum} corresponde a ${expectedProv}, pero seleccionaste ${provinceSelect.value}.`
            };
        }
        return { valid: true };
    }

    function extractPostalDigits(raw) {
        const match = String(raw || "").toUpperCase().match(/(\d{4})/);
        return match ? parseInt(match[1], 10) : null;
    }

    function getShippingInfo(subtotalAmount) {
        const fulfillment = ($('input[name="fulfillment"]:checked') || {}).value || "retiro";
        if (fulfillment !== "envio") {
            return { isDelivery: false, pendingCp: false, zone: "RETIRO", shortZone: "Retiro", label: "Retiro en local", cost: 0 };
        }
        const rates = window.MAGOSYS_SHIPPING_RATES || { caba: 4500, gba: 7500, interior: 11500, free_shipping_min: 0 };
        const postalRaw = (($("[data-postal-code]") || {}).value || "").trim();
        const provinceVal = (($("[data-province]") || {}).value || "").toUpperCase();
        const cpNum = extractPostalDigits(postalRaw);

        if (!cpNum && !provinceVal) {
            return {
                isDelivery: true,
                pendingCp: true,
                zone: "PENDIENTE",
                shortZone: "A calcular",
                label: "Envío a domicilio (ingresá tu CP)",
                cost: 0
            };
        }

        let zone = "INTERIOR";
        let shortZone = "Interior · Correo";
        let label = "Envío a domicilio (Correo Nacional)";
        let cost = Number(rates.interior ?? 11500);

        if (cpNum !== null) {
            if (cpNum >= 1000 && cpNum <= 1499) {
                zone = "CABA";
                shortZone = "CABA · Moto";
                label = "Envío a domicilio (CABA)";
                cost = Number(rates.caba ?? 4500);
            } else if (cpNum >= 1600 && cpNum <= 1899) {
                zone = "GBA";
                shortZone = "GBA · Moto/Flex";
                label = "Envío a domicilio (GBA)";
                cost = Number(rates.gba ?? 7500);
            }
        } else if (provinceVal.includes("CABA") || provinceVal.includes("CAPITAL")) {
            zone = "CABA";
            shortZone = "CABA · Moto";
            label = "Envío a domicilio (CABA)";
            cost = Number(rates.caba ?? 4500);
        } else if (provinceVal.includes("GBA") || provinceVal.includes("BUENOS AIRES")) {
            zone = "GBA";
            shortZone = "GBA · Moto/Flex";
            label = "Envío a domicilio (GBA)";
            cost = Number(rates.gba ?? 7500);
        }

        const freeMin = Number(rates.free_shipping_min || 0);
        if (freeMin > 0 && subtotalAmount >= freeMin) {
            cost = 0;
            shortZone += " · Gratis";
            label += " — ¡Gratis!";
        }
        return { isDelivery: true, pendingCp: false, zone, shortZone, label, cost };
    }

    function cartTotals() {
        const entries = cartEntries();
        const hasConsult = entries.some((entry) => entry.lineTotal === null || entry.cashTotal === null);
        const subtotal = entries.reduce((sum, entry) => sum + (entry.cashTotal || 0), 0);
        const itemsTotal = hasConsult ? null : entries.reduce((sum, entry) => sum + (entry.lineTotal || 0), 0);
        const shipping = getShippingInfo(subtotal);
        const total = hasConsult ? null : (itemsTotal + shipping.cost);
        const qty = entries.reduce((sum, entry) => sum + entry.qty, 0);
        return { entries, subtotal, itemsTotal, shipping, total, qty, hasConsult };
    }

    function updateFab() {
        const fab = $("#cartFab");
        if (!fab) return;

        const COOLDOWN_KEY = "magosys_checkout_cooldown_until";
        const coolUntil = Number(sessionStorage.getItem(COOLDOWN_KEY) || 0);
        if (Date.now() < coolUntil) {
            const secs = Math.ceil((coolUntil - Date.now()) / 1000);
            showStatus(`Ya registraste un pedido recién. Esperá ${secs}s o escribinos por WhatsApp.`, "error");
            return;
        }
        const totals = cartTotals();
        const label = $(".cart-fab__label", fab);
        const badge = $(".cart-fab__badge", fab);
        const qty = $(".cart-fab__qty", fab);
        const total = $(".cart-fab__total", fab);

        if (label) label.textContent = totals.entries.length ? "Finalizar compra" : "Ver carrito";
        if (badge) badge.hidden = totals.entries.length === 0;
        if (qty) qty.textContent = String(totals.qty);
        if (total) total.textContent = totals.hasConsult ? "Consultar" : money(totals.subtotal);

        const summary = totals.entries.length
            ? `${totals.qty} ${totals.qty === 1 ? "unidad" : "unidades"}, subtotal ${totals.hasConsult ? "a consultar" : money(totals.subtotal)}`
            : "carrito vacío";
        fab.setAttribute("aria-label", `Abrir carrito, ${summary}`);
    }

    function pulseFab() {
        const fab = $("#cartFab");
        if (!fab) return;
        fab.classList.remove("is-pulsing");
        void fab.offsetWidth;
        fab.classList.add("is-pulsing");
        clearTimeout(pulseFab.timer);
        pulseFab.timer = setTimeout(() => fab.classList.remove("is-pulsing"), 950);
    }

    function syncFabInert() {
        const fab = $("#cartFab");
        const drawer = $("#cartDrawer");
        if (!fab || !drawer) return;
        const open = drawer.classList.contains("is-open");
        if (open) {
            fab.setAttribute("inert", "");
            fab.setAttribute("aria-hidden", "true");
        } else {
            fab.removeAttribute("inert");
            fab.removeAttribute("aria-hidden");
        }
    }

    function initFab() {
        const fab = $("#cartFab");
        if (!fab) return;
        fab.addEventListener("click", openCart);
        updateFab();
    }

    function money(value) {
        if (value === null || value === undefined || Number.isNaN(value)) return "Consultar precio";
        return new Intl.NumberFormat("es-AR", {
            style: "currency",
            currency: "ARS",
            minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
            maximumFractionDigits: 2
        }).format(value);
    }

    function paymentLabel(method) {
        return PAYMENTS[method] || method || "Efectivo (contado)";
    }

    function cuantasFor(method) {
        if (method === "CUOTAS_3") return 3;
        if (method === "CUOTAS_6") return 6;
        return 0;
    }

    function trackEvent(name, params) {
        if (window.MAGOSYS_ANALYTICS && typeof window.MAGOSYS_ANALYTICS.track === "function") {
            window.MAGOSYS_ANALYTICS.track(name, params);
        }
    }

    function analyticsItems(totals) {
        return totals.entries.map((entry) => {
            const price = core.getPrice(entry.product, paymentMethod);
            return {
                item_id: entry.product.id,
                item_name: entry.product.titulo,
                item_variant: core.getSku(entry.product),
                price: price.numeric === null ? 0 : price.numeric,
                quantity: entry.qty
            };
        });
    }

    function analyticsValue(totals) {
        return totals.total === null ? 0 : totals.total;
    }

    function buildDeliveryAddress(data) {
        if (data.fulfillment !== "envio") return "";
        return [data.address, data.postalCode ? `CP ${data.postalCode}` : "", data.province]
            .filter(Boolean)
            .join(", ");
    }

    function buildOrderNote(note) {
        const origin = window.MAGOSYS_UTM && typeof window.MAGOSYS_UTM.getNote === "function"
            ? window.MAGOSYS_UTM.getNote()
            : "";
        return [origin, note].filter(Boolean).join(" ");
    }

    function isValidWhatsApp(value) {
        const text = String(value || "").trim();
        if (!/^[0-9+\-\s()]+$/.test(text)) return false;
        let cleaned = text.replace(/\D/g, "");
        if (cleaned.length < 8) return false;
        if (cleaned.startsWith("54")) cleaned = cleaned.slice(2);
        if (cleaned.startsWith("0")) cleaned = cleaned.slice(1);
        if (cleaned.startsWith("15")) cleaned = cleaned.slice(2);
        return cleaned.length >= 8;
    }

    
    function renderCart() {
        const totals = cartTotals();
        const cartItems = $("#cartItems");
        const cartFoot = $("[data-cart-foot]");
        const cartBadge = $("#cartCount");

        if (cartBadge) cartBadge.textContent = String(totals.qty);

        if (cartItems) {
            if (!totals.entries.length) {
                cartItems.innerHTML = `
                    <div class="cart-empty">
                        <span class="cart-empty-icon"><i class="fas fa-shopping-cart" aria-hidden="true"></i></span>
                        <h3>Tu carrito está vacío</h3>
                        <p>Agregá productos del catálogo y continuá con la compra.</p>
                        <a class="button button-primary" href="#catalogo" data-close-cart>Explorar catálogo</a>
                    </div>
                `;
            } else {
                cartItems.innerHTML = totals.entries.map((entry) => {
                    const price = core.getPrice(entry.product, paymentMethod);
                    const image = core.getImageSrc(entry.product);
                    const line = entry.lineTotal === null ? "Consultar" : money(entry.lineTotal);
                    const sku = core.getSku(entry.product);
                    return `
                        <article class="cart-item">
                            <img class="cart-item__image" src="${core.escapeHtml(image)}" alt="${core.escapeHtml(entry.product.titulo)}" width="72" height="72" loading="lazy">
                            <div class="cart-item__info">
                                ${sku ? `<span class="cart-item__ref">SKU: ${core.escapeHtml(sku)}</span>` : ""}
                                <h4 class="cart-item__title">${core.escapeHtml(entry.product.titulo)}</h4>
                                <span class="cart-item__unit">${core.escapeHtml(price.text)} c/u</span>
                                <div class="cart-qty">
                                    <button type="button" data-qty="${core.escapeHtml(entry.product.id)}" data-delta="-1" aria-label="Reducir cantidad">−</button>
                                    <span>${entry.qty}</span>
                                    <button type="button" data-qty="${core.escapeHtml(entry.product.id)}" data-delta="1" aria-label="Aumentar cantidad">+</button>
                                </div>
                            </div>
                            <div class="cart-item__side">
                                <strong>${line}</strong>
                                <button type="button" class="cart-item__remove" data-remove="${core.escapeHtml(entry.product.id)}" aria-label="Quitar ${core.escapeHtml(entry.product.titulo)} del carrito">
                                    <i class="fas fa-trash-alt" aria-hidden="true"></i>
                                </button>
                            </div>
                        </article>
                    `;
                }).join("");
            }
        }

        if (cartFoot) cartFoot.hidden = totals.entries.length === 0;

        const subtotalEl = $("#cartSubtotal");
        if (subtotalEl) subtotalEl.textContent = totals.hasConsult ? "Consultar" : money(totals.subtotal);

        const cuotas = cuantasFor(paymentMethod);
        const totalLabel = $("#cartTotalLabel");
        if (totalLabel) {
            totalLabel.textContent = cuotas
                ? `Total en ${cuotas} cuotas`
                : "Total";
        }

        const totalEl = $("#cartTotal");
        if (totalEl) {
            const totalRow = totalEl.parentElement;
            if (totalRow && totalRow.parentElement) {
                let shipRow = $("#cartShippingRow");
                if (!shipRow) {
                    shipRow = document.createElement("div");
                    shipRow.id = "cartShippingRow";
                    shipRow.className = "cart-shipping-row";
                    totalRow.parentElement.insertBefore(shipRow, totalRow);
                }
                if (totals.shipping.isDelivery) {
                    shipRow.hidden = false;
                    shipRow.innerHTML = `<span>${core.escapeHtml(totals.shipping.label)}</span><strong>${totals.shipping.cost === 0 ? "Gratis" : money(totals.shipping.cost)}</strong>`;
                } else {
                    shipRow.hidden = true;
                }
            }
            totalEl.textContent = totals.hasConsult ? "Consultar" : money(totals.total);
        }

        const installmentsEl = $("#cartInstallments");
        if (installmentsEl) {
            if (totals.hasConsult) {
                installmentsEl.textContent = "Algunos productos no tienen precio definido. Consultanos por WhatsApp.";
            } else if (paymentMethod === "EFECTIVO") {
                installmentsEl.textContent = "Abonás en efectivo al retirar o recibir tu pedido.";
            } else if (paymentMethod === "TRANSFERENCIA") {
                installmentsEl.textContent = "Te pasamos el alias / CBU al confirmar el pedido.";
            } else if (paymentMethod === "MERCADO_PAGO") {
                installmentsEl.textContent = "Abonás con dinero en cuenta o QR de Mercado Pago.";
            } else if (paymentMethod === "TARJETA_CUOTAS") {
                installmentsEl.textContent = "Consultá bancos adheridos y planes en cuotas por WhatsApp.";
            } else {
                installmentsEl.textContent = "Coordinamos el pago al confirmar tu pedido.";
            }
        }

        const paymentSelect = $("#cartPayment");
        if (paymentSelect) paymentSelect.value = paymentMethod;

        const submit = $("#checkoutSubmit");
        if (submit) {
            submit.disabled = totals.entries.length === 0 || isSubmitting;
            if (submit.parentElement && totals.entries.length > 0) {
                let box = $("#checkoutSummaryBox");
                if (!box) {
                    box = document.createElement("div");
                    box.id = "checkoutSummaryBox";
                    box.className = "checkout-summary-box";
                    submit.parentElement.insertBefore(box, submit);
                }
                const shipText = !totals.shipping.isDelivery
                    ? "Gratis (Retiro en local)"
                    : totals.shipping.pendingCp
                        ? "Ingresá tu CP"
                        : totals.shipping.cost === 0
                            ? "Gratis"
                            : money(totals.shipping.cost);
                const badgeHtml = totals.shipping.isDelivery
                    ? `<span class="checkout-summary-badge">${core.escapeHtml(totals.shipping.shortZone)}</span>`
                    : "";
                box.hidden = false;
                box.innerHTML = `
                    <div class="checkout-summary-line">
                        <span>Subtotal (${totals.qty} ${totals.qty === 1 ? "producto" : "productos"})</span>
                        <strong>${totals.hasConsult ? "Consultar" : money(totals.itemsTotal)}</strong>
                    </div>
                    <div class="checkout-summary-line">
                        <span>Envío ${badgeHtml}</span>
                        <strong>${shipText}</strong>
                    </div>
                    <div class="checkout-summary-total">
                        <span>Total a pagar</span>
                        <span>${totals.hasConsult ? "Consultar" : money(totals.total)}</span>
                    </div>
                `;
            } else {
                const box = $("#checkoutSummaryBox");
                if (box) box.hidden = true;
            }
        }

        updateFab();
    }

    function pruneCart() {
        cart = cart.map((e) => ({ id: e.id, qty: Math.max(1, Number(e.qty ?? e.quantity) || 1) }));
        if (!products.length) return;
        const valid = new Set(products.map((product) => product.id));
        const before = cart.length;
        cart = cart.filter((entry) => valid.has(entry.id));
        if (cart.length !== before) {
            saveCart();
            renderCart();
        }
    }

    function addToCart(id, quantity) {
        const now = Date.now();
        const key = String(id || "").trim();
        if (!key) return;
        window.__MAGOSYS_ADD_LOCK = window.__MAGOSYS_ADD_LOCK || {};
        if (now - (window.__MAGOSYS_ADD_LOCK[key] || 0) < 800) return;
        window.__MAGOSYS_ADD_LOCK[key] = now;

        const product = core.getProductById(key);
        if (!product) return;

        const qtyToAdd = Math.max(1, Number(quantity) || 1);
        const existing = cart.find((entry) => String(entry.id) === String(product.id));
        if (existing) {
            const currentQty = Number(existing.qty ?? existing.quantity) || 0;
            existing.qty = Math.min(99, currentQty + qtyToAdd);
            delete existing.quantity;
        } else {
            cart.push({
                id: product.id,
                qty: qtyToAdd,
            });
        }
        saveCart();
        renderCart();
        showToast("Agregado al carrito");
    }

    function changeQuantity(id, delta) {
        const entry = cart.find((item) => item.id === id);
        if (!entry) return;
        entry.qty = Math.min(99, Math.max(1, entry.qty + delta));
        saveCart();
        renderCart();
    }

    function removeFromCart(id) {
        cart = cart.filter((entry) => entry.id !== id);
        saveCart();
        renderCart();
        showToast("Producto eliminado del carrito.");
    }

    
    function openCart() {
        renderCart();
        const drawer = $("#cartDrawer");
        const overlay = $("#cartOverlay");
        if (!drawer) return;

        lastFocused = document.activeElement;
        drawer.classList.add("is-open");
        drawer.removeAttribute("inert");
        drawer.setAttribute("aria-hidden", "false");
        if (overlay) {
            overlay.hidden = false;
            requestAnimationFrame(() => overlay.classList.add("is-visible"));
        }
        document.body.classList.add("cart-open");
        syncFabInert();

        const close = $("#cartClose");
        if (close) close.focus();

        const totals = cartTotals();
        if (totals.entries.length) {
            trackEvent("begin_checkout", {
                currency: "ARS",
                value: analyticsValue(totals),
                items: analyticsItems(totals)
            });
        }
    }

    function closeCart() {
        const drawer = $("#cartDrawer");
        const overlay = $("#cartOverlay");
        if (!drawer) return;

        drawer.classList.remove("is-open");
        drawer.setAttribute("inert", "");
        drawer.setAttribute("aria-hidden", "true");
        if (overlay) {
            overlay.classList.remove("is-visible");
            overlay.hidden = true;
        }
        document.body.classList.remove("cart-open");
        syncFabInert();

        if (lastFocused && typeof lastFocused.focus === "function") {
            lastFocused.focus();
        }
        lastFocused = null;
    }

    
    function showToast(message) {
        let toast = $("#toast");
        if (!toast) {
            toast = document.createElement("div");
            toast.id = "toast";
            toast.className = "toast";
            toast.setAttribute("role", "status");
            toast.setAttribute("aria-live", "polite");
            document.body.appendChild(toast);
        }

        toast.textContent = message;
        toast.classList.add("is-visible");
        clearTimeout(showToast.timer);
        showToast.timer = setTimeout(() => toast.classList.remove("is-visible"), 2800);
    }

    
    function generateOrderId() {
        const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        let suffix = "";
        for (let i = 0; i < 6; i += 1) {
            suffix += chars[Math.floor(Math.random() * chars.length)];
        }
        return `PED-${suffix}`;
    }

    const SELLER_REF_STORAGE_KEY = "magosys_seller_ref";

    function captureSellerRefFromUrl() {
        try {
            const params = new URLSearchParams(window.location.search);
            const raw = (params.get("ref") || params.get("vendedor") || "").trim().toUpperCase();
            if (raw && /^[A-Z0-9._-]{2,32}$/.test(raw)) {
                localStorage.setItem(SELLER_REF_STORAGE_KEY, raw);
            }
        } catch (_err) {
            // noop
        }
    }

    function getSellerRef() {
        const input = $("#checkoutSellerRef");
        const fromInput = input ? String(input.value || "").trim().toUpperCase() : "";
        if (fromInput) return fromInput;
        try {
            return String(localStorage.getItem(SELLER_REF_STORAGE_KEY) || "").trim().toUpperCase();
        } catch (_err) {
            return "";
        }
    }

    function hydrateSellerRefInput() {
        captureSellerRefFromUrl();
        const input = $("#checkoutSellerRef");
        if (!input || input.value) return;
        try {
            const saved = localStorage.getItem(SELLER_REF_STORAGE_KEY);
            if (saved) input.value = saved;
        } catch (_err) {
            // noop
        }
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", hydrateSellerRefInput);
    } else {
        hydrateSellerRefInput();
    }

    function buildPayload(orderId, totals, data) {
        const noteWithOrigin = buildOrderNote(data.note);
        const deliveryAddress = data.deliveryAddress || "";
        const deliveryMode = data.fulfillment === "envio" ? "CORREO" : "RETIRO";
        const prefMap = {
            EFECTIVO: "EFECTIVO",
            TRANSFERENCIA: "TRANSFERENCIA",
            MERCADO_PAGO: "MERCADO_PAGO",
            TARJETA_CUOTAS: "TARJETA",
            contado: "TRANSFERENCIA",
            link: "MERCADO_PAGO",
            cuotas_3: "TARJETA",
            cuotas_6: "TARJETA"
        };
        const paymentPreference = prefMap[data.paymentMethod] || "EFECTIVO";

        return {
            customer_name: String(data.name || "").trim(),
            customer_phone: String(data.whatsapp || "").trim(),
            delivery_mode: deliveryMode,
            shipping_zone: totals.shipping ? totals.shipping.zone : null,
            delivery_address: deliveryAddress || null,
            payment_preference: paymentPreference,
            notes: (() => {
                const sellerRef = getSellerRef();
                const tags = [sellerRef ? `[Vendedor: ${sellerRef}]` : "", `[Ref web: ${orderId}]`].filter(Boolean).join(" ");
                return noteWithOrigin ? `${noteWithOrigin} ${tags}` : tags;
            })(),
            items: totals.entries.map((entry) => ({
                product_id: String(entry.product.id),
                quantity: Number(entry.qty || 1)
            }))
        };
    }

    function buildWhatsAppMessage(orderId, totals, data) {
        const lines = [];
        lines.push(`*Pedido #${orderId}*`);
        lines.push("*MagosysTech | Tienda online*");
        lines.push("");
        lines.push("*Productos:*");

        totals.entries.forEach((entry) => {
            const price = core.getPrice(entry.product, data.paymentMethod);
            const subtotal = entry.lineTotal === null ? "Consultar" : money(entry.lineTotal);
            const sku = core.getSku(entry.product);
            const skuText = sku ? ` [SKU: ${sku}]` : "";
            lines.push(`• ${entry.qty} x ${entry.product.titulo}${skuText} — ${price.text} (subtotal ${subtotal})`);
        });

        lines.push("");
        lines.push(`*Subtotal:* ${totals.hasConsult ? "Consultar" : money(totals.subtotal)}`);
        lines.push(`*Forma de pago:* ${paymentLabel(data.paymentMethod)}`);
        const cuotas = cuantasFor(data.paymentMethod);
        if (cuotas && totals.total !== null) {
            lines.push(`*Cuotas:* ${cuotas}x de ${money(totals.total / cuotas)} c/u (sujeto a aprobación)`);
        }
        if (totals.shipping && totals.shipping.isDelivery) {
            lines.push(`*${totals.shipping.label}:* ${totals.shipping.cost === 0 ? "Gratis" : money(totals.shipping.cost)}`);
        }
        lines.push(`*Total:* ${totals.hasConsult ? "Consultar" : money(totals.total)}`);
        lines.push(`*Entrega:* ${data.fulfillment === "envio" ? `Envío a domicilio — ${data.deliveryAddress}` : "Retiro en local"}`);
        lines.push(`*Nombre:* ${data.name}`);
        lines.push(`*WhatsApp:* ${data.whatsapp}`);
        if (data.fulfillment === "envio" && data.deliveryAddress) lines.push(`*Dirección:* ${data.deliveryAddress}`);
        const sellerRef = getSellerRef();
        if (sellerRef) lines.push(`*Vendedor / Ref:* ${sellerRef}`);
        if (data.note) lines.push(`*Nota:* ${data.note}`);

        lines.push("");
        lines.push("Enviado desde la web de MagosysTech.");
        return lines.join("\n");
    }

    function setSubmitting(value) {
        isSubmitting = value;
        const button = $("#checkoutSubmit");
        if (button) {
            button.disabled = value;
            button.innerHTML = value
                ? '<i class="fas fa-spinner fa-spin" aria-hidden="true"></i> Confirmando...'
                : '<i class="fas fa-check" aria-hidden="true"></i> Confirmar pedido';
        }
    }

    function showStatus(message, type) {
        const status = $("#checkoutStatus");
        if (!status) return;
        status.textContent = message;
        status.className = "cart-status" + (type ? ` cart-status--${type}` : "");
        status.hidden = false;
    }

    function openWhatsApp(url) {
        const windowRef = window.open(url, "_blank");
        if (windowRef) {
            try {
                windowRef.opener = null;
            } catch (error) {
                
            }
            return;
        }
        window.location.href = url;
    }

    function handleCheckoutSubmit(event) {
        event.preventDefault();
        if (isSubmitting) return;

        const totals = cartTotals();
        if (!totals.entries.length) {
            showStatus("El carrito está vacío. Agregá un producto para continuar.", "error");
            return;
        }

        const name = ($("#checkoutName") || {}).value?.trim() || "";
        const whatsapp = ($("#checkoutWhatsapp") || {}).value?.trim() || "";
        const fulfillment = ($('input[name="fulfillment"]:checked') || {}).value || "retiro";
        const addressInput = $("[data-address]");
        const provinceInput = $("[data-province]");
        const postalInput = $("[data-postal-code]");
        const address = fulfillment === "envio" ? (addressInput?.value?.trim() || "") : "";
        const province = fulfillment === "envio" ? (provinceInput?.value || "") : "";
        const postalCode = fulfillment === "envio" ? (postalInput?.value || "").trim() : "";
        const note = ($("#checkoutNote") || {}).value?.trim() || "";

        if (fulfillment === "envio") {
            const cpCheck = syncProvinceWithPostalCode(false);
            if (!cpCheck.valid) {
                showStatus(cpCheck.message, "error");
                const provEl = $("[data-province]");
                if (provEl) provEl.focus();
                return;
            }
        }

        if (!name) {
            const input = $("#checkoutName");
            if (input) input.reportValidity();
            return;
        }
        if (!whatsapp) {
            const input = $("#checkoutWhatsapp");
            if (input) input.reportValidity();
            return;
        }
        if (!isValidWhatsApp(whatsapp)) {
            const input = $("#checkoutWhatsapp");
            if (input) {
                input.setCustomValidity("Ingresá un WhatsApp argentino válido (mínimo 8 dígitos).");
                input.reportValidity();
                input.setCustomValidity("");
            }
            return;
        }
        if (fulfillment === "envio") {
            if (!address) {
                if (addressInput) addressInput.reportValidity();
                return;
            }
            if (!province) {
                if (provinceInput) {
                    provinceInput.setCustomValidity("Seleccioná una provincia.");
                    provinceInput.reportValidity();
                    provinceInput.setCustomValidity("");
                }
                return;
            }
            if (!/^([A-Za-z]\d{4}[A-Za-z]{3}|\d{4})$/.test(postalCode)) {
                if (postalInput) {
                    postalInput.setCustomValidity("Ingresá un código postal de 4 dígitos.");
                    postalInput.reportValidity();
                    postalInput.setCustomValidity("");
                }
                return;
            }
        }

        const orderId = generateOrderId();
        const deliveryAddress = fulfillment === "envio"
            ? buildDeliveryAddress({ address, province, postalCode, fulfillment })
            : "";
        const data = { name, whatsapp, fulfillment, address, province, postalCode, deliveryAddress, note, paymentMethod };

        trackEvent("purchase", {
            transaction_id: orderId,
            currency: "ARS",
            value: analyticsValue(totals),
            items: analyticsItems(totals)
        });

        setSubmitting(true);
        showStatus("Confirmando pedido...", "pending");

        const OFFLINE_QUEUE_URL = "https://script.google.com/macros/s/AKfycbxPhkCA-VOr7OuYkd9SKnaYCEA88UbO33bmRdmjY1rIcNDdeuFDovWGoaS0gJB7P7Jq/exec";
        const orderPayload = buildPayload(orderId, totals, data);

        const sendToOfflineQueue = () => {
            return fetch(OFFLINE_QUEUE_URL, {
                method: "POST",
                headers: { "Content-Type": "text/plain;charset=utf-8" },
                body: JSON.stringify({ order_id: orderId, payload: orderPayload })
            })
                .then((r) => r.json())
                .then((qRes) => {
                    if (!qRes || !qRes.ok) throw new Error("Fallback queue error");
                    const message = buildWhatsAppMessage(orderId, totals, data);
                    const url = `https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(message)}`;
                    try { sessionStorage.setItem("magosys_checkout_cooldown_until", String(Date.now() + 60000)); } catch (_) {}
                    cart = [];
                    saveCart();
                    renderCart();
                    showStatus("¡Pedido recibido! Quedó en cola de sincronización y listo para confirmar por WhatsApp.", "success");
                    showThankYouModal(orderId, url);
                    setSubmitting(false);
                    setTimeout(closeCart, 900);
                });
        };

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 7000);

        fetch(core.CHECKOUT_URL, {
            method: "POST",
            headers: { "Content-Type": "application/json", Accept: "application/json" },
            body: JSON.stringify(orderPayload),
            signal: controller.signal
        })
            .then(async (response) => {
                clearTimeout(timeoutId);
                if ([502, 503, 504].includes(response.status)) {
                    throw new Error("ERP_OFFLINE_" + response.status);
                }
                let payload = null;
                try { payload = await response.json(); } catch (_) {}
                return { ok: response.ok, payload };
            })
            .then((result) => {
                const apiData = (result.payload && result.payload.data) || result.payload || {};
                const officialCode = apiData.sale_number || apiData.order_code || orderId;
                const message = buildWhatsAppMessage(officialCode, totals, data);
                const url = `https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(message)}`;

                if (result.ok) {
                    try { sessionStorage.setItem("magosys_checkout_cooldown_until", String(Date.now() + 60000)); } catch (_) {}
                    cart = [];
                    saveCart();
                    renderCart();
                    showStatus("¡Gracias por tu compra! Pedido registrado.", "success");
                    showThankYouModal(officialCode, url);
                } else {
                    const detailRaw = result.payload && result.payload.detail;
                    const serverMsg = typeof detailRaw === "string"
                        ? detailRaw
                        : Array.isArray(detailRaw) && detailRaw[0]?.msg
                            ? detailRaw[0].msg
                            : "No pudimos confirmar el pedido en el sistema. Abriendo WhatsApp con el detalle.";
                    showStatus(serverMsg, "error");
                    if (!result.payload || !result.payload.detail) openWhatsApp(url);
                }

                setSubmitting(false);

                if (result.ok) {
                    setTimeout(closeCart, 900);
                }
            })
            .catch((error) => {
                clearTimeout(timeoutId);
                console.warn("ERP no disponible, derivando pedido a cola de respaldo:", error);
                sendToOfflineQueue().catch((qErr) => {
                    console.error("Error en cola de respaldo:", qErr);
                    const message = buildWhatsAppMessage(orderId, totals, data);
                    const url = `https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(message)}`;
                    showStatus("No se pudo conectar con el servidor. Abriendo WhatsApp con el detalle.", "error");
                    openWhatsApp(url);
                    setSubmitting(false);
                });
            });
    }

    
    function initMenu() {
        const toggle = $(".menu-toggle");
        const nav = $("#primary-navigation");
        if (!toggle || !nav) return;

        const setOpen = (open) => {
            nav.classList.toggle("is-open", open);
            toggle.setAttribute("aria-expanded", String(open));
            toggle.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú");
            const icon = toggle.querySelector("i");
            if (icon) icon.className = open ? "fas fa-times" : "fas fa-bars";
        };

        toggle.addEventListener("click", () => setOpen(!nav.classList.contains("is-open")));
        nav.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => setOpen(false)));
        window.addEventListener("resize", () => {
            if (window.innerWidth > 900) setOpen(false);
        });
    }

    function initSearch() {
        const headerSearch = $("#headerSearch");
        const catalogSearch = $("#catalogSearch");
        let timer = null;

        const apply = (value, scroll) => {
            query = String(value || "").trim();
            if (headerSearch && headerSearch.value !== query) headerSearch.value = query;
            if (catalogSearch && catalogSearch.value !== query) catalogSearch.value = query;
            renderCatalog();
            if (scroll) {
                const section = $("#catalogo");
                if (section) section.scrollIntoView({ behavior: "smooth", block: "start" });
            }
        };

        if (headerSearch) {
            headerSearch.addEventListener("input", () => {
                clearTimeout(timer);
                timer = setTimeout(() => apply(headerSearch.value, true), 220);
            });
        }

        if (catalogSearch) {
            catalogSearch.addEventListener("input", () => {
                clearTimeout(timer);
                timer = setTimeout(() => apply(catalogSearch.value, false), 120);
            });
        }
    }

    
    function renderCatalog() {
        const grid = $("#productGrid") || $("#catalogGrid");
        if (!grid) return;

        const visible = core.filterStore(products, { query, availability, sort, category: categoryFilter });
        grid.innerHTML = visible.map((product) => core.renderStoreCard(product)).join("");

        const counter = $("#catalogCount");
        if (counter) {
            counter.textContent = `${visible.length} producto${visible.length === 1 ? "" : "s"}`;
        }

        const empty = $("#productsEmpty") || $("#catalogEmpty");
        if (empty) {
            empty.hidden = visible.length > 0;
            if (visible.length === 0) {
                const title = $("#emptyTitle");
                const text = $("#emptyText");
                if (title) {
                    title.textContent = products.length
                        ? "No encontramos productos"
                        : "No pudimos cargar el catálogo";
                }
                if (text) {
                    text.textContent = products.length
                        ? "Probá con otro término, cambiá el filtro de disponibilidad o ordená por precio."
                        : "Consultanos por WhatsApp y te pasamos el catálogo actualizado.";
                }
            }
        }
    }

    function bindCatalogEvents() {
        const grid = $("#productGrid") || $("#catalogGrid");
        if (!grid || grid.dataset.bound === "true") return;
        grid.dataset.bound = "true";

        let lastAddAt = 0;
        grid.addEventListener("click", (event) => {
            const button = event.target.closest("[data-add-product]");
            if (!button) return;
            const now = Date.now();
            if (now - lastAddAt < 300) return;
            lastAddAt = now;
            addToCart(button.getAttribute("data-add-product"), 1);
        });
    }

    function initCatalogControls() {

        document.addEventListener("click", (event) => {
            const btn = event.target.closest("[data-cat-filter]");
            if (!btn) return;
            const filterVal = btn.getAttribute("data-cat-filter") || "all";
            categoryFilter = filterVal;
            $$("[data-cat-filter]").forEach((b) => {
                const active = b === btn;
                b.classList.toggle("active", active);
                b.setAttribute("aria-pressed", String(active));
            });
            renderCatalog();
        });

        const availabilityButtons = $$("[data-availability]");
        availabilityButtons.forEach((button) => {
            button.addEventListener("click", () => {
                availability = button.getAttribute("data-availability") || "all";
                availabilityButtons.forEach((item) => {
                    const active = item === button;
                    item.classList.toggle("active", active);
                    item.setAttribute("aria-pressed", String(active));
                    item.setAttribute("aria-selected", String(active));
                });
                renderCatalog();
            });
        });

        const sortSelect = $("#catalogSort");
        if (sortSelect) {
            sortSelect.addEventListener("change", () => {
                sort = sortSelect.value || "featured";
                renderCatalog();
            });
        }

        const clearButtons = $$("[data-clear-filters]");
        clearButtons.forEach((button) => {
            button.addEventListener("click", () => {
                query = "";
                availability = "all";
                sort = "featured";
                const headerSearch = $("#headerSearch");
                const catalogSearch = $("#catalogSearch");
                if (headerSearch) headerSearch.value = "";
                if (catalogSearch) catalogSearch.value = "";
                const sort = $("#catalogSort");
                if (sort) sort.value = "featured";
                availabilityButtons.forEach((item) => {
                    item.classList.remove("active");
                    item.setAttribute("aria-pressed", "false");
                    item.setAttribute("aria-selected", "false");
                });
                const allButton = availabilityButtons.find((item) => item.getAttribute("data-availability") === "all");
                if (allButton) {
                    allButton.classList.add("active");
                    allButton.setAttribute("aria-pressed", "true");
                    allButton.setAttribute("aria-selected", "true");
                }
                renderCatalog();
            });
        });
    }

    async function initCatalog() {
        const grid = $("#productGrid") || $("#catalogGrid");
        if (!grid) return;

        products = await core.loadProducts();
        if (products.length) pruneCart();

        const params = new URLSearchParams(window.location.search);
        const initialQuery = params.get("q");
        if (initialQuery) {
            query = initialQuery.trim();
            const headerSearch = $("#headerSearch");
            const catalogSearch = $("#catalogSearch");
            if (headerSearch) headerSearch.value = query;
            if (catalogSearch) catalogSearch.value = query;
        }

        renderCatalog();
        bindCatalogEvents();
        initCatalogControls();
    }

    

    /* ================= VISTA RÁPIDA DE PRODUCTO (ESTILO MERCADO LIBRE) ================= */
    function ensureProductModal() {
        let modal = $("#productQuickModal");
        if (modal) return modal;

        modal = document.createElement("div");
        modal.id = "productQuickModal";
        modal.className = "pqv-backdrop";
        modal.setAttribute("hidden", "");
        modal.innerHTML = `
            <div class="pqv-dialog" role="dialog" aria-modal="true" aria-labelledby="pqvTitle">
                <button type="button" class="pqv-close" id="pqvClose" aria-label="Cerrar detalle">&times;</button>
                <div class="pqv-grid">
                    <div class="pqv-gallery">
                        <div class="pqv-thumbs" id="pqvThumbs"></div>
                        <div class="pqv-stage-wrap">
                            <div class="pqv-stage" id="pqvStage" title="Pasá el cursor para hacer zoom o hacé clic para ampliar">
                                <img id="pqvMainImg" src="" alt="" />
                            </div>
                            <div class="pqv-zoom-hint">
                                <span class="pqv-hint-desktop"><i class="fas fa-search-plus" aria-hidden="true"></i> Pasá el cursor para lupa</span>
                                <button type="button" class="pqv-expand-btn" id="pqvExpandBtn">
                                    <i class="fas fa-expand" aria-hidden="true"></i> Ampliar foto
                                </button>
                            </div>
                        </div>
                    </div>
                    <div class="pqv-info">
                        <div class="pqv-meta-top">
                            <span class="pqv-badge" id="pqvBadge"></span>
                            <span class="pqv-sku" id="pqvSku"></span>
                        </div>
                        <h2 class="pqv-title" id="pqvTitle"></h2>
                        <div class="pqv-price-box">
                            <span class="pqv-price-label">Precio contado / transferencia</span>
                            <div class="pqv-price" id="pqvPrice"></div>
                            <span class="pqv-cuotas">Consultá planes en cuotas por WhatsApp</span>
                        </div>
                        <div class="pqv-specs">
                            <h4>Lo que tenés que saber de este producto</h4>
                            <p class="pqv-desc" id="pqvDesc"></p>
                            <ul class="pqv-bullets" id="pqvBullets"></ul>
                        </div>
                    </div>
                    <div class="pqv-buybox">
                        <div class="pqv-ship-row">
                            <i class="fas fa-truck" aria-hidden="true"></i>
                            <div>
                                <strong>Envíos a todo el país</strong>
                                <span>Calculá el costo ingresando tu Código Postal en el carrito</span>
                            </div>
                        </div>
                        <div class="pqv-ship-row">
                            <i class="fas fa-store" aria-hidden="true"></i>
                            <div>
                                <strong>Retiro gratis en local</strong>
                                <span>Coordinamos día y horario al confirmar</span>
                            </div>
                        </div>
                        <div class="pqv-qty-row">
                            <label for="pqvQtyVal">Cantidad:</label>
                            <div class="pqv-qty-ctrl">
                                <button type="button" id="pqvQtyMinus" aria-label="Restar unidad">-</button>
                                <span id="pqvQtyVal">1</span>
                                <button type="button" id="pqvQtyPlus" aria-label="Sumar unidad">+</button>
                            </div>
                        </div>
                        <div class="pqv-cta-stack">
                            <button type="button" class="button button-primary pqv-btn-full" id="pqvBuyNow">
                                Comprar ahora
                            </button>
                            <button type="button" class="button pqv-btn-secondary pqv-btn-full" id="pqvAddCart">
                                <i class="fas fa-cart-plus" aria-hidden="true"></i> Agregar al carrito
                            </button>
                            <a class="button button-whatsapp pqv-btn-full" id="pqvWaBtn" href="#" target="_blank" rel="noopener noreferrer">
                                <i class="fab fa-whatsapp" aria-hidden="true"></i> Consultar por WhatsApp
                            </a>
                        </div>
                        <div class="pqv-guarantees">
                            <span><i class="fas fa-shield-alt" aria-hidden="true"></i> Compra protegida y garantía real</span>
                            <span><i class="fas fa-headset" aria-hidden="true"></i> Asesoramiento técnico directo</span>
                        </div>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modal);

        const closeModal = () => {
            modal.classList.remove("is-open");
            setTimeout(() => modal.setAttribute("hidden", ""), 160);
            document.body.classList.remove("pqv-lock-scroll");
        };

        $("#pqvClose").addEventListener("click", closeModal);
        modal.addEventListener("click", (e) => {
            if (e.target === modal) closeModal();
        });
        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape" && !modal.hasAttribute("hidden")) closeModal();
        });

        let currentProductId = null;
        let currentQty = 1;

        $("#pqvQtyMinus").addEventListener("click", () => {
            currentQty = Math.max(1, currentQty - 1);
            $("#pqvQtyVal").textContent = String(currentQty);
        });
        $("#pqvQtyPlus").addEventListener("click", () => {
            currentQty = Math.min(20, currentQty + 1);
            $("#pqvQtyVal").textContent = String(currentQty);
        });

        $("#pqvAddCart").addEventListener("click", () => {
            if (!currentProductId) return;
            addToCart(currentProductId, currentQty);
            closeModal();
        });

        $("#pqvBuyNow").addEventListener("click", () => {
            if (!currentProductId) return;
            addToCart(currentProductId, currentQty);
            closeModal();
            openCart();
        });

        modal._openProduct = (productId) => {
            const product = core.getProductById(productId);
            if (!product) return;

            currentProductId = String(product.id);
            currentQty = 1;
            $("#pqvQtyVal").textContent = "1";

            const price = core.getPrice(product, "CONTADO");
            const availability = core.getAvailability(product);
            const sku = core.getSku(product);
            const photos = (Array.isArray(product.photo_urls) && product.photo_urls.length > 0)
                ? product.photo_urls.slice(0, 4)
                : [core.getImageSrc(product)];

            const badgeEl = $("#pqvBadge");
            badgeEl.textContent = availability.label;
            badgeEl.className = `pqv-badge pqv-badge--${availability.key}`;

            $("#pqvSku").textContent = sku ? `SKU: ${sku}` : "";
            $("#pqvTitle").textContent = product.titulo || "Producto";
            $("#pqvPrice").textContent = price.text;
            $("#pqvDesc").textContent = product.descripcion || product.descripcion_corta || "Equipo verificado y listo para usar.";

            const bullets = [];
            if (product.categoria) bullets.push(`Categoría: ${product.categoria}`);
            if (product.marca) bullets.push(`Marca / Modelo: ${product.marca}`);
            bullets.push("Entrega inmediata o envío coordinado a todo el país");
            bullets.push("Garantía y soporte técnico directo de MagosysTech");
            $("#pqvBullets").innerHTML = bullets.map((b) => `<li>${core.escapeHtml(b)}</li>`).join("");

            $("#pqvWaBtn").href = core.buildWhatsAppUrl(product);

            const mainImg = $("#pqvMainImg");
            mainImg.src = photos[0];
            mainImg.alt = product.titulo || "Producto";

            const thumbsEl = $("#pqvThumbs");
            thumbsEl.innerHTML = photos.map((src, idx) => `
                <button type="button" class="pqv-thumb ${idx === 0 ? "is-active" : ""}" data-src="${core.escapeHtml(src)}" aria-label="Ver foto ${idx + 1}">
                    <img src="${core.escapeHtml(src)}" alt="Miniatura ${idx + 1}" />
                </button>
            `).join("");

            let activeIdx = 0;
            const stageEl = $("#pqvStage");

            const setActivePhoto = (idx) => {
                activeIdx = (idx + photos.length) % photos.length;
                thumbsEl.querySelectorAll(".pqv-thumb").forEach((b, i) => {
                    b.classList.toggle("is-active", i === activeIdx);
                });
                mainImg.src = photos[activeIdx] || photos[0];
            };

            thumbsEl.querySelectorAll(".pqv-thumb").forEach((btn, idx) => {
                btn.addEventListener("mouseenter", () => setActivePhoto(idx));
                btn.addEventListener("click", () => setActivePhoto(idx));
            });

            const resetZoom = () => {
                if (stageEl) stageEl.classList.remove("is-zooming");
                mainImg.style.removeProperty("transform-origin");
            };
            resetZoom();

            if (stageEl && !stageEl.dataset.zoomBound) {
                stageEl.dataset.zoomBound = "1";
                const supportsHoverMouse = () => window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
                stageEl.addEventListener("pointermove", (ev) => {
                    if (ev.pointerType !== "mouse" || !supportsHoverMouse()) return;
                    const rect = stageEl.getBoundingClientRect();
                    if (!rect.width || !rect.height) return;
                    const xPct = Math.max(0, Math.min(100, ((ev.clientX - rect.left) / rect.width) * 100));
                    const yPct = Math.max(0, Math.min(100, ((ev.clientY - rect.top) / rect.height) * 100));
                    stageEl.classList.add("is-zooming");
                    mainImg.style.setProperty("transform-origin", `${xPct.toFixed(1)}% ${yPct.toFixed(1)}%`);
                });
                stageEl.addEventListener("pointerleave", resetZoom);
            }

            const openLightbox = () => {
                let lb = $("#pqvLightbox");
                if (!lb) {
                    lb = document.createElement("div");
                    lb.id = "pqvLightbox";
                    lb.className = "pqv-lightbox";
                    lb.innerHTML = `
                        <button type="button" class="pqv-lb-close" id="pqvLbClose" aria-label="Cerrar vista ampliada">&times;</button>
                        <button type="button" class="pqv-lb-prev" id="pqvLbPrev" aria-label="Foto anterior">&#8249;</button>
                        <img id="pqvLbImg" src="" alt="Vista ampliada" />
                        <button type="button" class="pqv-lb-next" id="pqvLbNext" aria-label="Foto siguiente">&#8250;</button>
                        <div class="pqv-lb-counter" id="pqvLbCounter"></div>
                    `;
                    document.body.appendChild(lb);
                    lb.querySelector("#pqvLbClose").addEventListener("click", () => lb.setAttribute("hidden", ""));
                    lb.addEventListener("click", (e) => {
                        if (e.target === lb) lb.setAttribute("hidden", "");
                    });
                }
                const list = Array.isArray(modal._currentPhotos) && modal._currentPhotos.length ? modal._currentPhotos : [mainImg.src];
                let lbIdx = Number(modal._currentIdx) || 0;
                const renderLb = () => {
                    lbIdx = (lbIdx + list.length) % list.length;
                    $("#pqvLbImg").src = list[lbIdx];
                    $("#pqvLbCounter").textContent = `${lbIdx + 1} / ${list.length}`;
                    $("#pqvLbPrev").hidden = list.length <= 1;
                    $("#pqvLbNext").hidden = list.length <= 1;
                };
                $("#pqvLbPrev").onclick = () => { lbIdx -= 1; renderLb(); };
                $("#pqvLbNext").onclick = () => { lbIdx += 1; renderLb(); };
                renderLb();
                lb.removeAttribute("hidden");
            };

            modal._currentPhotos = photos;
            Object.defineProperty(modal, "_currentIdx", {
                configurable: true,
                get: () => activeIdx,
            });

            if (stageEl) stageEl.onclick = openLightbox;
            const expandBtn = $("#pqvExpandBtn");
            if (expandBtn) expandBtn.onclick = openLightbox;

            modal.removeAttribute("hidden");
            requestAnimationFrame(() => modal.classList.add("is-open"));
            document.body.classList.add("pqv-lock-scroll");
        };

        return modal;
    }

    document.addEventListener("click", (event) => {
        if (event.target.closest(".product-gallery-dot")) return;
        const trigger = event.target.closest("[data-open-product]");
        if (!trigger) return;
        const pid = trigger.getAttribute("data-open-product");
        if (!pid) return;
        const modal = ensureProductModal();
        modal._openProduct(pid);
    });

    function init() {
        initMenu();
        initSearch();

        const paymentSelect = $("#cartPayment");
        if (paymentSelect) paymentMethod = paymentSelect.value || "EFECTIVO";

        initCartEvents();
        initFab();
        updateDeliveryUI();
        renderCart();
        initCatalog();
    }

    function initCartEvents() {
        const toggle = $(".cart-toggle");
        const close = $("#cartClose");
        const overlay = $("#cartOverlay");

        if (toggle) toggle.addEventListener("click", openCart);
        if (close) close.addEventListener("click", closeCart);
        if (overlay) overlay.addEventListener("click", closeCart);

        $$("[data-close-cart]").forEach((element) => {
            element.addEventListener("click", closeCart);
        });

        const items = $("#cartItems");
        if (items) {
            items.addEventListener("click", (event) => {
                const qtyButton = event.target.closest("[data-qty]");
                if (qtyButton) {
                    changeQuantity(qtyButton.getAttribute("data-qty"), parseInt(qtyButton.getAttribute("data-delta"), 10) || 1);
                    return;
                }

                const removeButton = event.target.closest("[data-remove]");
                if (removeButton) {
                    removeFromCart(removeButton.getAttribute("data-remove"));
                }
            });
        }

        const payment = $("#cartPayment");
        if (payment) {
            payment.addEventListener("change", () => {
                paymentMethod = payment.value || "EFECTIVO";
                renderCart();
            });
        }

        const fulfillmentInputs = $$('input[name="fulfillment"]');
        fulfillmentInputs.forEach((input) => {
            input.addEventListener("change", updateDeliveryUI);
        });

        const form = $("#checkoutForm");
        if (form) form.addEventListener("submit", handleCheckoutSubmit);
    }

    function updateDeliveryUI() {
        const checked = $('input[name="fulfillment"]:checked');
        const isShipping = checked && checked.value === "envio";
        const addressFields = $$("[data-address-field]");
        const addressInput = $("[data-address]");
        const provinceInput = $("[data-province]");
        const postalInput = $("[data-postal-code]");

        addressFields.forEach((field) => {
            field.hidden = !isShipping;
        });

        if (addressInput) addressInput.required = isShipping;
        if (provinceInput) provinceInput.required = isShipping;
        if (postalInput) postalInput.required = isShipping;
    }

    function initImageFallback() {
        document.addEventListener("error", (event) => {
            const image = event.target;
            if (!(image instanceof HTMLImageElement)) return;
            if (image.dataset.placeholderFallback === "true") return;
            if (image.src && image.src.indexOf("product-placeholder.svg") !== -1) return;

            image.dataset.placeholderFallback = "true";
            image.src = core.PLACEHOLDER;
        }, true);
    }


    const handleShippingFieldUpdate = (ev) => {
        if (!ev.target) return;
        if (ev.target.hasAttribute("data-postal-code")) {
            ev.target.value = String(ev.target.value || "").toUpperCase();
            syncProvinceWithPostalCode(true);
            renderCart();
        } else if (ev.target.name === "fulfillment" || ev.target.hasAttribute("data-province")) {
            renderCart();
        }
    };
    document.addEventListener("change", handleShippingFieldUpdate);
    document.addEventListener("input", handleShippingFieldUpdate);

    function showThankYouModal(code, whatsappUrl) {
        if (typeof closeCart === "function") {
            try { closeCart(); } catch (_) {}
        }
        document.querySelectorAll("#magosysThankYouModal, .thank-you-modal, .order-success-modal").forEach((el) => el.remove());

        const modal = document.createElement("div");
        modal.id = "magosysThankYouModal";
        modal.className = "ty-modal-backdrop";
        modal.innerHTML = `
            <div class="ty-modal-card" role="dialog" aria-modal="true" aria-labelledby="tyModalTitle">
                <h3 id="tyModalTitle" class="ty-modal-title">¡Gracias por tu compra!</h3>
                <p class="ty-modal-text">
                    Tu solicitud de pedido <span class="ty-modal-code">${code}</span> fue registrada. Hacé clic abajo para coordinar y realizar el pago por WhatsApp.
                </p>
                <div class="ty-modal-actions">
                    <a href="${whatsappUrl}" target="_blank" rel="noopener noreferrer" class="ty-modal-wa-btn">Ir a WhatsApp para pagar</a>
                    <button type="button" id="tyCloseBtn" class="ty-modal-close-btn">Cerrar</button>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        modal.querySelector("#tyCloseBtn").addEventListener("click", () => {
            modal.remove();
        });
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", init);
    } else {
        init();
    }

    initImageFallback();
})();