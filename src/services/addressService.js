const BAN_API_URL = 'https://api-adresse.data.gouv.fr/search/';

/**
 * Recherche officielle d'adresses, villes et villages via la Base Adresse Nationale (État français).
 */
export async function searchFrenchAddresses(query, limit = 4) {
  const q = String(query || '').trim();
  if (q.length < 3) return [];

  try {
    const url = `${BAN_API_URL}?q=${encodeURIComponent(q)}&limit=${limit}`;
    const response = await fetch(url);
    if (!response.ok) return [];
    const json = await response.json();
    if (!Array.isArray(json?.features)) return [];

    return json.features
      .map((f) => ({
        id: f.properties?.id || String(Math.random()),
        label: f.properties?.label || q,
        city: f.properties?.city || '',
        postcode: f.properties?.postcode || '',
        latitude: f.geometry?.coordinates?.[1],
        longitude: f.geometry?.coordinates?.[0],
      }))
      .filter((item) => typeof item.latitude === 'number' && typeof item.longitude === 'number');
  } catch (_err) {
    return [];
  }
}
