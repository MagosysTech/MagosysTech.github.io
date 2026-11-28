/* ============================================================
   catalogo.html — Página dedicada: buscador, filtros y ordenamiento
   Usa CatalogoCore compartido (js/catalogo-core.js).
   ============================================================ */
(() => {
    const core = window.CatalogoCore;
    if (!core) return;

    /* ---------- Elementos ---------- */
    const grid = document.getElementById("catalogGrid");
    const counter = document.getElementById("catalogCounter");
    const emptyState = document.getElementById("catalogEmpty");
    const clearFiltersBtn = document.getElementById("clearFiltersBtn");
    const searchInput = document.getElementById("catalogSearch");
    const filtersContainer = document.getElementById("catalogFilters");
    const sortSelect = document.getElementById("catalogSort");

    if (!grid) return;

    /* ---------- Modal ---------- */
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
    let currentSort = "destacados";

    /* ---------- Filtros dinámicos ---------- */
    function renderFilterPills() {
        if (!filtersContainer) return;
        const categories = core.getCategories(allProducts);
        filtersContainer.innerHTML = categories.map(cat => {
            const isActive = currentCategory === (cat === "Todos" ? "all" : cat);
            return `<button class="filter-pill${isActive ? " active" : ""}" type="button" data-filter="${cat === "Todos" ? "all" : cat}" role="tab" aria-selected="${isActive}">${escape(cat)}</button>`;
        }).join("");

        filtersContainer.querySelectorAll(".filter-pill").forEach(pill => {
            pill.addEventListener("click", () => {
                filtersContainer.querySelectorAll(".filter-pill").forEach(p => {
                    p.classList.remove("active");
                    p.setAttribute("aria-selected", "false");
                });
                pill.classList.add("active");
                pill.setAttribute("aria-selected", "true");
                currentCategory = pill.getAttribute("data-filter");
                render();
            });
        });
    }

    function escape(str) {
        return core.escapeHtml(str);
    }

    /* ---------- Render ---------- */
    function render() {
        const filtered = core.sortProducts(core.filterProducts(allProducts, currentCategory, currentQuery), currentSort);
        const total = allProducts.filter(p => p.activo).length;
        const showing = filtered.length;

        if (counter) counter.textContent = `Mostrando ${showing} de ${total} productos`;

        if (showing === 0) {
            grid.innerHTML = "";
            if (emptyState) emptyState.hidden = false;
            return;
        }

        emptyState.hidden = true;
        grid.innerHTML = filtered.map(item => core.renderCard(item)).join("");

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
        try {
            allProducts = await core.loadProducts();
        } catch (error) {
            console.error("Error cargando productos en catalogo.html:", error);
            allProducts = [];
        }
        renderFilterPills();
        render();
    }

    /* ---------- Listeners ---------- */
    if (searchInput) {
        searchInput.addEventListener("input", (e) => {
            currentQuery = e.target.value.trim();
            render();
        });
    }

    if (sortSelect) {
        sortSelect.addEventListener("change", (e) => {
            currentSort = e.target.value;
            render();
        });
    }

    if (clearFiltersBtn) {
        clearFiltersBtn.addEventListener("click", () => {
            currentQuery = "";
            currentCategory = "all";
            currentSort = "destacados";
            if (searchInput) searchInput.value = "";
            if (sortSelect) sortSelect.value = "destacados";
            renderFilterPills();
            render();
        });
    }

    document.addEventListener("DOMContentLoaded", init);
})();
