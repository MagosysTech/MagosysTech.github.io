(() => {
    const core = window.CatalogoCore;
    if (!core) {
        console.error("CatalogoCore no está disponible. Asegurate de cargar js/catalogo-core.js antes de admin-productos.js");
        return;
    }

    const API_URL = core.API_URL;
    const STORAGE_KEY = core.STORAGE_KEY;
    let catalog = [];
    let imagenBase64 = null;
    let imagenMimeType = null;

    const catalogRows = document.getElementById("catalogRows");
    const catalogCounter = document.getElementById("catalogCounter");
    const adminStatus = document.getElementById("adminStatus");
    const productDialog = document.getElementById("productDialog");
    const productForm = document.getElementById("productForm");

    const newProductBtn = document.getElementById("newProductBtn");
    const closeDialogBtn = document.getElementById("closeDialogBtn");
    const cancelDialogBtn = document.getElementById("cancelDialogBtn");
    const exportJsonBtn = document.getElementById("exportJsonBtn");
    const resetDefaultBtn = document.getElementById("resetDefaultBtn");
    const regenerateIdBtn = document.getElementById("regenerateIdBtn");

    const dialogTitle = document.getElementById("dialogTitle");
    const editOriginalId = document.getElementById("editOriginalId");
    const productIdInput = document.getElementById("productId");
    const productTitleInput = document.getElementById("productTitle");
    const productCategoryInput = document.getElementById("productCategory");
    const productModeloInput = document.getElementById("productModelo");
    const productCantidadInput = document.getElementById("productCantidad");
    const productEstadoInput = document.getElementById("productEstado");
    const productMonedaInput = document.getElementById("productMoneda");
    const productPrecioUsdInput = document.getElementById("productPrecioUsd");
    const productDescInput = document.getElementById("productDesc");
    const productSpecsInput = document.getElementById("productSpecs");
    const productImageInput = document.getElementById("productImage");
    const imagePreview = document.getElementById("imagePreview");
    const productActiveInput = document.getElementById("productActive");
    const productPriceInput = document.getElementById("productPrice");
    const productStageInput = document.getElementById("productStage");
    const productImageFileInput = document.getElementById("productImageFile");

    function setStatus(message, state) {
        adminStatus.textContent = message;
        adminStatus.dataset.state = state;
        setTimeout(() => {
            if (adminStatus.textContent === message) {
                adminStatus.textContent = "";
                delete adminStatus.dataset.state;
            }
        }, 5000);
    }

    async function loadCatalog() {
        try {
            const response = await fetch(`${API_URL}?action=catalogo`);
            if (!response.ok) throw new Error(`Error API catálogo (HTTP ${response.status})`);
            const data = await response.json();
            catalog = Array.isArray(data) ? data : (data.productos || []);
            localStorage.setItem(STORAGE_KEY, JSON.stringify(catalog));
            renderCatalog();
            return;
        } catch (error) {
            console.warn("No se pudo cargar desde Apps Script:", error);
        }
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            if (saved) {
                catalog = JSON.parse(saved);
                renderCatalog();
                return;
            }
            const response = await fetch("../data/productos.json");
            if (!response.ok) throw new Error("No se pudo cargar el JSON predeterminado.");
            catalog = await response.json();
            localStorage.setItem(STORAGE_KEY, JSON.stringify(catalog));
            renderCatalog();
        } catch (error) {
            console.error("Error cargando catálogo:", error);
            setStatus("No se pudo cargar el catálogo correctamente.", "error");
            catalog = [];
            renderCatalog();
        }
    }

    async function apiGuardarProducto(item) {
        try {
            const payload = JSON.stringify({ action: "guardar_producto", ...item });
            const response = await fetch(API_URL, {
                method: "POST",
                headers: { "Content-Type": "text/plain;charset=utf-8" },
                body: payload
            });
            if (!response.ok) throw new Error(`Error API guardar (HTTP ${response.status})`);
            const res = await response.json();
            return res;
        } catch (error) {
            console.error("Error guardando en Apps Script:", error);
            setStatus("No se pudo guardar en el servidor.", "error");
            return null;
        }
    }

    async function apiEliminarProducto(id) {
        try {
            const response = await fetch(API_URL, {
                method: "POST",
                headers: { "Content-Type": "text/plain;charset=utf-8" },
                body: JSON.stringify({ action: "eliminar_producto", id })
            });
            if (!response.ok) throw new Error(`Error API eliminar (HTTP ${response.status})`);
            const res = await response.json();
            return res;
        } catch (error) {
            console.error("Error eliminando en Apps Script:", error);
            setStatus("No se pudo eliminar en el servidor.", "error");
            return null;
        }
    }

    function resizeImageToBase64(file, maxWidth = 1000) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.readAsDataURL(file);
            reader.onload = (event) => {
                const img = new Image();
                img.onload = () => {
                    const canvas = document.createElement("canvas");
                    let width = img.width;
                    let height = img.height;
                    if (width > maxWidth) {
                        height = Math.round((height * maxWidth) / width);
                        width = maxWidth;
                    }
                    canvas.width = width;
                    canvas.height = height;
                    const ctx = canvas.getContext("2d");
                    ctx.drawImage(img, 0, 0, width, height);
                    const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
                    const base64 = dataUrl.split(",")[1];
                    resolve({ base64, mimeType: "image/jpeg", dataUrl });
                };
                img.onerror = () => reject(new Error("No se pudo leer la imagen."));
                img.src = event.target.result;
            };
            reader.onerror = () => reject(new Error("No se pudo leer el archivo."));
        });
    }

    function saveCatalog() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(catalog));
            renderCatalog();
            return true;
        } catch (error) {
            console.error("Error guardando en localStorage:", error);
            setStatus("No se pudieron guardar los cambios en el navegador.", "error");
            return false;
        }
    }

    function clearPublicCache() {
        core.clearCache();
        setStatus("Caché del catálogo público limpiada. Los cambios se reflejan al recargar index.html y catalogo.html.", "success");
    }

    function isValidImageUrl(url) {
        if (!url || typeof url !== "string") return false;
        const trimmed = url.trim();
        if (!trimmed) return false;
        return (
            trimmed.startsWith("http://") ||
            trimmed.startsWith("https://") ||
            trimmed.startsWith("data:image/") ||
            trimmed.startsWith("./") ||
            trimmed.startsWith("../")
        );
    }

    function getImageSrc(item) {
        if (isValidImageUrl(item.imagen_url)) {
            return item.imagen_url;
        }
        if (item.imagenBase64) {
            return `data:${item.imagenMimeType || "image/jpeg"};base64,${item.imagenBase64}`;
        }
        return "../assets/icons/hero.webp";
    }

    function formatAdminPrice(item) {
        if (item.moneda === "USD" && item.precio_usd) {
            const num = Number(String(item.precio_usd).replace(/[^0-9]/g, ""));
            return Number.isNaN(num) ? `USD ${String(item.precio_usd)}` : `USD ${num.toLocaleString("es-AR")}`;
        }
        const t = core.formatearPrecio(item.precio || item.precio_referencia || "");
        return t || "Consultar";
    }

    function generateNextId(category) {
        const prefixMap = {
            "Soporte IT": "MST-SRV-",
            "Redes": "MST-NET-",
            "Desarrollo": "MST-DEV-",
            "Hardware": "MST-HRD-"
        };
        const prefix = prefixMap[category] || "MST-GEN-";

        const existingNumbers = catalog
            .map(item => {
                if (item.id && item.id.startsWith(prefix)) {
                    const parts = item.id.split("-");
                    const num = parseInt(parts[parts.length - 1], 10);
                    return Number.isNaN(num) ? 0 : num;
                }
                return 0;
            });

        const maxNum = existingNumbers.length > 0 ? Math.max(...existingNumbers) : 0;
        const nextNum = maxNum + 1;
        return `${prefix}${String(nextNum).padStart(3, "0")}`;
    }

    function buildWhatsAppMessage(item) {
        return `Hola MagosysTech, quiero consultar precio y disponibilidad de *${item.titulo}* (Ref:${item.id})\n\n`;
    }

    function getWhatsAppUrl(item) {
        return `https://wa.me/541158471492?text=${encodeURIComponent(buildWhatsAppMessage(item))}`;
    }

    async function copyMessage(text) {
        try {
            await navigator.clipboard.writeText(text);
            setStatus("Mensaje de WhatsApp copiado al portapapeles.", "success");
            return true;
        } catch (error) {
            console.error("No se pudo copiar al portapapeles:", error);
            setStatus("No se pudo copiar el mensaje.", "error");
            return false;
        }
    }

    function openWhatsApp(item) {
        const url = getWhatsAppUrl(item);
        const win = window.open(url, "_blank");
        if (win) win.opener = null;
    }

    function estadoBadgeHtml(estado) {
        if (!estado) return `<span class="badge-status inactive">-</span>`;
        let klass = "estado-usado";
        if (estado === "Nuevo") klass = "estado-nuevo";
        else if (estado === "Reacondicionado") klass = "estado-reacondicionado";
        return `<span class="badge-status ${klass}">${escapeHtml(estado)}</span>`;
    }

    function renderCatalog() {
        catalogCounter.textContent = `${catalog.length} ${catalog.length === 1 ? "ítem" : "ítems"}`;

        if (!catalog.length) {
            catalogRows.innerHTML = `<tr><td class="empty-state" colspan="10">No hay productos o servicios registrados.</td></tr>`;
            return;
        }

        catalogRows.innerHTML = catalog.map(item => {
            const specsSummary = (item.especificaciones || []).join(" • ");
            const statusClass = item.activo ? "active" : "inactive";
            const statusText = item.activo ? "Activo" : "Pausado";
            const cantidad = Number(item.cantidad || 0);
            const stockText = cantidad === 0 ? "Sin stock" : `Stock: ${cantidad}`;
            const stockClass = cantidad === 0 ? "sin-stock" : "disponible";

            return `
                <tr>
                    <td>
                        <img class="admin-thumb" src="${escapeHtml(getImageSrc(item))}" alt="" loading="lazy">
                    </td>
                    <td>
                        <span class="code-badge">#${escapeHtml(item.id)}</span>
                    </td>
                    <td>
                        <strong>${escapeHtml(item.titulo)}</strong>
                        ${item.modelo ? `<br><small class="specs-summary">Modelo: ${escapeHtml(item.modelo)}</small>` : ""}
                        <small class="specs-summary">${escapeHtml(item.categoria)}</small>
                    </td>
                    <td>
                        <small class="specs-summary">${escapeHtml(item.categoria)}</small>
                    </td>
                    <td>
                        <span class="product-card__stock ${stockClass}">${stockText}</span>
                    </td>
                    <td>
                        ${estadoBadgeHtml(item.estado_producto)}
                    </td>
                    <td>
                        <span class="product-card__price">${escapeHtml(formatAdminPrice(item))}</span>
                    </td>
                    <td>
                        <span class="badge-stage">${escapeHtml(item.etapa || "Prospecto")}</span>
                    </td>
                    <td>
                        <span class="badge-status ${statusClass}">
                            <i class="fas fa-circle circle-dot" aria-hidden="true"></i> ${statusText}
                        </span>
                    </td>
                    <td>
                        <div class="action-buttons">
                            <button class="icon-btn edit-btn" type="button" data-action="edit" data-id="${escapeHtml(item.id)}" title="Editar producto">
                                <i class="fas fa-pen" aria-hidden="true"></i>
                            </button>
                            <button class="icon-btn toggle-btn" type="button" data-action="toggle" data-id="${escapeHtml(item.id)}" title="${item.activo ? 'Pausar producto' : 'Activar producto'}">
                                <i class="fas ${item.activo ? 'fa-eye-slash' : 'fa-eye'}" aria-hidden="true"></i>
                            </button>
                            <button class="icon-btn copy-msg-btn" type="button" data-action="copy" data-id="${escapeHtml(item.id)}" title="Copiar mensaje de WhatsApp">
                                <i class="fas fa-copy" aria-hidden="true"></i>
                            </button>
                            <button class="icon-btn wa-btn" type="button" data-action="whatsapp" data-id="${escapeHtml(item.id)}" title="Abrir preconsulta en WhatsApp">
                                <i class="fab fa-whatsapp" aria-hidden="true"></i>
                            </button>
                            <button class="icon-btn danger delete-btn" type="button" data-action="delete" data-id="${escapeHtml(item.id)}" title="Eliminar producto">
                                <i class="fas fa-trash-can" aria-hidden="true"></i>
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join("");
    }

    function openEditModal(id) {
        const item = catalog.find(p => p.id === id);
        if (!item) return;

        dialogTitle.textContent = `Editar producto: #${item.id}`;
        editOriginalId.value = item.id;
        productIdInput.value = item.id;
        productTitleInput.value = item.titulo;
        productCategoryInput.value = item.categoria;
        productModeloInput.value = item.modelo || "";
        productCantidadInput.value = item.cantidad != null ? item.cantidad : 1;
        productEstadoInput.value = item.estado_producto || "Nuevo";
        productMonedaInput.value = item.moneda || "ARS";
        productPrecioUsdInput.value = item.precio_usd || "";
        productDescInput.value = item.descripcion_corta;
        productSpecsInput.value = (item.especificaciones || []).join("\n");
        productImageInput.value = item.imagen_url;
        if (item.imagenBase64) {
            imagePreview.src = `data:${item.imagenMimeType || "image/jpeg"};base64,${item.imagenBase64}`;
            imagenBase64 = item.imagenBase64;
            imagenMimeType = item.imagenMimeType || "image/jpeg";
        } else if (isValidImageUrl(item.imagen_url)) {
            imagePreview.src = item.imagen_url;
            imagenBase64 = null;
            imagenMimeType = null;
        } else {
            imagePreview.src = "../assets/icons/hero.webp";
            imagenBase64 = null;
            imagenMimeType = null;
        }
        productImageFileInput.value = "";
        imagenBase64 = null;
        imagenMimeType = null;
        productActiveInput.checked = !!item.activo;
        productPriceInput.value = item.precio_referencia || "";
        productStageInput.value = item.etapa || "Prospecto";

        productDialog.showModal();
    }

    function closeModal() {
        productDialog.close();
    }

    function toggleProductStatus(id) {
        const item = catalog.find(p => p.id === id);
        if (!item) return;
        item.activo = !item.activo;
        apiGuardarProducto({ id, activo: item.activo }).then(res => {
            if (res) {
                core.clearCache();
                if (saveCatalog()) {
                    setStatus(`Estado de #${item.id} actualizado con éxito.`, "success");
                }
            }
        });
    }

    function deleteProduct(id) {
        const item = catalog.find(p => p.id === id);
        if (!item) return;
        if (confirm(`¿Estás seguro de eliminar el producto "${item.titulo}" (#${item.id})?`)) {
            apiEliminarProducto(id).then(res => {
                if (res) {
                    core.clearCache();
                    catalog = catalog.filter(p => p.id !== id);
                    if (saveCatalog()) {
                        setStatus(`Producto #${id} eliminado correctamente.`, "success");
                    }
                }
            });
        }
    }

    productCategoryInput.addEventListener("change", () => {
        if (!editOriginalId.value) {
            productIdInput.value = generateNextId(productCategoryInput.value);
        }
    });

    regenerateIdBtn.addEventListener("click", () => {
        productIdInput.value = generateNextId(productCategoryInput.value);
        setStatus("Nuevo código correlativo generado.", "success");
    });

    productImageInput.addEventListener("input", () => {
        const url = productImageInput.value.trim();
        if (!imagenBase64) {
            if (isValidImageUrl(url)) {
                imagePreview.src = url;
            } else if (url) {
                imagePreview.src = "../assets/icons/hero.webp";
            }
        }
    });

    productImageFileInput.addEventListener("change", async (e) => {
        const file = e.target.files[0];
        if (!file) return;
        try {
            setStatus("Procesando imagen...", "success");
            const result = await resizeImageToBase64(file);
            imagenBase64 = result.base64;
            imagenMimeType = result.mimeType;
            imagePreview.src = result.dataUrl;
            productImageInput.value = "";
            setStatus("Foto lista para subir a Google Drive...", "success");
        } catch (error) {
            console.error("Error procesando imagen:", error);
            setStatus("No se pudo procesar la imagen.", "error");
        }
    });

    productForm.addEventListener("submit", async (e) => {
        e.preventDefault();

        const id = productIdInput.value.trim();
        const titulo = productTitleInput.value.trim();
        const categoria = productCategoryInput.value.trim();
        const modelo = productModeloInput.value.trim();
        const cantidad = productCantidadInput.value.trim() !== "" ? Number(productCantidadInput.value) : 0;
        const estado_producto = productEstadoInput.value.trim();
        const moneda = productMonedaInput.value.trim();
        const precio_usd = productPrecioUsdInput.value.trim() !== "" ? productPrecioUsdInput.value.trim() : "";
        const descripcion_corta = productDescInput.value.trim();
        const specsRaw = productSpecsInput.value.trim();
        const especificaciones = specsRaw
            .split(/\r?\n|,/)
            .map(s => s.trim())
            .filter(Boolean);
        const imagen_url = productImageInput.value.trim();
        const activo = productActiveInput.checked;
        const precio_referencia = productPriceInput.value.trim();
        const etapa = productStageInput.value.trim() || "Prospecto";

        const item = {
            id,
            titulo,
            categoria,
            modelo,
            cantidad,
            estado_producto,
            moneda,
            precio_usd,
            descripcion_corta,
            especificaciones,
            imagen_url,
            precio: precio_referencia,
            oferta: "",
            imagenBase64: imagenBase64 || "",
            imagenMimeType: imagenMimeType || "",
            etapa,
            activo
        };

        const originalId = editOriginalId.value;
        const response = await apiGuardarProducto(item);

        if (!response) {
            return;
        }

        if (response.producto && response.producto.imagen_url) {
            productImageInput.value = response.producto.imagen_url;
            item.imagen_url = response.producto.imagen_url;
        }

        if (originalId) {
            const index = catalog.findIndex(p => p.id === originalId);
            if (index !== -1) {
                if (id !== originalId && catalog.some(p => p.id === id)) {
                    setStatus(`El código #${id} ya pertenece a otro producto.`, "error");
                    return;
                }
                catalog[index] = item;
            }
        } else {
            if (catalog.some(p => p.id === id)) {
                setStatus(`El código #${id} ya existe en el catálogo.`, "error");
                return;
            }
            catalog.push(item);
        }

        imagenBase64 = null;
        imagenMimeType = null;
        productImageFileInput.value = "";

        core.clearCache();

        if (saveCatalog()) {
            setStatus(`Producto #${id} guardado correctamente.`, "success");
            closeModal();
        }
    });

    exportJsonBtn.addEventListener("click", () => {
        const missing = catalog.filter(item => !item.id || !item.titulo || !item.categoria);
        if (missing.length) {
            setStatus(`n8n: ${missing.length} ítem(s) sin datos mínimos (id/título/categoría).`, "error");
            return;
        }
        const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(catalog, null, 2));
        const downloadAnchor = document.createElement("a");
        downloadAnchor.setAttribute("href", dataStr);
        downloadAnchor.setAttribute("download", "productos.json");
        document.body.appendChild(downloadAnchor);
        downloadAnchor.click();
        downloadAnchor.remove();
        setStatus(`Archivo productos.json exportado (${catalog.length} ítems, listo para n8n).`, "success");
    });

    resetDefaultBtn.addEventListener("click", async () => {
        if (confirm("¿Restaurar el catálogo a los valores iniciales de demostración? Se perderán los cambios locales no guardados.")) {
            localStorage.removeItem(STORAGE_KEY);
            core.clearCache();
            await loadCatalog();
            setStatus("Catálogo restaurado a los valores iniciales.", "success");
        }
    });

    function openCreateModal() {
        dialogTitle.textContent = "Nuevo producto o servicio";
        editOriginalId.value = "";
        productForm.reset();
        const defaultCat = productCategoryInput.value;
        productIdInput.value = generateNextId(defaultCat);
        productActiveInput.checked = true;
        imagePreview.src = "../assets/icons/hero.webp";
        productImageFileInput.value = "";
        imagenBase64 = null;
        imagenMimeType = null;
        productPriceInput.value = "";
        productStageInput.value = "Prospecto";
        productModeloInput.value = "";
        productCantidadInput.value = 1;
        productEstadoInput.value = "Nuevo";
        productMonedaInput.value = "ARS";
        productPrecioUsdInput.value = "";
        productDialog.showModal();
    }

    newProductBtn.addEventListener("click", openCreateModal);
    closeDialogBtn.addEventListener("click", closeModal);
    cancelDialogBtn.addEventListener("click", closeModal);

    productDialog.addEventListener("click", (e) => {
        const rect = productDialog.getBoundingClientRect();
        if (
            e.clientX < rect.left ||
            e.clientX > rect.right ||
            e.clientY < rect.top ||
            e.clientY > rect.bottom
        ) {
            closeModal();
        }
    });

    catalogRows.addEventListener("click", (e) => {
        const btn = e.target.closest("button[data-action]");
        if (!btn) return;
        const id = btn.dataset.id;
        const action = btn.dataset.action;

        if (action === "edit") {
            openEditModal(id);
        } else if (action === "toggle") {
            toggleProductStatus(id);
        } else if (action === "copy") {
            const item = catalog.find(p => p.id === id);
            if (item) copyMessage(buildWhatsAppMessage(item));
        } else if (action === "whatsapp") {
            const item = catalog.find(p => p.id === id);
            if (item) openWhatsApp(item);
        } else if (action === "delete") {
            deleteProduct(id);
        }
    });

    function escapeHtml(str) {
        return String(str)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    loadCatalog();
})();
