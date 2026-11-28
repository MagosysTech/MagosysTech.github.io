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
            return;
        }

        emptyState.hidden = true;
        grid.innerHTML = show.map(item => core.renderCard(item)).join("");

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
