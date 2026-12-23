(function () {
    const STORAGE_KEY = "magosys_utm";
    const SOURCE_KEY = "magosys_utm_source";
    const MEDIUM_KEY = "magosys_utm_medium";
    const CAMPAIGN_KEY = "magosys_utm_campaign";

    const params = new URLSearchParams(window.location.search);
    const source = params.get("utm_source") || "";
    const medium = params.get("utm_medium") || "";
    const campaign = params.get("utm_campaign") || "";

    function read(key) {
        try {
            return sessionStorage.getItem(key) || "";
        } catch (error) {
            return "";
        }
    }

    function write(key, value) {
        if (!value) return;
        try {
            sessionStorage.setItem(key, value);
        } catch (error) {
            return;
        }
    }

    function readStored() {
        try {
            const raw = sessionStorage.getItem(STORAGE_KEY);
            if (!raw) return null;
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== "object") return null;
            return {
                source: String(parsed.utm_source ?? parsed.source ?? ""),
                medium: String(parsed.utm_medium ?? parsed.medium ?? ""),
                campaign: String(parsed.utm_campaign ?? parsed.campaign ?? "")
            };
        } catch (error) {
            return null;
        }
    }

    function writeStored(values) {
        try {
            sessionStorage.setItem(STORAGE_KEY, JSON.stringify({
                utm_source: values.source || "",
                utm_medium: values.medium || "",
                utm_campaign: values.campaign || "",
                source: values.source || "",
                medium: values.medium || "",
                campaign: values.campaign || ""
            }));
        } catch (error) {
            return;
        }
    }

    write(SOURCE_KEY, source);
    write(MEDIUM_KEY, medium);
    write(CAMPAIGN_KEY, campaign);

    const stored = readStored() || {};
    const storedSource = source || stored.source || read(SOURCE_KEY);
    const storedMedium = medium || stored.medium || read(MEDIUM_KEY);
    const storedCampaign = campaign || stored.campaign || read(CAMPAIGN_KEY);

    writeStored({ source: storedSource, medium: storedMedium, campaign: storedCampaign });

    function getNote() {
        const parts = [];
        if (storedSource) parts.push(`[Origen: ${storedSource}]`);
        if (storedMedium) parts.push(`[Medio: ${storedMedium}]`);
        if (storedCampaign) parts.push(`[Campaña: ${storedCampaign}]`);
        return parts.join(" ");
    }

    window.MAGOSYS_UTM = {
        source: storedSource,
        medium: storedMedium,
        campaign: storedCampaign,
        getNote,
        getParams() {
            return {
                source: storedSource,
                medium: storedMedium,
                campaign: storedCampaign
            };
        }
    };
})();