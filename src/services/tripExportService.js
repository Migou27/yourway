import { Share } from 'react-native';

function escapeXml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Génère une trace GPX 1.1 standard à partir d'un tableau de points GPS.
 * @param {string} dateLabel
 * @param {Array} points
 * @returns {string}
 */
export function buildGpxDocument(dateLabel, points = []) {
  const safeName = escapeXml(`YourWay - ${dateLabel}`);
  const trkpts = (points || [])
    .filter((pt) => typeof pt?.latitude === 'number' && typeof pt?.longitude === 'number')
    .map((pt) => {
      const timeTag = pt.timestamp ? `<time>${escapeXml(pt.timestamp)}</time>` : '';
      const nameTag = pt.label ? `<name>${escapeXml(pt.label)}</name>` : '';
      return `      <trkpt lat="${pt.latitude.toFixed(6)}" lon="${pt.longitude.toFixed(6)}">${timeTag}${nameTag}</trkpt>`;
    })
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="YourWay iOS" xmlns="http://www.topografix.com/GPX/1/1">',
    `  <metadata><name>${safeName}</name></metadata>`,
    '  <trk>',
    `    <name>${safeName}</name>`,
    '    <trkseg>',
    trkpts,
    '    </trkseg>',
    '  </trk>',
    '</gpx>',
  ].join('\n');
}

/**
 * Exporte un parcours au format GPX (ou JSON) et ouvre la feuille de partage native iOS.
 */
export async function exportAndShareTrip(dateLabel, points = [], format = 'gpx') {
  if (!Array.isArray(points) || points.length === 0) {
    return { shared: false, error: 'Aucun point GPS à exporter sur cette période.' };
  }

  try {
    const cleanDate = String(dateLabel || new Date().toISOString().slice(0, 10)).replace(/[^a-zA-Z0-9_-]/g, '_');
    const content =
      format === 'json'
        ? JSON.stringify({ app: 'YourWay', period: dateLabel, exportedAt: new Date().toISOString(), points }, null, 2)
        : buildGpxDocument(dateLabel, points);

    let fileUri = null;
    try {
      const FileSystem = require('expo-file-system');
      if (FileSystem?.cacheDirectory && typeof FileSystem.writeAsStringAsync === 'function') {
        const ext = format === 'json' ? 'json' : 'gpx';
        fileUri = `${FileSystem.cacheDirectory}yourway_${cleanDate}.${ext}`;
        await FileSystem.writeAsStringAsync(fileUri, content);
      }
    } catch (_fsErr) {
      fileUri = null;
    }

    const sharePayload = fileUri
      ? { title: `Export YourWay (${dateLabel})`, url: fileUri, message: `Parcours YourWay — ${dateLabel} (${points.length} points)` }
      : { title: `Export YourWay (${dateLabel})`, message: content };

    const result = await Share.share(sharePayload);
    return { shared: result?.action !== Share.dismissedAction, fileUri, error: null };
  } catch (err) {
    return { shared: false, error: err?.message || 'Impossible de partager ce parcours.' };
  }
}
