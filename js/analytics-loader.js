(function () {
    const config = window.MAGOSYS_CONFIG || {};
    const gaId = String(config.GA4_MEASUREMENT_ID || "").trim();
    const metaId = String(config.META_PIXEL_ID || "").trim();

    if (!gaId && !metaId) return;

    if (!gaId && !metaId) return;

    function loadScript(src) {
        if (document.querySelector(`script[src="${src}"]`)) return;
        const script = document.createElement("script");
        script.async = true;
        script.src = src;
        document.head.appendChild(script);
    }

    if (gaId) {
        window.dataLayer = window.dataLayer || [];
        window.gtag = window.gtag || function gtag() {
            window.dataLayer.push(arguments);
        };

        loadScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gaId)}`);
        window.gtag("js", new Date());
        window.gtag("config", gaId);
    }

    if (metaId) {
        if (!window.fbq) {
            window.fbq = function fbq() {
                window.fbq.callMethod ? window.fbq.callMethod.apply(window.fbq, arguments) : window.fbq.queue.push(arguments);
            };
            window.fbq.queue = [];
            window.fbq.loaded = true;
            window.fbq.version = "2.0";
            window.fbq.push = window.fbq;
            window._fbq = window.fbq;

            const metaScript = document.createElement("script");
            metaScript.async = true;
            metaScript.src = "https://connect.facebook.net/en_US/fbevents.js";
            document.head.appendChild(metaScript);
        }

        window.fbq("init", metaId);
        window.fbq("track", "PageView");
    }

    const META_EVENTS = {
        add_to_cart: "AddToCart",
        begin_checkout: "InitiateCheckout",
        purchase: "Purchase"
    };

    function toMetaParams(params) {
        const source = params || {};
        const items = Array.isArray(source.items) ? source.items : [];
        const value = typeof source.value === "number"
            ? source.value
            : items.reduce((sum, item) => {
                const price = Number(item.price) || 0;
                const quantity = Number(item.quantity) || Number(item.qty) || 1;
                return sum + price * quantity;
            }, 0);

        const meta = {
            value,
            currency: source.currency || "ARS"
        };

        if (source.transaction_id) meta.order_id = source.transaction_id;

        if (items.length) {
            meta.content_ids = items.map((item) => item.item_id || item.id || "").filter(Boolean);
            meta.content_name = items
                .map((item) => item.item_name || item.title || "")
                .filter(Boolean)
                .join(", ");
            meta.num_items = items.reduce((sum, item) => {
                return sum + (Number(item.quantity) || Number(item.qty) || 0);
            }, 0);
        }

        return meta;
    }

    window.MAGOSYS_ANALYTICS = {
        enabled: Boolean(gaId || metaId),
        track(eventName, params) {
            if (!gaId && !metaId) return;

            try {
                if (gaId && typeof window.gtag === "function") {
                    window.gtag("event", eventName, params || {});
                }
            } catch (error) {
                console.error("No se pudo enviar el evento a GA4.", error);
            }

            try {
                if (metaId && typeof window.fbq === "function" && META_EVENTS[eventName]) {
                    window.fbq("track", META_EVENTS[eventName], toMetaParams(params));
                }
            } catch (error) {
                console.error("No se pudo enviar el evento a Meta Pixel.", error);
            }
        }
    };
})();