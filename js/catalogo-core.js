/* ============================================================
   CatalogoCore — Módulo compartido de datos, caché y modal
   Usado por index.html y catalogo.html sin duplicar código.
   ============================================================ */
window.CatalogoCore = (() => {
    const cfg = window.MAGOSYS_CONFIG || {};
    const API_BASE = cfg.ERP_API_BASE_URL || "https://magosystech.tail256f8a.ts.net";
    const API_URL = `${API_BASE}/api/v1/ecommerce/public/catalog`;
    const WHATSAPP_NUMBER = cfg.WHATSAPP_NUMBER || "541158471492";
    const STORAGE_KEY = cfg.CATALOG_CACHE_KEY || "magosys_catalog_cache_v1";
    const TTL = 5 * 60 * 1000; // 5 minutos

    let allProducts = [];

    /* ---------- Caché rápida en sessionStorage ---------- */
    function cacheGet() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return null;
            const { products, ts } = JSON.parse(raw);
            if (!Array.isArray(products)) return null;
            if (Date.now() - ts > TTL) return null;
            return products;
        } catch (e) {
            return null;
        }
    }

    function cacheSet(products) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ products, ts: Date.now() }));
        } catch (e) {
            /* sessionStorage no disponible o lleno: se ignora silenciosamente */
        }
    }

    function clearCache() {
        try {
            localStorage.removeItem(STORAGE_KEY);
        } catch (e) {
            /* ignorar */
        }
    }

    /* ---------- Carga de productos ---------- */
    async function loadProducts() {
        try {
            const response = await fetch(API_URL);
            if (!response.ok) throw new Error(`Error API catálogo (HTTP ${response.status})`);
            const data = await response.json();
            const products = Array.isArray(data) ? data : (data.productos || data.items || []);
            allProducts = products;
            cacheSet(products);
            return products;
        } catch (error) {
            console.error("No se pudo cargar desde ERP:", error);
        }
        const cached = cacheGet();
        if (cached) {
            allProducts = cached;
            return cached;
        }
        try {
            const response = await fetch("./data/productos.json");
            if (!response.ok) throw new Error(`Error al cargar el catálogo (HTTP ${response.status})`);
            const products = await response.json();
            allProducts = products;
            return products;
        } catch (error) {
            console.error("No se pudo cargar el catálogo de productos:", error);
            allProducts = [];
            return [];
        }
    }

    function getProducts() {
        return allProducts;
    }

    /* ---------- Utilidades ---------- */
    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    function formatearPrecio(precio) {
        if (precio === undefined || precio === null || precio === "") return null;
        const t = String(precio).trim();
        if (!t || t.toLowerCase() === "consultar") return "Consultar precio";
        if (t.startsWith("$") || t.startsWith("USD")) return t;
        const limpio = t.replace(/[.,\s]/g, "");
        const num = Number(limpio);
        if (Number.isNaN(num)) return `$ ${t}`;
        return `$ ${num.toLocaleString("es-AR")}`;
    }

    function formatPriceItem(item) {
        if (item.moneda === "USD" && item.precio_usd) {
            const num = Number(String(item.precio_usd).replace(/[^0-9]/g, ""));
            if (Number.isNaN(num)) return `USD ${String(item.precio_usd)}`;
            return `USD ${num.toLocaleString("es-AR")}`;
        }
        return formatearPrecio(item.precio || item.precio_referencia || "");
    }

    function getCantidad(item) {
        const c = item.cantidad;
        if (c === undefined || c === null || c === "") return 1;
        return Number(c);
    }

    function precioNumerico(item) {
        const t = formatPriceItem(item);
        const n = Number(String(t).replace(/[^0-9]/g, ""));
        return Number.isNaN(n) ? Infinity : n;
    }

    function isValidImageUrl(url) {
        if (!url || typeof url !== "string") return false;
        const t = url.trim();
        if (!t) return false;
        return (
            t.startsWith("http://") ||
            t.startsWith("https://") ||
            t.startsWith("data:image/") ||
            t.startsWith("./") ||
            t.startsWith("../")
        );
    }

    function getImageSrc(item) {
        if (isValidImageUrl(item.imagen_url)) return item.imagen_url;
        if (item.imagenBase64) return `data:${item.imagenMimeType || "image/jpeg"};base64,${item.imagenBase64}`;
        return "./assets/icons/hero.webp";
    }

    function buildWhatsAppUrl(item, textoExtra = "") {
        const message = textoExtra || `Hola MagosysTech, quiero consultar precio y disponibilidad de *${item.titulo}* (Ref:${item.id})\n\n`;
        return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
    }

    function getCategories(products) {
        const cats = [...new Set(products.map(p => p.categoria).filter(Boolean))].sort();
        return ["Todos", ...cats];
    }

    function filterProducts(products, category, query) {
        return products.filter(item => {
            if (!item.activo) return false;
            if (category !== "all" && String(item.categoria).toLowerCase() !== String(category).toLowerCase()) return false;
            if (!query) return true;
            const q = String(query).toLowerCase();
            return (
                String(item.titulo).toLowerCase().includes(q) ||
                String(item.categoria).toLowerCase().includes(q) ||
                String(item.id).toLowerCase().includes(q) ||
                String(item.modelo).toLowerCase().includes(q) ||
                String(item.descripcion_corta).toLowerCase().includes(q) ||
                (item.especificaciones || []).some(spec => String(spec).toLowerCase().includes(q))
            );
        });
    }

    function sortProducts(products, sort) {
        const arr = [...products];
        if (sort === "menor") {
            arr.sort((a, b) => precioNumerico(a) - precioNumerico(b));
        } else if (sort === "mayor") {
            arr.sort((a, b) => precioNumerico(b) - precioNumerico(a));
        }
        return arr;
    }

    function estadoBadgeHtml(item) {
        const estado = String(item.estado_producto || "").trim();
        if (!estado) return "";
        let klass = "estado-usado";
        if (estado === "Nuevo") klass = "estado-nuevo";
        else if (estado === "Reacondicionado") klass = "estado-reacondicionado";
        return `<span class="product-card__estado ${klass}">${escapeHtml(estado)}</span>`;
    }

    function stockHtml(item) {
        const cantidad = getCantidad(item);
        if (cantidad === 0) {
            return `<span class="product-card__stock disponible"><i class="fas fa-exclamation-triangle" aria-hidden="true"></i> Sin stock</span>`;
        }
        return `<span class="product-card__stock disponible"><i class="fas fa-check-circle" aria-hidden="true"></i> Stock disponible (${cantidad})</span>`;
    }

    /* ---------- HTML de tarjeta ---------- */
    function renderCard(item) {
        const whatsappUrl = buildWhatsAppUrl(item);
        const imageSrc = getImageSrc(item);
        const precioTexto = formatPriceItem(item);
        const tienePrecio = precioTexto && precioTexto !== "Consultar precio";
        const ctaText = tienePrecio ? "Consultar / Comprar" : "Consultar Precio";
        const ofertaHtml = item.oferta ? `<span class="product-card__oferta">${escapeHtml(item.oferta)}</span>` : "";
        const modeloHtml = item.modelo ? `<span class="product-card__modelo">Modelo: ${escapeHtml(item.modelo)}</span>` : "";
        const estadoHtml = estadoBadgeHtml(item);
        const stockHtmlEl = stockHtml(item);

        return `
            <article class="product-card" data-id="${escapeHtml(item.id)}">
                <div class="product-card__media">
                    <img class="product-card__image" src="${escapeHtml(imageSrc)}" alt="${escapeHtml(item.titulo)}" width="400" height="400" loading="lazy" decoding="async" onerror="this.src='./assets/icons/hero.webp'; this.classList.add('product-card__image--error');">
                    <span class="product-card__badge">${escapeHtml(item.categoria)}</span>
                    ${estadoHtml}
                </div>
                <div class="product-card__content">
                    <span class="product-card__ref">Ref: #${escapeHtml(item.id)}</span>
                    ${modeloHtml}
                    <h3 class="product-card__title">${escapeHtml(item.titulo)}</h3>
                    ${precioTexto ? `<span class="product-card__price">${escapeHtml(precioTexto)}</span>` : ""}
                    ${item.cuotas ? `<span class="product-card__cuotas">${escapeHtml(item.cuotas)}</span>` : ""}
                    ${stockHtmlEl}
                    ${ofertaHtml}
                    <div class="product-card__actions">
                        <button type="button" class="product-card__btn-detail" data-action="quickview" data-id="${escapeHtml(item.id)}">Ver detalles</button>
                        <a class="product-card__cta product-card__cta--buy" href="${API_BASE}/api/v1/ecommerce/public/checkout?product=${encodeURIComponent(item.id)}" target="_blank" rel="noopener noreferrer">
                            <i class="fas fa-shopping-cart" aria-hidden="true"></i> Comprar
                        </a>
                        <a class="product-card__cta" href="${whatsappUrl}" target="_blank" rel="noopener noreferrer">
                            <i class="fab fa-whatsapp" aria-hidden="true"></i> ${ctaText}
                        </a>
                    </div>
                </div>
            </article>
        `;
    }

    /* ---------- Modal de detalles ---------- */
    function openModal(els, item) {
        const whatsappUrl = buildWhatsAppUrl(item);
        const precioTexto = formatPriceItem(item);
        const tienePrecio = precioTexto && precioTexto !== "Consultar precio";

        els.image.src = isValidImageUrl(item.imagen_url) ? item.imagen_url : "./assets/icons/hero.webp";
        els.image.alt = escapeHtml(item.titulo);
        els.badge.textContent = escapeHtml(item.categoria);
        els.title.textContent = escapeHtml(item.titulo);
        els.ref.textContent = `Ref: #${escapeHtml(item.id)}`;

        const modeloEl = els.modal.querySelector(".quickview-modelo");
        if (modeloEl) {
            if (item.modelo) {
                modeloEl.textContent = `Modelo: ${escapeHtml(item.modelo)}`;
                modeloEl.style.display = "block";
            } else {
                modeloEl.style.display = "none";
            }
        }

        const estadoEl = els.modal.querySelector(".quickview-estado");
        if (estadoEl) {
            if (item.estado_producto) {
                estadoEl.textContent = escapeHtml(item.estado_producto);
                estadoEl.className = "quickview-estado " +
                    (item.estado_producto === "Nuevo" ? "estado-nuevo" :
                        item.estado_producto === "Reacondicionado" ? "estado-reacondicionado" : "estado-usado");
                estadoEl.style.display = "inline-block";
            } else {
                estadoEl.style.display = "none";
            }
        }

        const stockEl = els.modal.querySelector(".quickview-stock");
        if (stockEl) {
            const cantidad = getCantidad(item);
            if (cantidad === 0) {
                stockEl.textContent = "Sin stock";
                stockEl.className = "quickview-stock";
            } else {
                stockEl.textContent = `Stock disponible: ${cantidad}`;
                stockEl.className = "quickview-stock disponible";
            }
            stockEl.style.display = "block";
        }

        const existingPrice = els.modal.querySelector(".quickview-price");
        if (existingPrice) existingPrice.remove();
        if (precioTexto) {
            const priceEl = document.createElement("span");
            priceEl.className = "quickview-price";
            priceEl.textContent = precioTexto;
            els.ref.parentNode.insertBefore(priceEl, els.ref.nextSibling);
        }

        els.desc.textContent = escapeHtml(item.descripcion_corta);
        els.specs.innerHTML = (item.especificaciones || [])
            .map(spec => {
                const cleanSpec = String(spec).replace(/^[\s•\-\*]+/, "").trim();
                return `<li><i class="fas fa-check" aria-hidden="true"></i> <span>${escapeHtml(cleanSpec)}</span></li>`;
            })
            .join("");
        els.cta.innerHTML = tienePrecio
            ? `<i class="fab fa-whatsapp" aria-hidden="true"></i> Consultar / Comprar`
            : `<i class="fab fa-whatsapp" aria-hidden="true"></i> Consultar Precio por WhatsApp`;
        els.cta.className = "quickview-cta";
        els.cta.href = whatsappUrl;

        els.modal.showModal();
        document.body.style.overflow = "hidden";
    }

    function closeModal(els) {
        els.modal.close();
        document.body.style.overflow = "";
    }

    function wireModal(els) {
        els.close.addEventListener("click", () => closeModal(els));
        els.overlay.addEventListener("click", (e) => {
            if (e.target === els.overlay) closeModal(els);
        });
        els.content.addEventListener("click", (e) => e.stopPropagation());
        els.modal.addEventListener("click", (e) => {
            const rect = els.modal.getBoundingClientRect();
            if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) {
                closeModal(els);
            }
        });
        window.addEventListener("keydown", (e) => {
            if (e.key === "Escape" && els.modal.open) closeModal(els);
        });
    }

    return {
        API_URL,
        API_BASE,
        CHECKOUT_URL: `${API_BASE}/api/v1/ecommerce/public/checkout`,
        STORAGE_KEY,
        loadProducts,
        getProducts,
        clearCache,
        escapeHtml,
        formatearPrecio,
        formatPriceItem,
        getImageSrc,
        buildWhatsAppUrl,
        getCategories,
        filterProducts,
        sortProducts,
        renderCard,
        openModal,
        closeModal,
        wireModal
    };
})();
