import { calculateHaversineDistance } from './trackingFilters';

export function buildRouteBetweenStations(
  stations = [],
  fromStation,
  toStation,
  trackSegments = []
) {
  if (!fromStation || !toStation) {
    return { orderedStations: [], pathCoords: [], distanceKm: 0 };
  }
  if (Array.isArray(trackSegments) && trackSegments.length > 0) {
    const graphResult = solveWithTrackSegments(stations, fromStation, toStation, trackSegments);
    if (graphResult) return graphResult;
  }
  return solveWithOrderedStations(stations, fromStation, toStation);
}

/**
 * Projette les gares intermédiaires sur un tracé ferroviaire continu (ex: BRouter Rail)
 * et échantillonne proprement la géométrie GPS.
 */
export function projectStationsOnRailTrack(
  rawRailCoords = [],
  trackLengthMeters = 0,
  stations = [],
  fromStation,
  toStation
) {
  if (!fromStation || !toStation || !Array.isArray(rawRailCoords) || rawRailCoords.length < 2) {
    return buildRouteBetweenStations(stations, fromStation, toStation);
  }

  const matched = [];
  for (const st of stations) {
    let bestIdx = -1;
    let bestD = 380;
    for (let i = 0; i < rawRailCoords.length; i += 1) {
      const d = calculateHaversineDistance(st, rawRailCoords[i]);
      if (d < bestD) { bestD = d; bestIdx = i; }
    }
    if (bestIdx !== -1) matched.push({ st, bestIdx });
  }
  matched.sort((a, b) => a.bestIdx - b.bestIdx);

  const orderedStations = [fromStation];
  for (const m of matched) {
    if (!orderedStations.some((x) => x.name.toLowerCase() === m.st.name.toLowerCase())) {
      orderedStations.push(m.st);
    }
  }
  if (!orderedStations.some((x) => x.name.toLowerCase() === toStation.name.toLowerCase())) {
    orderedStations.push(toStation);
  }

  let totalM = trackLengthMeters;
  if (!totalM || totalM <= 0) {
    totalM = 0;
    for (let i = 1; i < rawRailCoords.length; i += 1) {
      totalM += calculateHaversineDistance(rawRailCoords[i - 1], rawRailCoords[i]);
    }
  }

  const minStepMeters = Math.max(90, Math.min(1800, Math.floor(totalM / 90)));
  const pathCoords = [];
  for (let i = 0; i < rawRailCoords.length; i += 1) {
    const pt = rawRailCoords[i];
    const isEnd = i === 0 || i === rawRailCoords.length - 1;
    if (isEnd || calculateHaversineDistance(pathCoords[pathCoords.length - 1], pt) >= minStepMeters) {
      let nearSt = toStation.name;
      let minD = Infinity;
      for (const st of orderedStations) {
        const d = calculateHaversineDistance(pt, st);
        if (d < minD) { minD = d; nearSt = st.name; }
      }
      pathCoords.push({
        latitude: Number(pt.latitude.toFixed(6)),
        longitude: Number(pt.longitude.toFixed(6)),
        stationName: nearSt,
      });
    }
  }

  return {
    orderedStations,
    pathCoords,
    distanceKm: Number((totalM / 1000).toFixed(2)),
  };
}

function solveWithTrackSegments(stations, fromStation, toStation, trackSegments) {
  const nodes = [];
  const getOrAddNode = (pt) => {
    for (let i = 0; i < nodes.length; i += 1) {
      if (calculateHaversineDistance(nodes[i], pt) < 65) return i;
    }
    nodes.push({ latitude: pt.latitude, longitude: pt.longitude, adj: [] });
    return nodes.length - 1;
  };

  for (const seg of trackSegments) {
    if (!Array.isArray(seg) || seg.length < 2) continue;
    const u = getOrAddNode(seg[0]);
    const v = getOrAddNode(seg[seg.length - 1]);
    let len = 0;
    for (let i = 1; i < seg.length; i += 1) len += calculateHaversineDistance(seg[i - 1], seg[i]);
    nodes[u].adj.push({ to: v, weight: len, coords: seg });
    nodes[v].adj.push({ to: u, weight: len, coords: [...seg].reverse() });
  }
  if (nodes.length < 2) return null;

  const nearestNode = (st) => {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < nodes.length; i += 1) {
      const d = calculateHaversineDistance(st, nodes[i]);
      if (d < bestD) { bestD = d; best = i; }
    }
    return best;
  };

  const startNode = nearestNode(fromStation);
  const endNode = nearestNode(toStation);
  const dArr = new Array(nodes.length).fill(Infinity);
  const prev = new Array(nodes.length).fill(null);
  const visited = new Array(nodes.length).fill(false);
  dArr[startNode] = 0;

  for (let step = 0; step < nodes.length; step += 1) {
    let u = -1;
    for (let i = 0; i < nodes.length; i += 1) {
      if (!visited[i] && (u === -1 || dArr[i] < dArr[u])) u = i;
    }
    if (u === -1 || dArr[u] === Infinity || u === endNode) break;
    visited[u] = true;
    for (const edge of nodes[u].adj) {
      if (dArr[u] + edge.weight < dArr[edge.to]) {
        dArr[edge.to] = dArr[u] + edge.weight;
        prev[edge.to] = { from: u, coords: edge.coords };
      }
    }
  }
  if (dArr[endNode] === Infinity) return null;

  const edges = [];
  let cur = endNode;
  while (cur !== null && prev[cur]) {
    edges.push(prev[cur]);
    cur = prev[cur].from;
  }
  edges.reverse();
  const rawCoords = [];
  for (const e of edges) rawCoords.push(...e.coords);

  return projectStationsOnRailTrack(rawCoords, dArr[endNode], stations, fromStation, toStation);
}

function solveWithOrderedStations(stations, fromStation, toStation) {
  const idxA = stations.findIndex((s) => s.id === fromStation.id || s.name === fromStation.name);
  const idxB = stations.findIndex((s) => s.id === toStation.id || s.name === toStation.name);
  let orderedStations = [fromStation, toStation];
  if (idxA !== -1 && idxB !== -1 && idxA !== idxB) {
    orderedStations = idxA < idxB ? stations.slice(idxA, idxB + 1) : stations.slice(idxB, idxA + 1).reverse();
  }

  const pathCoords = [];
  let totalMeters = 0;
  for (let i = 0; i < orderedStations.length; i += 1) {
    const curr = orderedStations[i];
    if (i > 0) {
      const prev = orderedStations[i - 1];
      const segDist = calculateHaversineDistance(prev, curr);
      totalMeters += segDist;
      const steps = Math.min(8, Math.max(2, Math.floor(segDist / 180)));
      for (let s = 1; s < steps; s += 1) {
        const r = s / steps;
        pathCoords.push({
          latitude: Number((prev.latitude + (curr.latitude - prev.latitude) * r).toFixed(6)),
          longitude: Number((prev.longitude + (curr.longitude - prev.longitude) * r).toFixed(6)),
          stationName: curr.name,
        });
      }
    }
    pathCoords.push({
      latitude: Number(curr.latitude.toFixed(6)),
      longitude: Number(curr.longitude.toFixed(6)),
      stationName: curr.name, isStation: true,
    });
  }
  return { orderedStations, pathCoords, distanceKm: Number((totalMeters / 1000).toFixed(2)) };
}
