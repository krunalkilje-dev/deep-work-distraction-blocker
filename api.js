const API_BASE = "http://127.0.0.1:8000";


// =====================================================
// DEVICE ID
// =====================================================

async function getDeviceId() {

    const result = await chrome.storage.local.get("deviceId");

    if (result.deviceId) {
        return result.deviceId;
    }

    const deviceId = crypto.randomUUID();

    await chrome.storage.local.set({
        deviceId: deviceId
    });

    return deviceId;
}


// =====================================================
// GENERIC API REQUEST
// =====================================================

async function apiRequest(endpoint, options = {}) {

    try {

        const response = await fetch(
            `${API_BASE}${endpoint}`,
            {
                ...options,

                headers: {
                    "Content-Type": "application/json",
                    ...(options.headers || {})
                }
            }
        );

        if (!response.ok) {

            throw new Error(
                `API error: ${response.status}`
            );
        }

        return await response.json();

    } catch (error) {

        console.error(
            "Deep Work API error:",
            error
        );

        return null;
    }
}


// =====================================================
// HEALTH
// =====================================================

async function backendHealth() {

    return await apiRequest(
        "/api/health"
    );
}


// =====================================================
// WEBSITES
// =====================================================


async function backendGetSites() {
    const deviceId = await getDeviceId();

    const result = await apiRequest(
        `/api/sites?device_id=${encodeURIComponent(deviceId)}`
    );

    if (!result || !Array.isArray(result.sites)) {
        return [];
    }

    return result.sites.map((site) => {
        // Support both the old format (domain strings)
        // and the new format (objects with domain and block_type).
        if (typeof site === "string") {
            return {
                domain: site,
                block_type: "hard"
            };
        }

        return {
            domain: site.domain,
            block_type: site.block_type || "hard"
        };
    });
}




async function backendAddSite(domain, blockType = "hard") {
    const deviceId = await getDeviceId();

    return await apiRequest("/api/sites", {
        method: "POST",
        body: JSON.stringify({
            device_id: deviceId,
            domain: domain,
            block_type: blockType
        })
    });
}



async function backendDeleteSite(domain) {

    const deviceId = await getDeviceId();

    return await apiRequest(
        `/api/sites/${encodeURIComponent(domain)}?device_id=${encodeURIComponent(deviceId)}`,
        {
            method: "DELETE"
        }
    );
}


async function backendClearSites() {

    const deviceId = await getDeviceId();

    return await apiRequest(
        `/api/sites?device_id=${encodeURIComponent(deviceId)}`,
        {
            method: "DELETE"
        }
    );
}


// =====================================================
// SETTINGS
// =====================================================

async function backendGetSettings() {

    const deviceId = await getDeviceId();

    return await apiRequest(
        `/api/settings?device_id=${encodeURIComponent(deviceId)}`
    );
}


async function backendSaveSettings(settings) {

    const deviceId = await getDeviceId();

    return await apiRequest(
        "/api/settings",
        {
            method: "PUT",

            body: JSON.stringify({

                device_id: deviceId,

                focus_minutes:
                    settings.focusMinutes,

                short_break_minutes:
                    settings.shortBreakMinutes,

                long_break_minutes:
                    settings.longBreakMinutes,

                cycles_before_long:
                    settings.cyclesBeforeLong
            })
        }
    );
}


// =====================================================
// FOCUS SESSIONS
// =====================================================

async function backendSaveSession(
    phase,
    durationSeconds,
    completed
) {

    const deviceId = await getDeviceId();

    return await apiRequest(
        "/api/sessions",
        {
            method: "POST",

            body: JSON.stringify({

                device_id: deviceId,

                phase: phase,

                duration_seconds:
                    durationSeconds,

                completed: completed
            })
        }
    );
}


// =====================================================
// BLOCK EVENTS
// =====================================================

async function backendRecordBlock(domain) {

    const deviceId = await getDeviceId();

    return await apiRequest(
        "/api/block-events",
        {
            method: "POST",

            body: JSON.stringify({

                device_id: deviceId,

                domain: domain
            })
        }
    );
}


// =====================================================
// ANALYTICS
// =====================================================

async function backendGetAnalytics() {

    const deviceId = await getDeviceId();

    return await apiRequest(
        `/api/analytics?device_id=${encodeURIComponent(deviceId)}`
    );
}