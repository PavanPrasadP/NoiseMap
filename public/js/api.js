window.NoiseApi = (() => {
  const apiBaseUrl = (window.NoiseMapConfig?.apiBaseUrl || "").replace(/\/+$/, "");
  const siteBasePath = new URL(document.baseURI).pathname.replace(/\/?$/, "/");

  const apiUrl = (path) => apiBaseUrl
    ? `${apiBaseUrl}${path}`
    : `${siteBasePath}${path.replace(/^\/+/, "")}`;

  const request = async (path, options = {}) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), options.timeout || 20000);

    try {
      const response = await fetch(apiUrl(path), {
        ...options,
        headers: { "Content-Type": "application/json", ...(options.headers || {}) },
        signal: controller.signal
      });
      let payload;
      try {
        payload = await response.json();
      } catch (error) {
        if (!response.ok) {
          throw new Error("The NoiseMap backend is unavailable. Configure NOISEMAP_API_BASE_URL to point to the deployed API.");
        }
        throw error;
      }
      if (!response.ok) {
        throw new Error(payload.error?.message || `Request failed with status ${response.status}`);
      }
      return payload;
    } catch (error) {
      if (error.name === "AbortError") throw new Error("The request timed out.");
      if (error instanceof TypeError) {
        throw new Error(`Unable to connect to the NoiseMap API at ${apiBaseUrl || `${siteBasePath}api`}. Check backend availability and CORS configuration.`);
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  };

  return {
    health: () => request("/api/health"),
    dashboard: () => request("/api/dashboard"),
    stations: () => request("/api/stations"),
    station: (id) => request(`/api/stations/${encodeURIComponent(id)}`),
    history: (id, hours = 24) => request(`/api/stations/${encodeURIComponent(id)}/readings?hours=${hours}`),
    analytics: (hours = 24) => request(`/api/analytics/noise?hours=${hours}`),
    alerts: () => request("/api/alerts"),
    saveThresholds: (thresholds) => request("/api/alerts/thresholds", {
      method: "POST",
      body: JSON.stringify(thresholds)
    })
  };
})();
