(() => {
    const gridWrap = document.getElementById("productsGridWrap");
    const grid = document.getElementById("productsGrid");
    const emptyState = document.getElementById("productsEmpty");
    const toggleBtn = document.getElementById("productsToggleBtn");
    const toggleCount = document.getElementById("productsCount");
    const prevBtn = document.getElementById("carouselPrev");
    const nextBtn = document.getElementById("carouselNext");
    const searchInput = document.getElementById("productSearchInput");
    const filterPills = document.querySelectorAll(".filter-pill");

    if (!grid) return;

    let allProducts = [];
    let currentCategory = "all";
    let currentQuery = "";
    let isExpanded = false;

    const WHATSAPP_NUMBER = "541158471492";
    const API_URL = "https://script.google.com/macros/s/AKfycbzilYvXjGAPvass8hPPUhlbu_nCpdVHUoK3ILcReJ5xsr2Vmxlof2egk-9uhndftT7l3g/exec";

    /* ---------- Modal Vista Rápida ---------- */
    const modal = document.getElementById("quickviewModal");
    const modalOverlay = document.getElementById("modalOverlay");
    const modalContent = document.getElementById("modalContent");
    const modalClose = document.getElementById("quickviewClose");
    const modalImage = document.getElementById("quickviewImage");
    const modalBadge = document.getElementById("quickviewBadge");
    const modalTitle = document.getElementById("quickviewTitle");
    const modalRef = document.getElementById("quickviewRef");
    const modalDesc = document.getElementById("quickviewDesc");
    const modalSpecs = document.getElementById("quickviewSpecs");
    const modalCta = document.getElementById("quickviewCta");

    function openModal(item) {
        const message = `Hola MagosysTech, quiero consultar precio y disponibilidad de *${item.titulo}* (Ref:${item.id})\n\n`;
        const encodedMessage = encodeURIComponent(message);
        const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodedMessage}`;
        const precioTexto = formatearPrecio(item.precio || item.precio_referencia || "");
        const tienePrecio = precioTexto && precioTexto !== "Consultar precio";

        modalImage.src = isValidImageUrl(item.imagen_url) ? item.imagen_url : "../assets/icons/hero.webp";
        modalImage.alt = escapeHtml(item.titulo);
        modalBadge.textContent = escapeHtml(item.categoria);
        modalTitle.textContent = escapeHtml(item.titulo);
        modalRef.textContent = `Ref: #${escapeHtml(item.id)}`;

        const existingPrice = modal.querySelector(".quickview-price");
        if (existingPrice) existingPrice.remove();
        if (precioTexto) {
            const priceEl = document.createElement("span");
            priceEl.className = "quickview-price";
            priceEl.textContent = precioTexto;
            modalRef.parentNode.insertBefore(priceEl, modalRef.nextSibling);
        }

        modalDesc.textContent = escapeHtml(item.descripcion_corta);
        modalSpecs.innerHTML = (item.especificaciones || [])
            .map(spec => {
                const cleanSpec = String(spec).replace(/^[\s•\-\*]+/, "").trim();
                return `<li><i class="fas fa-check" aria-hidden="true"></i> <span>${escapeHtml(cleanSpec)}</span></li>`;
            })
            .join("");
        modalCta.innerHTML = tienePrecio
            ? `<i class="fab fa-whatsapp" aria-hidden="true"></i> Consultar / Comprar`
            : `<i class="fab fa-whatsapp" aria-hidden="true"></i> Consultar Precio por WhatsApp`;
        modalCta.href = whatsappUrl;

        modal.showModal();
        document.body.style.overflow = 'hidden';
    }

    function closeModal() {
        modal.close();
        document.body.style.overflow = '';
    }

    modalClose.addEventListener("click", closeModal);
    modalOverlay.addEventListener("click", (e) => {
        if (e.target === modalOverlay) closeModal();
    });
    modalContent.addEventListener("click", (e) => {
        e.stopPropagation();
    });
    modal.addEventListener("click", (e) => {
        const rect = modal.getBoundingClientRect();
        if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) {
            closeModal();
        }
    });
    window.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && modal.open) closeModal();
    });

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
        if (!precio || typeof precio !== "string") return null;
        const t = precio.trim();
        if (!t || t.toLowerCase() === "consultar") return "Consultar precio";
        if (t.startsWith("$") || t.startsWith("USD")) return t;
        const limpio = t.replace(/[.,\s]/g, "");
        const num = Number(limpio);
        if (Number.isNaN(num)) return `$ ${t}`;
        return `$ ${num.toLocaleString("es-AR")}`;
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
        return "../assets/icons/hero.webp";
    }

    function resetCarousel() {
        if (gridWrap) gridWrap.scrollLeft = 0;
    }

    /* ---------- Render ---------- */
    function renderProducts() {
        const filtered = allProducts.filter(item => {
            if (!item.activo) return false;
            const matchesCategory = currentCategory === "all" || item.categoria.toLowerCase() === currentCategory.toLowerCase();
            if (!matchesCategory) return false;
            if (!currentQuery) return true;
            const q = currentQuery.toLowerCase();
            return (
                item.titulo.toLowerCase().includes(q) ||
                item.categoria.toLowerCase().includes(q) ||
                item.id.toLowerCase().includes(q) ||
                item.descripcion_corta.toLowerCase().includes(q) ||
                (item.especificaciones || []).some(spec => spec.toLowerCase().includes(q))
            );
        });

        toggleCount.textContent = String(filtered.length);

        if (filtered.length === 0) {
            grid.innerHTML = "";
            emptyState.hidden = false;
            toggleBtn.classList.remove("products-toggle-btn--visible");
            return;
        }

        emptyState.hidden = true;

        const showToggle = filtered.length > 3;
        if (showToggle) {
            toggleBtn.classList.add("products-toggle-btn--visible");
            toggleBtn.textContent = isExpanded
                ? "Volver a vista compacta"
                : `Ver catálogo completo (${filtered.length} productos)`;
        } else {
            toggleBtn.classList.remove("products-toggle-btn--visible");
        }

        if (isExpanded) {
            grid.classList.add("products-grid--expanded");
        } else {
            grid.classList.remove("products-grid--expanded");
            resetCarousel();
        }

        grid.innerHTML = filtered.map(item => {
            const message = `Hola MagosysTech, quiero consultar precio y disponibilidad de *${item.titulo}* (Ref:${item.id})\n\n`;
            const encodedMessage = encodeURIComponent(message);
            const whatsappUrl = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodedMessage}`;
            const imageSrc = getImageSrc(item);
            const precioTexto = formatearPrecio(item.precio || item.precio_referencia || "");
            const tienePrecio = precioTexto && precioTexto !== "Consultar precio";
            const ctaText = tienePrecio ? "Consultar / Comprar" : "Consultar Precio";
            const ofertaHtml = item.oferta ? `<span class="product-card__oferta">${escapeHtml(item.oferta)}</span>` : "";

            return `
                <article class="product-card" data-id="${escapeHtml(item.id)}">
                    <div class="product-card__media">
                        <img class="product-card__image" src="${escapeHtml(imageSrc)}" alt="${escapeHtml(item.titulo)}" width="400" height="400" loading="lazy" decoding="async" onerror="this.src='../assets/icons/hero.webp'; this.classList.add('product-card__image--error');">
                        <span class="product-card__badge">${escapeHtml(item.categoria)}</span>
                    </div>
                    <div class="product-card__content">
                        <span class="product-card__ref">Ref: #${escapeHtml(item.id)}</span>
                        <h3 class="product-card__title">${escapeHtml(item.titulo)}</h3>
                        ${precioTexto ? `<span class="product-card__price">${escapeHtml(precioTexto)}</span>` : ""}
                        ${ofertaHtml}
                        <div class="product-card__actions">
                            <button type="button" class="product-card__btn-detail" data-action="quickview" data-id="${escapeHtml(item.id)}">Ver detalles</button>
                            <a class="product-card__cta" href="${whatsappUrl}" target="_blank" rel="noopener noreferrer">
                                <i class="fab fa-whatsapp" aria-hidden="true"></i> ${ctaText}
                            </a>
                        </div>
                    </div>
                </article>
            `;
        }).join("");

        grid.addEventListener("click", (e) => {
            const btn = e.target.closest("button[data-action='quickview']");
            if (!btn) return;
            const id = btn.dataset.id;
            const item = allProducts.find(p => p.id === id);
            if (item) openModal(item);
        }, { once: false });

        grid.addEventListener("click", (e) => {
            const card = e.target.closest(".product-card");
            if (!card) return;
            const media = card.querySelector(".product-card__image");
            if (e.target === media || media.contains(e.target)) {
                const id = card.dataset.id;
                const item = allProducts.find(p => p.id === id);
                if (item) openModal(item);
            }
        }, { once: false });

        updateCarouselButtonsVisibility();
        grid.querySelectorAll("img.product-card__image").forEach(img => {
            img.addEventListener("load", updateCarouselButtonsVisibility, { once: true });
        });
    }

    /* ---------- Carrusel ---------- */
    function updateCarouselButtonsVisibility() {
        if (!gridWrap || !prevBtn || !nextBtn) return;
        const canScroll = gridWrap.scrollWidth > gridWrap.clientWidth + 2;
        if (!canScroll) {
            prevBtn.style.display = "none";
            nextBtn.style.display = "none";
            return;
        }
        prevBtn.style.display = "flex";
        nextBtn.style.display = "flex";
        if (gridWrap.scrollLeft <= 2) {
            prevBtn.disabled = true;
            prevBtn.setAttribute("aria-disabled", "true");
        } else {
            prevBtn.disabled = false;
            prevBtn.removeAttribute("aria-disabled");
        }
        if (gridWrap.scrollLeft + gridWrap.clientWidth >= gridWrap.scrollWidth - 2) {
            nextBtn.disabled = true;
            nextBtn.setAttribute("aria-disabled", "true");
        } else {
            nextBtn.disabled = false;
            nextBtn.removeAttribute("aria-disabled");
        }
    }

    function scrollCarousel(direction) {
        if (!gridWrap) return;
        const firstCard = gridWrap.querySelector(".product-card");
        const gap = 16;
        const step = firstCard ? firstCard.offsetWidth + gap : 320;
        gridWrap.scrollBy({ left: direction * step, behavior: "smooth" });
    }

    if (prevBtn) {
        prevBtn.addEventListener("click", () => scrollCarousel(-1));
    }
    if (nextBtn) {
        nextBtn.addEventListener("click", () => scrollCarousel(1));
    }

    if (gridWrap) {
        gridWrap.addEventListener("scroll", updateCarouselButtonsVisibility);
        window.addEventListener("resize", updateCarouselButtonsVisibility);
    }

    /* ---------- Toggle carrusel <-> grilla ---------- */
    toggleBtn.addEventListener("click", () => {
        isExpanded = !isExpanded;
        toggleBtn.setAttribute("aria-expanded", String(isExpanded));
        renderProducts();
    });

    /* ---------- Carga ---------- */
    async function loadProducts() {
        try {
            const response = await fetch(`${API_URL}?action=catalogo&soloActivos=true`);
            if (!response.ok) throw new Error(`Error API catálogo (HTTP ${response.status})`);
            const data = await response.json();
            allProducts = Array.isArray(data) ? data : (data.productos || []);
            renderProducts();
            return;
        } catch (error) {
            console.warn("No se pudo cargar desde Apps Script, usando JSON local:", error);
        }
        try {
            const response = await fetch("./data/productos.json");
            if (!response.ok) throw new Error(`Error al cargar el catálogo (HTTP ${response.status})`);
            allProducts = await response.json();
            renderProducts();
        } catch (error) {
            console.error("No se pudo cargar el catálogo de productos:", error);
            grid.innerHTML = `
                <div class="products-empty" style="grid-column: 1 / -1;">
                    <i class="fas fa-triangle-exclamation" aria-hidden="true" style="color: var(--warning);"></i>
                    <h3>No se pudo cargar el catálogo</h3>
                    <p>Verificá tu conexión o intentá nuevamente en unos momentos.</p>
                </div>
            `;
        }
    }

    /* ---------- Listeners ---------- */
    if (searchInput) {
        searchInput.addEventListener("input", (e) => {
            currentQuery = e.target.value.trim();
            resetCarousel();
            renderProducts();
        });
    }

    filterPills.forEach(pill => {
        pill.addEventListener("click", () => {
            filterPills.forEach(p => {
                p.classList.remove("active");
                p.setAttribute("aria-selected", "false");
            });
            pill.classList.add("active");
            pill.setAttribute("aria-selected", "true");
            currentCategory = pill.getAttribute("data-filter");
            resetCarousel();
            renderProducts();
        });
    });

    loadProducts();
})();
