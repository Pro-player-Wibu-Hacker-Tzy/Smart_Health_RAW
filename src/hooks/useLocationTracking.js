import { useCallback, useEffect, useRef, useState } from 'react';
import * as Location from 'expo-location';

import { calculateHaversineDistance } from '../utils/locationUtils';

const SLOW_DISTANCE_INTERVAL = 5;
const MODERATE_DISTANCE_INTERVAL = 15;
const FAST_DISTANCE_INTERVAL = 30;

export function getAdaptiveDistanceInterval(speedInMetersPerSecond) {
  if (!Number.isFinite(speedInMetersPerSecond) || speedInMetersPerSecond < 1.5) {
    return SLOW_DISTANCE_INTERVAL;
  }

  if (speedInMetersPerSecond < 8) {
    return MODERATE_DISTANCE_INTERVAL;
  }

  return FAST_DISTANCE_INTERVAL;
}

function getErrorMessage(error) {
  return error instanceof Error
    ? error.message
    : 'Terjadi kesalahan saat mengakses lokasi.';
}

export function useLocationTracking() {
  const [trackingRequested, setTrackingRequested] = useState(false);
  const [permissionRequestVersion, setPermissionRequestVersion] = useState(0);
  const [permissionStatus, setPermissionStatus] = useState('unknown');
  const [location, setLocation] = useState(null);
  const [distanceInterval, setDistanceInterval] = useState(
    SLOW_DISTANCE_INTERVAL,
  );
  const [error, setError] = useState(null);
  const previousLocationRef = useRef(null);

  const startTracking = useCallback(() => {
    setTrackingRequested(true);
    setPermissionRequestVersion((version) => version + 1);
  }, []);

  const stopTracking = useCallback(() => {
    setTrackingRequested(false);
  }, []);

  useEffect(() => {
    if (!trackingRequested) {
      return undefined;
    }

    let active = true;
    setPermissionStatus('unknown');
    setError(null);

    async function requestPermission() {
      try {
        const permission =
          await Location.requestForegroundPermissionsAsync();

        if (!active) {
          return;
        }

        if (permission.status !== 'granted') {
          setPermissionStatus('denied');
          setError('Izin lokasi diperlukan untuk menampilkan posisi Anda.');
          return;
        }

        setPermissionStatus('granted');
      } catch (requestError) {
        if (active) {
          setPermissionStatus('denied');
          setError(getErrorMessage(requestError));
        }
      }
    }

    requestPermission();

    return () => {
      active = false;
    };
  }, [trackingRequested, permissionRequestVersion]);

  useEffect(() => {
    if (!trackingRequested || permissionStatus !== 'granted') {
      return undefined;
    }

    let active = true;
    let subscription;

    async function subscribeToLocation() {
      try {
        const nextSubscription = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.Balanced,
            distanceInterval,
            timeInterval: 1000,
          },
          (nextLocation) => {
            if (!active) {
              return;
            }

            const previousLocation = previousLocationRef.current;
            const elapsedSeconds = previousLocation
              ? (nextLocation.timestamp - previousLocation.timestamp) / 1000
              : 0;
            const estimatedSpeed =
              nextLocation.coords.speed ??
              (previousLocation && elapsedSeconds > 0
                ? calculateHaversineDistance(
                    {
                      latitude: previousLocation.coords.latitude,
                      longitude: previousLocation.coords.longitude,
                    },
                    {
                      latitude: nextLocation.coords.latitude,
                      longitude: nextLocation.coords.longitude,
                    },
                  ) / elapsedSeconds
                : null);

            previousLocationRef.current = nextLocation;
            setLocation(nextLocation);
            setDistanceInterval(
              getAdaptiveDistanceInterval(estimatedSpeed),
            );
            setError(null);
          },
          (reason) => {
            if (active) {
              setError(reason);
            }
          },
        );

        if (active) {
          subscription = nextSubscription;
        } else {
          nextSubscription.remove();
        }
      } catch (subscriptionError) {
        if (active) {
          setError(getErrorMessage(subscriptionError));
        }
      }
    }

    subscribeToLocation();

    return () => {
      active = false;
      subscription?.remove();
    };
  }, [distanceInterval, permissionStatus, trackingRequested]);

  return {
    distanceInterval,
    error,
    isLocating: trackingRequested && permissionStatus === 'unknown',
    isTracking: trackingRequested && permissionStatus === 'granted',
    location,
    permissionStatus,
    startTracking,
    stopTracking,
  };
}
