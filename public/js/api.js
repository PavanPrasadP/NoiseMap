window.NoiseApi = (() => {
  const request = async (path, options = {}) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), options.timeout || 20000);

    try {
      const response = await fetch(path, {
        ...options,
        headers: { "Content-Type": "application/json", ...(options.headers || {}) },
        signal: controller.signal
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error?.message || `Request failed with status ${response.status}`);
      }
      return payload;
    } catch (error) {
      if (error.name === "AbortError") throw new Error("The request timed out.");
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
