/* ============================================================
   index.html — Vitrina de productos (máx. 6) + modal de detalles
   Usa CatalogoCore compartido (js/catalogo-core.js).
   ============================================================ */
(() => {
    const core = window.CatalogoCore;
    if (!core) return;

    const grid = document.getElementById("productsGrid");
    const emptyState = document.getElementById("productsEmpty");
    const countEl = document.getElementById("productsCount");
    const searchInput = document.getElementById("productSearchInput");
    const filterPills = document.querySelectorAll(".filter-pill");

    if (!grid) return;

    const carouselHint = document.getElementById("carouselHint");
    const carouselDots = document.getElementById("carouselDots");
    const carouselDotsInner = document.getElementById("carouselDotsInner");

    /* ---------- Elementos del modal ---------- */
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

    const modalEls = { modal, overlay: modalOverlay, content: modalContent, close: modalClose,
        image: modalImage, badge: modalBadge, title: modalTitle, ref: modalRef,
        desc: modalDesc, specs: modalSpecs, cta: modalCta };
    core.wireModal(modalEls);

    let allProducts = [];
    let currentCategory = "all";
    let currentQuery = "";
    const VITRINA_LIMIT = 6;

    /* ---------- Render ---------- */
    function render() {
        const filtered = core.filterProducts(allProducts, currentCategory, currentQuery);
        const total = filtered.length;
        const show = filtered.slice(0, VITRINA_LIMIT);

        if (countEl) countEl.textContent = String(total);

        if (total === 0) {
            grid.innerHTML = "";
            emptyState.hidden = false;
            if (carouselHint) carouselHint.hidden = true;
            if (carouselDots) carouselDots.hidden = true;
            return;
        }

        emptyState.hidden = true;
        grid.innerHTML = show.map(item => core.renderCard(item)).join("");

        // Hint y dots solo en móvil con más de 1 producto
        const isMobile = window.matchMedia("(max-width: 768px)").matches;
        if (isMobile && show.length > 1) {
            if (carouselHint) carouselHint.hidden = false;
            if (carouselDots) {
                carouselDots.hidden = false;
                buildDots(show.length);
            }
        } else {
            if (carouselHint) carouselHint.hidden = true;
            if (carouselDots) carouselDots.hidden = true;
        }

        grid.addEventListener("click", (e) => {
            const btn = e.target.closest("button[data-action='quickview']");
            if (!btn) return;
            const item = allProducts.find(p => p.id === btn.dataset.id);
            if (item) core.openModal(modalEls, item);
        }, { once: false });

        grid.addEventListener("click", (e) => {
            const card = e.target.closest(".product-card");
            if (!card) return;
            const media = card.querySelector(".product-card__image");
            if (e.target === media || media.contains(e.target)) {
                const item = allProducts.find(p => p.id === card.dataset.id);
                if (item) core.openModal(modalEls, item);
            }
        }, { once: false });

        // Scroll listener para dots activos
        if (carouselDots && !grid.dataset.dotsBound) {
            grid.addEventListener("scroll", updateActiveDot);
            grid.dataset.dotsBound = "1";
        }
    }

    function buildDots(total) {
        if (!carouselDotsInner) return;
        carouselDotsInner.innerHTML = "";
        for (let i = 0; i < total; i++) {
            const dot = document.createElement("button");
            dot.className = "carousel-dot" + (i === 0 ? " active" : "");
            dot.setAttribute("aria-label", `Producto ${i + 1}`);
            dot.setAttribute("data-index", i);
            dot.addEventListener("click", () => {
                const card = grid.querySelector(`.product-card:nth-child(${i + 1})`);
                if (card) {
                    card.scrollIntoView({ behavior: "smooth", inline: "start" });
                }
            });
            carouselDotsInner.appendChild(dot);
        }
    }

    function updateActiveDot() {
        if (!carouselDotsInner || !grid) return;
        const cards = grid.querySelectorAll(".product-card");
        if (!cards.length) return;
        const scrollLeft = grid.scrollLeft;
        const cardWidth = cards[0] ? cards[0].offsetWidth + 14 : 0;
        let activeIndex = 0;
        if (cardWidth > 0) {
            activeIndex = Math.round(scrollLeft / cardWidth);
        }
        const dots = carouselDotsInner.querySelectorAll(".carousel-dot");
        dots.forEach((dot, i) => {
            dot.classList.toggle("active", i === activeIndex);
        });
    }

    /* ---------- Carga ---------- */
    async function init() {
        allProducts = await core.loadProducts();
        render();
    }

    /* ---------- Listeners ---------- */
    if (searchInput) {
        searchInput.addEventListener("input", (e) => {
            currentQuery = e.target.value.trim();
            render();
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
            render();
        });
    });

    init();
})();
