
window.CatalogoCore = (() => {
    const cfg = window.MAGOSYS_CONFIG || {};
    const API_BASE = cfg.ERP_API_BASE_URL || "https://magosystech.tail256f8a.ts.net";
    const WHATSAPP_PHONE = cfg.WHATSAPP_PHONE || cfg.WHATSAPP_NUMBER || "5491158471492";
    const STORAGE_KEY = cfg.CATALOG_CACHE_KEY || "magosys_catalog_cache_v3";
    const CATALOG_PATH = cfg.CATALOG_PATH || "/api/v1/ecommerce/public/catalog";
    const CHECKOUT_PATH = cfg.CHECKOUT_PATH || "/api/v1/ecommerce/public/checkout";
    const API_URL = `${API_BASE}${CATALOG_PATH}`;
    const CHECKOUT_URL = `${API_BASE}${CHECKOUT_PATH}`;
    const PLACEHOLDER = "assets/icons/product-placeholder.svg";
    const TTL = 2 * 60 * 1000;
    const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

    let allProducts = [];

    
    function cacheGet() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!Array.isArray(parsed.products)) return null;
            if (Date.now() - Number(parsed.ts || 0) > TTL) return null;
            return parsed.products;
        } catch (error) {
            return null;
        }
    }

    function cacheSet(products) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({ products, ts: Date.now() }));
        } catch (error) {
            
        }
    }

    function clearCache() {
        try {
            localStorage.removeItem(STORAGE_KEY);
        } catch (error) {
            
        }
    }

    
    function firstNumber() {
        for (let i = 0; i < arguments.length; i += 1) {
            const value = arguments[i];
            if (value === undefined || value === null || value === "") continue;
            if (typeof value === "number" && Number.isFinite(value)) return value;
            const text = String(value).trim();
            if (!text) continue;
            const parsed = parsePrice(text);
            if (parsed !== null) return parsed;
        }
        return null;
    }

    function parsePrice(value) {
        if (value === undefined || value === null) return null;
        if (typeof value === "number") return Number.isFinite(value) ? value : null;

        let text = String(value).trim();
        if (!text) return null;
        text = text.replace(/(USD|ARS|\$|€|GBP)/gi, "").trim();
        if (!text) return null;
        if (/^(consultar|cotizar|consulta|contacto|cotización|cotizacion)$/i.test(text)) return null;

        text = text.replace(/\s/g, "");
        const negative = text.startsWith("-");
        if (negative) text = text.slice(1);

        const hasDot = text.includes(".");
        const hasComma = text.includes(",");
        let normalized = text;

        if (hasDot && hasComma) {
            const lastDot = text.lastIndexOf(".");
            const lastComma = text.lastIndexOf(",");
            normalized = lastComma > lastDot
                ? text.replace(/\./g, "").replace(",", ".")
                : text.replace(/,/g, "");
        } else if (hasComma) {
            normalized = /^\d{1,3}(,\d{3})+$/.test(text) ? text.replace(/,/g, "") : text.replace(",", ".");
        } else if (hasDot) {
            normalized = /^\d{1,3}(\.\d{3})+$/.test(text) ? text.replace(/\./g, "") : text;
        }

        const number = Number(normalized);
        if (!Number.isFinite(number)) return null;
        return negative ? -number : number;
    }

    function normalizeProduct(raw, index) {
        if (!raw || typeof raw !== "object") return null;

        const id = String(raw.id ?? raw.codigo ?? raw.sku ?? `MST-${index + 1}`).trim() || `MST-${index + 1}`;
        const titulo = String(raw.titulo ?? raw.name ?? raw.title ?? "Producto").trim();
        const categoria = String(raw.categoria ?? raw.category ?? "General").trim();
        const descripcion = String(raw.descripcion_corta ?? raw.description ?? raw.resumen ?? "").trim();

        const especificaciones = Array.isArray(raw.especificaciones)
            ? raw.especificaciones.map((spec) => String(spec).trim()).filter(Boolean)
            : raw.especificaciones
                ? String(raw.especificaciones).split(/\n|;/).map((spec) => spec.trim()).filter(Boolean)
                : [];

        const cantidad = firstNumber(raw.cantidad, raw.stock, raw.stock_quantity, raw.stock_total, raw.stock_actual, raw.unidades);
        const precioContado = raw.cash_price ?? raw.precio_contado ?? raw.precio ?? raw.price ?? "";
        const precioLink = raw.link_price ?? raw.precio_link ?? precioContado;
        const cuota3 = raw.installments_3 ?? raw.cuotas_3 ?? "";
        const cuota6 = raw.installments_6 ?? raw.cuotas_6 ?? "";

        return {
            id,
            sku: raw.sku ?? raw.codigo ?? raw.code ?? "",
            titulo,
            categoria,
            descripcion_corta: descripcion,
            especificaciones,
            imagen_url: raw.imagen_url || raw.photo_url || raw.image || raw.image_url || "",
            photo_urls: Array.isArray(raw.photo_urls) && raw.photo_urls.length ? raw.photo_urls : ((raw.imagen_url || raw.photo_url) ? [raw.imagen_url || raw.photo_url] : []),
            imagenBase64: raw.imagenBase64 || "",
            imagenMimeType: raw.imagenMimeType || "image/jpeg",
            precio: precioContado,
            precio_contado: precioContado,
            precio_link: precioLink,
            precio_referencia: raw.precio_referencia ?? "",
            precio_usd: raw.precio_usd ?? "",
            moneda: raw.moneda || "ARS",
            oferta: raw.oferta || "",
            cuotas: raw.cuotas || "",
            cuotas_3: cuota3,
            cuotas_6: cuota6,
            installments_3: cuota3,
            installments_6: cuota6,
            modelo: raw.modelo || "",
            estado_producto: raw.estado_producto || raw.condition || "",
            cantidad,
            activo: raw.activo !== false,
            disponibilidad: raw.disponibilidad || raw.availability || raw.estado_stock || raw.stock_status || "",
            whatsapp_message: raw.whatsapp_message || "",
            especificaciones_raw: raw.especificaciones
        };
    }

    function normalizeProducts(list) {
        if (!Array.isArray(list)) return [];
        return list.map(normalizeProduct).filter(Boolean);
    }

    
    async function loadProducts() {
        try {
            const controller = new AbortController();
            const timer = setTimeout(() => controller.abort(), 8000);
            const response = await fetch(API_URL, {
                signal: controller.signal,
                headers: { Accept: "application/json" }
            });
            clearTimeout(timer);

            if (!response.ok) throw new Error(`Error API catálogo (HTTP ${response.status})`);
            const data = await response.json();
            const payload = data && !Array.isArray(data) ? (data.data || data) : data;
            const list = Array.isArray(payload)
                ? payload
                : (payload.items || payload.productos || payload.data || []);
            const products = normalizeProducts(list);
            if (!products.length) throw new Error("El ERP respondió sin productos");
            allProducts = products;
            cacheSet(products);
            return products;
        } catch (error) {
            console.warn("No se pudo cargar el catálogo desde el ERP:", error);
        }

        const cached = cacheGet();
        if (cached) {
            allProducts = normalizeProducts(cached);
            if (allProducts.length) return allProducts;
        }

        try {
            const response = await fetch("./data/productos.json", { cache: "no-store", headers: { Accept: "application/json" } });
            if (!response.ok) throw new Error(`Error al cargar el catálogo (HTTP ${response.status})`);
            const data = await response.json();
            const payload = data && !Array.isArray(data) ? (data.data || data) : data;
            const list = Array.isArray(payload)
                ? payload
                : (payload.items || payload.productos || payload.data || []);
            allProducts = normalizeProducts(list);
            return allProducts;
        } catch (error) {
            console.error("No se pudo cargar el catálogo local:", error);
            allProducts = [];
            return [];
        }
    }

    function getProducts() {
        return allProducts;
    }

    function getProductById(id) {
        return allProducts.find((product) => product.id === String(id)) || null;
    }

    
    function formatAmount(value, currency = "ARS") {
        if (value === null || value === undefined || Number.isNaN(value)) return "Consultar precio";
        return new Intl.NumberFormat("es-AR", {
            style: "currency",
            currency,
            minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
            maximumFractionDigits: 2
        }).format(value);
    }

    function getPrice(item, method = "CONTADO") {
        const useUsd = item.moneda === "USD" || item.precio_usd;
        const cash = parsePrice(useUsd ? (item.precio_usd || item.precio_contado || item.precio) : (item.precio_contado || item.precio || item.precio_referencia));
        const link = parsePrice(useUsd ? cash : (item.precio_link || item.link_price || item.precio_contado || item.precio));
        const cuota3 = parsePrice(item.cuotas_3 || item.installments_3);
        const cuota6 = parsePrice(item.cuotas_6 || item.installments_6);
        const currency = useUsd ? "USD" : "ARS";

        let numeric = null;
        if (method === "LINK") numeric = link ?? cash;
        else if (method === "CUOTAS_3") numeric = cuota3 ?? cash;
        else if (method === "CUOTAS_6") numeric = cuota6 ?? cash;
        else numeric = cash ?? link;

        if (numeric === null) {
            return { text: "Consultar precio", numeric: null, available: false, currency, method, cash, link, cuota3, cuota6 };
        }

        return {
            text: formatAmount(numeric, currency),
            numeric,
            available: true,
            currency,
            method,
            cash,
            link,
            cuota3,
            cuota6
        };
    }

    function getAvailability(item) {
        const raw = item.disponibilidad;
        if (raw) {
            const text = String(raw).toLowerCase();
            if (/on[_ -]?demand|pedido|cotizar|consultar|sin stock|no disponible|agotado/.test(text)) {
                return { key: "order", label: "A pedido" };
            }
            if (/stock|dispon|inventario|available/.test(text)) {
                return { key: "in", label: "En stock" };
            }
        }

        const quantity = firstNumber(item.cantidad, item.stock, item.stock_quantity, item.stock_total, item.stock_actual, item.unidades);
        if (quantity !== null) {
            return quantity > 0
                ? { key: "in", label: "En stock" }
                : { key: "order", label: "A pedido" };
        }

        return { key: "in", label: "En stock" };
    }

    function getSku(item) {
        const sku = String(item.sku || item.codigo || item.code || "").trim();
        if (sku) return sku;
        const id = String(item.id || "").trim();
        return id && !UUID_PATTERN.test(id) ? id : "";
    }

    function getCuotasText(item, price) {
        if (item.cuotas) return String(item.cuotas);
        const cuota3 = parsePrice(item.cuotas_3 || item.installments_3);
        const cuota6 = parsePrice(item.cuotas_6 || item.installments_6);
        if (cuota3 !== null || cuota6 !== null) {
            const parts = [];
            if (cuota3 !== null) parts.push(`3x ${formatAmount(cuota3)}`);
            if (cuota6 !== null) parts.push(`6x ${formatAmount(cuota6)}`);
            return `${parts.join(" · ")} c/u*`;
        }
        if (price && price.available) return "3x y 6x sin interés*";
        return "Consultamos condiciones";
    }

    
    function escapeHtml(value) {
        return String(value ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    function isValidImageUrl(url) {
        if (!url || typeof url !== "string") return false;
        const trimmed = url.trim();
        return /^(https?:\/\/|data:image\/|\/\.?\.\/)/i.test(trimmed);
    }

    function getImageSrc(item) {
        if (isValidImageUrl(item.imagen_url)) return item.imagen_url.trim();
        if (item.imagenBase64) return `data:${item.imagenMimeType || "image/jpeg"};base64,${item.imagenBase64}`;
        return PLACEHOLDER;
    }

    function buildWhatsAppUrl(item, extraText) {
        const price = getPrice(item, "CONTADO");
        const availability = getAvailability(item);
        const sku = getSku(item);
        const availabilityText = `Disponibilidad: ${availability.label}`;
        const skuLine = sku ? ` (SKU:${sku})` : "";
        const configured = String(extraText || item.whatsapp_message || "").trim();
        const technicalPattern = /(^|\s)(stock|on[_ -]?demand|cantidad)\s*[:\-]|\bdisponibilidad\s*:|\buuid\b|id interno|codigo interno/i;
        const lines = configured
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter((line) => line && !technicalPattern.test(line));
        let message = lines.join("\n").trim();

        if (!message) {
            message = `Hola MagosysTech, quiero consultar por *${item.titulo}*${skuLine}.\nPrecio contado/transferencia: ${price.text}`;
        } else {
            if (!/precio/i.test(message)) message += `\nPrecio contado/transferencia: ${price.text}`;
            if (sku && !/sku:/i.test(message)) message += `\nSKU: ${sku}`;
        }

        message = `${message}\n${availabilityText}`;
        return `https://wa.me/${WHATSAPP_PHONE}?text=${encodeURIComponent(message)}`;
    }

    
    function renderStoreCard(item) {
        const price = getPrice(item, "CONTADO");
        const availability = getAvailability(item);
        const image = getImageSrc(item);
        const whatsappUrl = buildWhatsAppUrl(item);
        const cuotas = getCuotasText(item, price);
        const showCategory = item.categoria && item.categoria !== "General";
        const offer = item.oferta
            ? `<span class="product-card__offer">${escapeHtml(item.oferta)}</span>`
            : "";
        const sku = getSku(item);

        return `
            <article class="product-card" data-product-id="${escapeHtml(item.id)}">
                <div class="product-card__media" data-gallery-index="0" data-open-product="${escapeHtml(item.id)}" role="button" tabindex="0" title="Ver fotos y detalles">
                    <img class="product-card__image" src="${escapeHtml(image)}" alt="${escapeHtml(item.titulo)}" width="600" height="450" loading="lazy" decoding="async">
                    <span class="product-card__badge product-card__badge--${availability.key}">${escapeHtml(availability.label)}</span>
                    ${offer}
                    ${Array.isArray(item.photo_urls) && item.photo_urls.length > 1 ? `
                    <div class="product-gallery-dots" aria-label="Galería de fotos">
                        ${item.photo_urls.slice(0, 4).map((purl, pIdx) => `
                            <button type="button" class="product-gallery-dot ${pIdx === 0 ? "is-active" : ""}" data-photo-src="${escapeHtml(purl)}" data-photo-idx="${pIdx}" aria-label="Ver foto ${pIdx + 1}"></button>
                        `).join("")}
                    </div>` : ""}
                </div>
                <div class="product-card__body">
                    ${showCategory ? `<span class="product-card__chip" title="${escapeHtml(item.categoria)}">${escapeHtml(item.categoria)}</span>` : ""}
                    ${sku ? `<span class="product-card__ref">SKU: ${escapeHtml(sku)}</span>` : ""}
                    <h3 class="product-card__title" data-open-product="${escapeHtml(item.id)}" role="button" tabindex="0">${escapeHtml(item.titulo)}</h3>
                    <p class="product-card__desc">${escapeHtml(item.descripcion_corta)}</p>
                    <div class="product-card__purchase">
                        <span class="product-card__price-label">Precio contado / transferencia</span>
                        <strong class="product-card__price">${escapeHtml(price.text)}</strong>
                        <span class="product-card__cuotas">Consultá planes en cuotas</span>
                        <button type="button" class="product-card__detail-link" data-open-product="${escapeHtml(item.id)}">
                            <i class="fas fa-images" aria-hidden="true"></i> Ver fotos y detalles
                        </button>
                    </div>
                    <div class="product-card__actions">
                        <button type="button" class="button button-primary product-card__add" data-add-product="${escapeHtml(item.id)}">
                            <i class="fas fa-cart-plus" aria-hidden="true"></i> Agregar al carrito
                        </button>
                        <a class="button button-whatsapp product-card__wa" href="${escapeHtml(whatsappUrl)}" target="_blank" rel="noopener noreferrer">
                            <i class="fab fa-whatsapp" aria-hidden="true"></i> WhatsApp
                        </a>
                    </div>
                    <p class="product-card__note">*Sujeto a aprobación y condiciones.</p>
                </div>
            </article>
        `;
    }

    
    function matchesQuery(item, query) {
        if (!query) return true;
        const haystack = [
            item.titulo,
            item.categoria,
            item.id,
            item.modelo,
            item.descripcion_corta,
            ...(item.especificaciones || [])
        ].join(" ").toLowerCase();
        return haystack.includes(String(query).toLowerCase());
    }

    function filterStore(products, options) {
        const opts = options || {};
        const query = String(opts.query || "").trim();
        const availability = opts.availability || "all";
        const sort = opts.sort || "featured";

        let list = products.filter((item) => item.activo !== false);
        if (availability !== "all") {
            list = list.filter((item) => getAvailability(item).key === availability);
        }
        if (query) list = list.filter((item) => matchesQuery(item, query));

        const category = String(opts.category || "all").trim();
        if (category && category !== "all") {
            const catLower = category.toLowerCase();
            list = list.filter((item) => String(item.categoria || "").toLowerCase() === catLower);
        }

        if (sort === "menor" || sort === "mayor") {
            const factor = sort === "menor" ? 1 : -1;
            list = [...list].sort((a, b) => {
                const priceA = getPrice(a).numeric;
                const priceB = getPrice(b).numeric;
                const valueA = priceA === null ? Infinity : priceA;
                const valueB = priceB === null ? Infinity : priceB;
                return (valueA - valueB) * factor;
            });
        }

        return list;
    }

    function getCategories(products) {
        return ["Todos", ...new Set(products.map((item) => item.categoria).filter(Boolean))].sort();
    }

    return {
        API_URL,
        CHECKOUT_URL,
        WHATSAPP_PHONE,
        PLACEHOLDER,
        loadProducts,
        getProducts,
        getProductById,
        clearCache,
        escapeHtml,
        parsePrice,
        getPrice,
        getAvailability,
        getCuotasText,
        getImageSrc,
        buildWhatsAppUrl,
        renderStoreCard,
        filterStore,
        getCategories,
        formatAmount,
        getSku
    };
})();

(function initCategoryDropdown() {
    if (window.__mlCategoriesDropdownReady) return;
    window.__mlCategoriesDropdownReady = true;

    const core = window.CatalogoCore || {};

    const BASE_CATEGORIES = [
        { label: "Todo el catálogo", value: "all" },
        { label: "Equipos y TV Box", value: "EQUIPOS_Y_TV_BOX" },
        { label: "Accesorios", value: "ACCESORIOS" }
    ];

    const getDropdown = () => document.getElementById("mlCatDropdown");
    const getMenu = () => document.getElementById("mlCatMenu");
    const getTrigger = () => document.getElementById("mlCatTrigger");
    const getLabel = () => document.getElementById("mlCatCurrentLabel");

    const setOpen = (open) => {
        const dd = getDropdown();
        const tr = getTrigger();
        if (!dd || !tr) return;
        dd.classList.toggle("is-open", open);
        tr.setAttribute("aria-expanded", String(open));

        const menu = getMenu();
        if (!menu) return;
        if (open) {
            menu.style.position = "fixed";
            menu.style.zIndex = "9999";
            menu.style.minWidth = "260px";
            menu.style.maxWidth = "360px";
            menu.style.background = "#1e242d";
            positionMenu();
        } else {
            menu.style.position = "";
            menu.style.zIndex = "";
            menu.style.minWidth = "";
            menu.style.maxWidth = "";
            menu.style.background = "";
            menu.style.left = "";
            menu.style.top = "";
            menu.style.width = "";
        }
    };

    function positionMenu() {
        const tr = getTrigger();
        const menu = getMenu();
        if (!tr || !menu) return;
        const rect = tr.getBoundingClientRect();
        const width = Math.min(Math.max(rect.width, 260), 360);
        menu.style.width = width + "px";
        let left = rect.left;
        let top = rect.bottom + 8;
        if (left + width > window.innerWidth - 12) left = window.innerWidth - width - 12;
        if (left < 12) left = 12;
        if (top + 220 > window.innerHeight + 8) top = Math.max(8, rect.top - 220 - 8);
        menu.style.left = left + "px";
        menu.style.top = top + "px";
    }

    function createOption(label, value, active) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "ml-cat-option" + (active ? " is-active" : "");
        btn.setAttribute("role", "menuitem");
        btn.setAttribute("data-cat-filter", value);
        const span = document.createElement("span");
        span.textContent = label;
        btn.appendChild(span);
        return btn;
    }

    async function loadCategoryList() {
        const products = Array.isArray(core.getProducts ? core.getProducts() : null) ? core.getProducts() : [];
        const fromLoaded = products.map((p) => String(p.categoria || "").trim());

        try {
            const response = await fetch("./data/productos.json", {
                cache: "no-store",
                headers: { Accept: "application/json" }
            });
            if (response.ok) {
                const data = await response.json();
                const payload = data && !Array.isArray(data) ? (data.data || data) : data;
                const erpCats = Array.isArray(payload?.categories)
                    ? payload.categories.map((c) => String(c || "").trim())
                    : [];
                const list = Array.isArray(payload)
                    ? payload
                    : (payload.items || payload.productos || payload.data || []);
                const fromJson = list.map((it) => it && String(it.category ?? it.categoria ?? "").trim());
                const merged = [...new Set([...erpCats, ...fromJson, ...fromLoaded])]
                    .filter((c) => c && c.toLowerCase() !== "general");
                if (merged.length) return merged;
            }
        } catch (_) {
            // fallback a productos en memoria
        }

        return [...new Set(fromLoaded)]
            .filter((c) => c && c.toLowerCase() !== "general")
            .sort((a, b) => a.localeCompare(b, "es"));
    }

    function rebuildMenu(cats) {
        const menu = getMenu();
        if (!menu) return;
        menu.innerHTML = "";

        const hasCatalog = cats.length > 0;
        const catSet = new Set(cats.map((c) => c.toLowerCase()));
        const usedBase = new Set();

        if (hasCatalog) {
            BASE_CATEGORIES.slice(1).forEach((opt) => {
                if (catSet.has(opt.value.toLowerCase())) {
                    usedBase.add(opt.value.toLowerCase());
                    menu.appendChild(createOption(opt.label, opt.value, false));
                }
            });

            cats.forEach((cat) => {
                if (usedBase.has(cat.toLowerCase())) return;
                menu.appendChild(createOption(cat, cat, false));
            });
        } else {
            BASE_CATEGORIES.slice(1).forEach((opt) => {
                menu.appendChild(createOption(opt.label, opt.value, false));
            });
        }

        menu.prepend(createOption("Todo el catálogo", "all", true));
    }

    function syncStoreFilter(filterVal) {
        const proxy = document.createElement("button");
        proxy.className = "ml-cat-pill";
        proxy.setAttribute("data-cat-filter", filterVal);
        document.body.appendChild(proxy);
        proxy.click();
        proxy.remove();
    }

    document.addEventListener("click", (e) => {
        const target = e.target;
        if (!(target instanceof Element)) return;

        const trigger = target.closest("#mlCatTrigger");
        if (trigger) {
            e.preventDefault();
            const dd = getDropdown();
            const isOpen = dd && dd.classList.contains("is-open");
            if (isOpen) {
                setOpen(false);
                return;
            }
            loadCategoryList().then((cats) => {
                rebuildMenu(cats);
                setOpen(true);
            });
            return;
        }

        const option = target.closest("#mlCatMenu .ml-cat-option");
        if (option) {
            const filterVal = option.getAttribute("data-cat-filter") || "all";
            const text = option.textContent ? option.textContent.trim() : "";
            const label = getLabel();
            if (label) label.textContent = filterVal === "all" ? "Categorías" : (text || "Categorías");

            document.querySelectorAll("#mlCatMenu .ml-cat-option").forEach((el) => {
                el.classList.toggle("is-active", el === option);
            });

            syncStoreFilter(filterVal);
            setOpen(false);
            return;
        }

        const dd = getDropdown();
        if (dd && dd.classList.contains("is-open") && !target.closest("#mlCatDropdown")) {
            setOpen(false);
        }
    });

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") setOpen(false);
    });

    const keepPositioned = () => {
        if (getDropdown()?.classList.contains("is-open")) positionMenu();
    };
    window.addEventListener("scroll", keepPositioned, { passive: true });
    window.addEventListener("resize", keepPositioned);
})();
