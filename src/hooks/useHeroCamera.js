import { useRef, useEffect, useCallback } from 'react';
import { computeTargetAltitude, interpolateCameraFlyIn, stepCameraFollow } from '../utils/mapCameraMath';

const MIN_FRAME_INTERVAL_MS = 14; // Cap fluide 60 fps

function hasCameraMoved(prev, next) {
  if (!prev || !next) return true;
  return Math.abs(next.latitude - prev.latitude) >= 0.000003
    || Math.abs(next.longitude - prev.longitude) >= 0.000003
    || Math.abs(next.altitude - prev.altitude) >= 8;
}

function applyCameraInstant(mapInstance, cam) {
  if (!mapInstance || !cam) return;
  const payload = { center: { latitude: cam.latitude, longitude: cam.longitude }, altitude: cam.altitude, pitch: 0 };
  if (typeof mapInstance.setCamera === 'function') { mapInstance.setCamera(payload); return; }
  if (typeof mapInstance.animateCamera === 'function') mapInstance.animateCamera(payload, { duration: 0 });
}

async function resolveStartCamera(mapInstance, fallbackCam, boundingRegion, targetCam) {
  if (mapInstance && typeof mapInstance.getCamera === 'function') {
    try {
      const live = await mapInstance.getCamera();
      if (live?.center && typeof live.center.latitude === 'number' && typeof live.altitude === 'number' && live.altitude > 50) {
        return { latitude: live.center.latitude, longitude: live.center.longitude, altitude: live.altitude };
      }
    } catch (_err) { /* fallback estimation locale */ }
  }
  if (fallbackCam) return fallbackCam;
  if (boundingRegion) {
    const estAlt = Math.max(1500, Math.min(260000, Math.round((boundingRegion.spanMeters || 2000) * 2.4)));
    return { latitude: boundingRegion.latitude, longitude: boundingRegion.longitude, altitude: estAlt };
  }
  return targetCam;
}

/** Pilote Apple Maps à 60 fps (fly-in initial doux + suivi calme avec laisse souple). */
export function useHeroCamera({
  mapRef, boundingRegion, initialRegion, insets,
  currentPosition, speedKmh, transportMode, targetAltitude,
  isPlaying, cameraMode, fitSignal, flyInRequest, onFlyInComplete,
}) {
  const camStateRef = useRef(null);
  const flyRunIdRef = useRef(0);
  const flyRafRef = useRef(null);
  const isFlyingInRef = useRef(false);
  const lastHandledFlyIdRef = useRef(null);
  const boundingRegionRef = useRef(boundingRegion);
  boundingRegionRef.current = boundingRegion;
  const initialRegionRef = useRef(initialRegion);
  initialRegionRef.current = initialRegion;
  const onFlyInCompleteRef = useRef(onFlyInComplete);
  onFlyInCompleteRef.current = onFlyInComplete;

  const targetRef = useRef({ currentPosition, speedKmh, transportMode, targetAltitude });
  targetRef.current = { currentPosition, speedKmh, transportMode, targetAltitude };

  const cancelFlyIn = useCallback(() => {
    flyRunIdRef.current += 1;
    isFlyingInRef.current = false;
    if (flyRafRef.current !== null) {
      cancelAnimationFrame(flyRafRef.current);
      flyRafRef.current = null;
    }
  }, []);

  const fitOverview = useCallback((animated = true) => {
    cancelFlyIn();
    if (!mapRef.current) return;
    const region = boundingRegionRef.current;
    if (region && region.fitCoordinates.length >= 2 && typeof mapRef.current.fitToCoordinates === 'function') {
      mapRef.current.fitToCoordinates(region.fitCoordinates, {
        edgePadding: { top: insets.top + 112, right: 36, bottom: insets.bottom + 200, left: 36 },
        animated,
      });
      camStateRef.current = null;
      return;
    }
    if (typeof mapRef.current.animateToRegion === 'function') {
      mapRef.current.animateToRegion(initialRegionRef.current, animated ? 340 : 0);
    }
  }, [cancelFlyIn, insets.bottom, insets.top, mapRef]);

  const startFlyIn = useCallback((position, targetAlt, customDurationMs, completeId = null) => {
    if (!position || !mapRef.current) {
      if (completeId !== null) onFlyInCompleteRef.current?.(completeId);
      return;
    }
    cancelFlyIn();
    const runId = flyRunIdRef.current;
    isFlyingInRef.current = true;
    const toCam = { latitude: position.latitude, longitude: position.longitude, altitude: targetAlt || 1150 };

    resolveStartCamera(mapRef.current, camStateRef.current, boundingRegionRef.current, toCam).then((fromCam) => {
      if (runId !== flyRunIdRef.current) return;
      const altRatio = Math.max(fromCam.altitude, toCam.altitude) / Math.max(250, Math.min(fromCam.altitude, toCam.altitude));
      const durationMs = customDurationMs || (altRatio < 1.6 ? 480 : 720);
      let startTs = null;
      let lastApplyTs = 0;

      const step = (nowTs) => {
        if (runId !== flyRunIdRef.current) return;
        if (startTs === null) startTs = nowTs;
        const rawT = Math.min(1, (nowTs - startTs) / durationMs);
        if (rawT >= 1 || nowTs - lastApplyTs >= MIN_FRAME_INTERVAL_MS) {
          lastApplyTs = nowTs;
          const nextCam = rawT >= 1 ? toCam : interpolateCameraFlyIn(fromCam, toCam, rawT);
          camStateRef.current = nextCam;
          applyCameraInstant(mapRef.current, nextCam);
        }
        if (rawT >= 1) {
          flyRafRef.current = null;
          isFlyingInRef.current = false;
          if (completeId !== null) onFlyInCompleteRef.current?.(completeId);
          return;
        }
        flyRafRef.current = requestAnimationFrame(step);
      };
      flyRafRef.current = requestAnimationFrame(step);
    });
  }, [cancelFlyIn, mapRef]);

  useEffect(() => {
    if (cameraMode === 'overview') fitOverview(true);
    else if (cameraMode === 'free') cancelFlyIn();
  }, [cameraMode, fitSignal, fitOverview, cancelFlyIn]);

  useEffect(() => {
    if (!flyInRequest?.id || !flyInRequest.position) return;
    if (flyInRequest.id === lastHandledFlyIdRef.current) return;
    lastHandledFlyIdRef.current = flyInRequest.id;
    const alt = flyInRequest.targetAltitude || computeTargetAltitude(flyInRequest.speedKmh, flyInRequest.transportMode);
    startFlyIn(flyInRequest.position, alt, flyInRequest.durationMs, flyInRequest.id);
  }, [flyInRequest, startFlyIn]);

  useEffect(() => {
    if (cameraMode !== 'follow' || !isPlaying) return undefined;
    let rafId = null;
    let lastTs = null;
    let lastApplyTs = 0;

    const tick = (nowTs) => {
      if (lastTs === null) lastTs = nowTs;
      const dtSec = Math.min(0.08, Math.max(0.004, (nowTs - lastTs) / 1000));
      lastTs = nowTs;

      if (!isFlyingInRef.current && mapRef.current) {
        const { currentPosition: pos, speedKmh: spd, transportMode: mode, targetAltitude: plannedAlt } = targetRef.current;
        if (pos) {
          const alt = plannedAlt || computeTargetAltitude(spd, mode);
          const prevCam = camStateRef.current;
          const nextCam = stepCameraFollow(prevCam, { latitude: pos.latitude, longitude: pos.longitude, altitude: alt }, dtSec, true);
          camStateRef.current = nextCam;
          if (hasCameraMoved(prevCam, nextCam) && nowTs - lastApplyTs >= MIN_FRAME_INTERVAL_MS) {
            lastApplyTs = nowTs;
            applyCameraInstant(mapRef.current, nextCam);
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => { if (rafId !== null) cancelAnimationFrame(rafId); };
  }, [cameraMode, isPlaying, mapRef]);

  useEffect(() => {
    if (cameraMode !== 'follow' || isPlaying || isFlyingInRef.current || !currentPosition || !mapRef.current) return;
    const alt = targetAltitude || computeTargetAltitude(speedKmh, transportMode);
    const prevCam = camStateRef.current;
    const nextCam = stepCameraFollow(prevCam, { latitude: currentPosition.latitude, longitude: currentPosition.longitude, altitude: alt }, 0.1, false);
    camStateRef.current = nextCam;
    if (hasCameraMoved(prevCam, nextCam)) applyCameraInstant(mapRef.current, nextCam);
  }, [cameraMode, isPlaying, currentPosition, speedKmh, transportMode, targetAltitude, mapRef]);

  useEffect(() => cancelFlyIn, [cancelFlyIn]);

  const recenterNow = useCallback(() => {
    if (!currentPosition) return;
    const alt = targetAltitude || computeTargetAltitude(speedKmh, transportMode);
    startFlyIn(currentPosition, alt, 460, null);
  }, [currentPosition, speedKmh, startFlyIn, targetAltitude, transportMode]);

  return { fitOverview, recenterNow, cancelFlyIn };
}
