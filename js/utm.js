(function () {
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

    write(SOURCE_KEY, source);
    write(MEDIUM_KEY, medium);
    write(CAMPAIGN_KEY, campaign);

    const storedSource = source || read(SOURCE_KEY);
    const storedMedium = medium || read(MEDIUM_KEY);
    const storedCampaign = campaign || read(CAMPAIGN_KEY);

    function getNote() {
        if (storedSource) return `[Origen: ${storedSource}]`;
        if (storedMedium) return `[Medio: ${storedMedium}]`;
        if (storedCampaign) return `[Campaña: ${storedCampaign}]`;
        return "";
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