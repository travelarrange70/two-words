import type { GeoCoordinates, GeolocationState } from '../../types/gameEntities';
import { DEFAULT_ORIGIN, haversineMeters } from './spatialIndex';

export type GPSListener = (state: GeolocationState) => void;

const MAX_PLAUSIBLE_SPEED_MPS = 45; // ~162 km/h threshold for GPS drift detection

/**
 * Geolocation controller with drift detection, error handling, and WASD simulation fallback.
 */
export class GPSController {
  private state: GeolocationState;
  private watchId: number | null = null;
  private listeners = new Set<GPSListener>();

  constructor(origin: GeoCoordinates = DEFAULT_ORIGIN) {
    this.state = {
      currentPosition: { ...origin },
      originPosition: { ...origin },
      headingDegrees: 0,
      speedMps: 0,
      trackingStatus: 'initializing',
      errorMessage: null,
      lastFixTimestamp: Date.now()
    };
  }

  getState(): GeolocationState {
    return { ...this.state };
  }

  subscribe(listener: GPSListener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => this.listeners.delete(listener);
  }

  private emit(): void {
    const snapshot = this.getState();
    for (const fn of this.listeners) fn(snapshot);
  }

  start(): void {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      this.state.trackingStatus = 'unavailable';
      this.state.errorMessage = 'Geolocation API unavailable; using simulated origin.';
      this.emit();
      return;
    }

    this.watchId = navigator.geolocation.watchPosition(
      (pos) => this.handlePosition(pos),
      (err) => this.handleError(err),
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 10000 }
    );
  }

  stop(): void {
    if (this.watchId !== null && typeof navigator !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(this.watchId);
      this.watchId = null;
    }
  }

  /**
   * Nudge simulated position in meters (East/North) for desktop testing.
   */
  simulateMoveMeters(eastMeters: number, northMeters: number): void {
    const cur = this.state.currentPosition ?? this.state.originPosition ?? DEFAULT_ORIGIN;
    const cosLat = Math.cos((cur.latitude * Math.PI) / 180);
    const dLat = northMeters / 111320;
    const dLng = eastMeters / (111320 * cosLat);
    this.state.currentPosition = {
      latitude: cur.latitude + dLat,
      longitude: cur.longitude + dLng,
      altitudeMeters: cur.altitudeMeters ?? 0,
      accuracyMeters: 3
    };
    this.state.trackingStatus = 'tracking';
    this.state.errorMessage = null;
    this.state.lastFixTimestamp = Date.now();
    this.emit();
  }

  private handlePosition(pos: GeolocationPosition): void {
    const now = pos.timestamp || Date.now();
    const next: GeoCoordinates = {
      latitude: pos.coords.latitude,
      longitude: pos.coords.longitude,
      altitudeMeters: pos.coords.altitude ?? 0,
      accuracyMeters: pos.coords.accuracy
    };

    if (this.state.currentPosition && this.state.trackingStatus === 'tracking') {
      const dtSec = Math.max(0.2, (now - this.state.lastFixTimestamp) / 1000);
      const dist = haversineMeters(this.state.currentPosition, next);
      if (dist / dtSec > MAX_PLAUSIBLE_SPEED_MPS && pos.coords.accuracy > 50) {
        this.state.trackingStatus = 'drift_detected';
        this.state.errorMessage = `GPS drift detected (${Math.round(dist)}m jump).`;
        this.emit();
        return;
      }
    }

    if (!this.state.originPosition) {
      this.state.originPosition = { ...next };
    }
    this.state.currentPosition = next;
    this.state.headingDegrees = pos.coords.heading ?? this.state.headingDegrees;
    this.state.speedMps = pos.coords.speed ?? 0;
    this.state.trackingStatus = 'tracking';
    this.state.errorMessage = null;
    this.state.lastFixTimestamp = now;
    this.emit();
  }

  private handleError(err: GeolocationPositionError): void {
    this.state.trackingStatus =
      err.code === err.PERMISSION_DENIED ? 'permission_denied' : 'unavailable';
    this.state.errorMessage = err.message || 'Geolocation error';
    this.emit();
  }
}
