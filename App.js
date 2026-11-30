import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Platform,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import { useLocationTracking } from './src/hooks/useLocationTracking';
import {
  calculateHaversineDistance,
  createDemoMedicalMarkers,
  formatDistance,
} from './src/utils/locationUtils';

const DEFAULT_REGION = {
  latitude: -6.2088,
  longitude: 106.8456,
  latitudeDelta: 0.04,
  longitudeDelta: 0.04,
};

export default function App() {
  const mapRef = useRef(null);
  const hasCenteredOnUserRef = useRef(false);
  const hasCreatedDemoMarkersRef = useRef(false);
  const [demoMarkers, setDemoMarkers] = useState([]);
  const {
    distanceInterval,
    error,
    isLocating,
    isTracking,
    location,
    permissionStatus,
    startTracking,
    stopTracking,
  } = useLocationTracking();

  const currentCoordinate = location
    ? {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
      }
    : null;

  useEffect(() => {
    if (!currentCoordinate || hasCenteredOnUserRef.current) {
      return;
    }

    hasCenteredOnUserRef.current = true;
    mapRef.current?.animateToRegion(
      {
        ...currentCoordinate,
        latitudeDelta: 0.012,
        longitudeDelta: 0.012,
      },
      500,
    );
  }, [currentCoordinate]);

  useEffect(() => {
    if (!currentCoordinate || hasCreatedDemoMarkersRef.current) {
      return;
    }

    hasCreatedDemoMarkersRef.current = true;
    setDemoMarkers(createDemoMedicalMarkers(currentCoordinate));
  }, [currentCoordinate]);

  const markerDistances = useMemo(() => {
    if (!currentCoordinate) {
      return [];
    }

    return demoMarkers.map((marker) => ({
      ...marker,
      distance: calculateHaversineDistance(
        currentCoordinate,
        marker.coordinate,
      ),
    }));
  }, [currentCoordinate, demoMarkers]);

  const locationStatus = isLocating
    ? 'Meminta izin lokasi...'
    : isTracking
      ? 'Pelacakan lokasi aktif'
      : permissionStatus === 'denied'
        ? 'Izin lokasi belum diberikan'
        : 'Pelacakan lokasi nonaktif';

  const handleTrackingPress = () => {
    if (isTracking) {
      stopTracking();
      return;
    }

    startTracking();
  };

  return (
    <View style={styles.container}>
      <StatusBar style="dark" />
      {Platform.OS === 'web' ? (
        <View style={styles.webFallback}>
          <Text style={styles.webTitle}>Peta tersedia di aplikasi mobile</Text>
          <Text style={styles.webDescription}>
            Buka aplikasi ini di Android atau iOS untuk menggunakan peta dan
            pelacakan lokasi.
          </Text>
        </View>
      ) : (
        <MapView
          ref={mapRef}
          style={StyleSheet.absoluteFillObject}
          initialRegion={DEFAULT_REGION}
          showsCompass
          showsScale
          showsUserLocation={false}
          toolbarEnabled={false}
        >
          {currentCoordinate && (
            <Marker
              coordinate={currentCoordinate}
              title="Lokasi Anda"
              description="Posisi perangkat saat ini"
            >
              <View style={styles.currentMarker}>
                <View style={styles.currentMarkerDot} />
              </View>
            </Marker>
          )}
          {demoMarkers.map((marker, index) => (
            <Marker
              key={marker.id}
              coordinate={marker.coordinate}
              title={marker.title}
              description="Marker simulasi untuk demonstrasi peta"
            >
              <View style={styles.demoMarker}>
                <Text style={styles.demoMarkerNumber}>{index + 1}</Text>
              </View>
            </Marker>
          ))}
        </MapView>
      )}

      {Platform.OS !== 'web' && (
        <SafeAreaView style={styles.overlay} pointerEvents="box-none">
          <View style={styles.statusCard}>
            <View style={styles.statusHeader}>
              <View
                style={[
                  styles.statusDot,
                  isTracking && styles.statusDotActive,
                ]}
              />
              <Text style={styles.statusText}>{locationStatus}</Text>
            </View>
            <Text style={styles.intervalText}>
              Interval adaptif: {distanceInterval} m
            </Text>
            {error && <Text style={styles.errorText}>{error}</Text>}
            <TouchableOpacity
              accessibilityRole="button"
              disabled={isLocating}
              onPress={handleTrackingPress}
              style={[
                styles.trackingButton,
                isTracking && styles.trackingButtonActive,
                isLocating && styles.trackingButtonDisabled,
              ]}
            >
              <Text
                style={[
                  styles.trackingButtonText,
                  isTracking && styles.trackingButtonTextActive,
                ]}
              >
                {isTracking
                  ? 'Hentikan pelacakan'
                  : permissionStatus === 'denied'
                    ? 'Coba lagi'
                    : 'Aktifkan lokasi'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.bottomCard}>
            <Text style={styles.cardTitle}>Titik medis contoh</Text>
            <Text style={styles.cardSubtitle}>
              Marker simulasi - bukan data fasilitas kesehatan nyata.
            </Text>
            {markerDistances.length > 0 ? (
              markerDistances.map((marker) => (
                <View key={marker.id} style={styles.distanceRow}>
                  <View style={styles.distanceLabel}>
                    <View style={styles.distanceMarkerDot} />
                    <Text style={styles.markerTitle}>{marker.title}</Text>
                  </View>
                  <Text style={styles.distanceText}>
                    {formatDistance(marker.distance)}
                  </Text>
                </View>
              ))
            ) : (
              <Text style={styles.emptyText}>
                Aktifkan lokasi untuk melihat posisi dan jarak ke marker demo.
              </Text>
            )}
            <Text style={styles.distanceNote}>
              Jarak garis lurus dihitung dengan rumus Haversine.
            </Text>
          </View>
        </SafeAreaView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#E8F0F5',
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 12,
  },
  statusCard: {
    alignSelf: 'stretch',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    elevation: 5,
    padding: 16,
    shadowColor: '#123047',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
  },
  statusHeader: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  statusDot: {
    backgroundColor: '#F0A333',
    borderRadius: 5,
    height: 10,
    marginRight: 9,
    width: 10,
  },
  statusDotActive: {
    backgroundColor: '#18A874',
  },
  statusText: {
    color: '#18364A',
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
  },
  intervalText: {
    color: '#718391',
    fontSize: 12,
    marginTop: 6,
  },
  errorText: {
    color: '#B42318',
    fontSize: 12,
    marginTop: 8,
  },
  trackingButton: {
    alignItems: 'center',
    backgroundColor: '#087E8B',
    borderRadius: 12,
    marginTop: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  trackingButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  trackingButtonActive: {
    backgroundColor: '#EAF2F6',
  },
  trackingButtonDisabled: {
    opacity: 0.65,
  },
  trackingButtonTextActive: {
    color: '#18364A',
  },
  bottomCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    elevation: 5,
    padding: 16,
    shadowColor: '#123047',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
  },
  cardTitle: {
    color: '#18364A',
    fontSize: 16,
    fontWeight: '800',
  },
  cardSubtitle: {
    color: '#718391',
    fontSize: 11,
    marginBottom: 8,
    marginTop: 4,
  },
  distanceRow: {
    alignItems: 'center',
    borderTopColor: '#EDF2F5',
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  distanceLabel: {
    alignItems: 'center',
    flexDirection: 'row',
  },
  distanceMarkerDot: {
    backgroundColor: '#087E8B',
    borderRadius: 4,
    height: 8,
    marginRight: 9,
    width: 8,
  },
  markerTitle: {
    color: '#29485A',
    fontSize: 13,
    fontWeight: '600',
  },
  distanceText: {
    color: '#087E8B',
    fontSize: 13,
    fontWeight: '800',
  },
  emptyText: {
    color: '#718391',
    fontSize: 12,
    lineHeight: 18,
    paddingVertical: 8,
  },
  distanceNote: {
    color: '#718391',
    fontSize: 10,
    marginTop: 8,
  },
  currentMarker: {
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderColor: '#087E8B',
    borderRadius: 15,
    borderWidth: 3,
    height: 30,
    justifyContent: 'center',
    width: 30,
  },
  currentMarkerDot: {
    backgroundColor: '#087E8B',
    borderRadius: 7,
    height: 14,
    width: 14,
  },
  demoMarker: {
    alignItems: 'center',
    backgroundColor: '#087E8B',
    borderColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 2,
    elevation: 4,
    height: 32,
    justifyContent: 'center',
    width: 32,
  },
  demoMarkerNumber: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  webFallback: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
    padding: 28,
  },
  webTitle: {
    color: '#18364A',
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
  webDescription: {
    color: '#718391',
    fontSize: 14,
    lineHeight: 21,
    marginTop: 10,
    textAlign: 'center',
  },
});
