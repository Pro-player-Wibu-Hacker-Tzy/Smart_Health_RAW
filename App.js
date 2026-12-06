
import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState } from 'react';

import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
  KeyboardAvoidingView,
} from 'react-native';

import {
  SafeAreaProvider,
  SafeAreaView,
} from 'react-native-safe-area-context';

import MapView, { Marker } from 'react-native-maps';

import { useLocationTracking } from './src/hooks/useLocationTracking';

import {
  calculateHaversineDistance,
  createDemoMedicalMarkers,
  formatDistance,
} from './src/utils/locationUtils';

import MedicalDocuments from './src/components/MedicalDocuments';
import SecureStorageTest from './src/components/SecureStorageTest';

const DEFAULT_REGION = {
  latitude: -6.2088,
  longitude: 106.8456,
  latitudeDelta: 0.04,
  longitudeDelta: 0.04,
};

const TABS = [
  { id: 'map', label: 'Peta' },
  { id: 'documents', label: 'Dokumen' },
  { id: 'secure', label: 'Secure Storage' },
];

export default function App() {
  return (
    <SafeAreaProvider>
      <SmartHealthApp />
    </SafeAreaProvider>
  );
}

function SmartHealthApp() {
  const { width, height } = useWindowDimensions();

  const isTablet = width >= 768;
  const isLandscape = width > height;
  const isCompact = height < 600;

  const mapRef = useRef(null);
  const hasCenteredOnUserRef = useRef(false);
  const hasCreatedDemoMarkersRef = useRef(false);

  const [activeTab, setActiveTab] = useState('map');
  const [demoMarkers, setDemoMarkers] = useState([]);
  const [mapReady, setMapReady] = useState(false);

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

  const currentCoordinate = useMemo(() => {
    if (!location) return null;

    return {
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
    };
  }, [location]);

  // Memusatkan peta setelah MapView siap
  useEffect(() => {
    if (
      activeTab !== 'map' ||
      !mapReady ||
      !currentCoordinate ||
      !mapRef.current ||
      hasCenteredOnUserRef.current
    ) {
      return;
    }

    hasCenteredOnUserRef.current = true;

    mapRef.current.animateToRegion(
      {
        ...currentCoordinate,
        latitudeDelta: 0.012,
        longitudeDelta: 0.012,
      },
      500,
    );
  }, [currentCoordinate, activeTab, mapReady]);

  // Membuat marker medis simulasi
  useEffect(() => {
    if (
      !currentCoordinate ||
      hasCreatedDemoMarkersRef.current
    ) {
      return;
    }

    hasCreatedDemoMarkersRef.current = true;

    setDemoMarkers(
      createDemoMedicalMarkers(currentCoordinate),
    );
  }, [currentCoordinate]);

  // Menghitung jarak Haversine
  const markerDistances = useMemo(() => {
    if (!currentCoordinate) return [];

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
    } else {
      startTracking();
    }
  };

  const handleTabChange = (tabId) => {
    if (tabId === activeTab) return;

    if (tabId === 'map' || activeTab === 'map') {
      setMapReady(false);
      hasCenteredOnUserRef.current = false;
    }

    setActiveTab(tabId);
  };

  // Navigasi responsif
  const renderNavigation = () => (
    <View
      style={[
        styles.navigation,
        isTablet
          ? styles.sidebarNavigation
          : styles.bottomNavigation,
      ]}
    >
      {TABS.map((tab) => (
        <TouchableOpacity
          key={tab.id}
          accessibilityRole="tab"
          accessibilityState={{
            selected: activeTab === tab.id,
          }}
          onPress={() => handleTabChange(tab.id)}
          activeOpacity={0.7}
          style={[
            styles.tabButton,
            isTablet
              ? styles.sidebarTab
              : styles.bottomTab,
            activeTab === tab.id &&
              styles.activeTabButton,
          ]}
        >
          <Text
            style={[
              styles.tabText,
              isTablet && styles.sidebarTabText,
              activeTab === tab.id &&
                styles.activeTabText,
            ]}
          >
            {tab.label}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );

  // Card status lokasi
  const renderStatusCard = () => (
    <View style={styles.statusCard}>
      <View style={styles.statusHeader}>
        <View
          style={[
            styles.statusDot,
            isTracking && styles.statusDotActive,
          ]}
        />

        <Text style={styles.statusText}>
          {locationStatus}
        </Text>
      </View>

      <Text style={styles.intervalText}>
        Interval adaptif: {distanceInterval} m
      </Text>

      {error && (
        <Text style={styles.errorText}>
          {error}
        </Text>
      )}

      <TouchableOpacity
        accessibilityRole="button"
        disabled={isLocating}
        onPress={handleTrackingPress}
        style={[
          styles.trackingButton,
          isTracking && styles.trackingButtonActive,
          isLocating && styles.disabledButton,
        ]}
      >
        <Text
          style={[
            styles.trackingButtonText,
            isTracking &&
              styles.trackingButtonTextActive,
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
  );

  // Card informasi jarak
  const renderDistanceCard = () => (
    <View style={styles.bottomCard}>
      <Text style={styles.cardTitle}>
        Titik medis contoh
      </Text>

      <Text style={styles.cardSubtitle}>
        Marker simulasi, bukan fasilitas kesehatan nyata.
      </Text>

      <ScrollView
        style={[
          styles.distanceList,
          { maxHeight: isCompact ? 90 : 130 },
        ]}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
      >
        {markerDistances.length > 0 ? (
          markerDistances.map((marker) => (
            <View
              key={marker.id}
              style={styles.distanceRow}
            >
              <View style={styles.distanceLabel}>
                <View style={styles.distanceMarkerDot} />

                <Text style={styles.markerTitle}>
                  {marker.title}
                </Text>
              </View>

              <Text style={styles.distanceText}>
                {formatDistance(marker.distance)}
              </Text>
            </View>
          ))
        ) : (
          <Text style={styles.emptyText}>
            Aktifkan lokasi untuk melihat jarak ke marker demo.
          </Text>
        )}
      </ScrollView>

      <Text style={styles.distanceNote}>
        Jarak garis lurus dihitung menggunakan rumus Haversine.
      </Text>
    </View>
  );

  // MapView tidak diletakkan di dalam ScrollView
  const renderMap = () => (
    <View style={styles.mapContainer}>
      {Platform.OS === 'web' ? (
        <View style={styles.webFallback}>
          <Text style={styles.webTitle}>
            Peta tersedia di aplikasi mobile
          </Text>

          <Text style={styles.webDescription}>
            Buka aplikasi menggunakan Android atau iOS.
          </Text>
        </View>
      ) : (
        <MapView
          ref={mapRef}
          style={styles.map}
          initialRegion={
            currentCoordinate
              ? {
                  ...currentCoordinate,
                  latitudeDelta: 0.012,
                  longitudeDelta: 0.012,
                }
              : DEFAULT_REGION
          }
          onMapReady={() => setMapReady(true)}
          showsCompass
          showsScale
          showsUserLocation={false}
          toolbarEnabled={false}
          zoomEnabled
          scrollEnabled
          rotateEnabled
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
              description="Fasilitas medis simulasi"
            >
              <View style={styles.demoMarker}>
                <Text style={styles.demoMarkerNumber}>
                  {index + 1}
                </Text>
              </View>
            </Marker>
          ))}
        </MapView>
      )}
    </View>
  );

  // Halaman peta responsif
  const renderMapPage = () => (
    <View
      style={[
        styles.mapPage,
        isTablet && styles.tabletMapPage,
        isCompact && styles.compactMapPage,
      ]}
    >
      {isCompact && isLandscape ? (
        <View style={styles.landscapeLayout}>
          <ScrollView
            style={styles.landscapePanel}
            contentContainerStyle={styles.landscapePanelContent}
            showsVerticalScrollIndicator={false}
          >
            {renderStatusCard()}
            {renderDistanceCard()}
          </ScrollView>

          {renderMap()}
        </View>
      ) : (
        <>
          {renderStatusCard()}
          {renderMap()}
          {renderDistanceCard()}
        </>
      )}
    </View>
  );

  // Halaman dokumen
  const renderDocumentsPage = () => (
    <ScrollView
      style={styles.page}
      contentContainerStyle={[
        styles.pageContent,
        isTablet && styles.tabletPageContent,
      ]}
      nestedScrollEnabled
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.pageTitle}>
        Dokumen Medis
      </Text>

      <Text style={styles.pageDescription}>
        Penyimpanan dokumen dan foto secara lokal
        menggunakan Expo FileSystem.
      </Text>

      <MedicalDocuments />
    </ScrollView>
  );

  // Halaman Secure Storage
  const renderSecurePage = () => (
    <KeyboardAvoidingView
      style={styles.page}
      behavior={
        Platform.OS === 'ios' ? 'padding' : undefined
      }
    >
      <ScrollView
        style={styles.page}
        contentContainerStyle={[
          styles.pageContent,
          isTablet && styles.tabletPageContent,
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.pageTitle}>
          Penyimpanan Aman
        </Text>

        <Text style={styles.pageDescription}>
          Pengujian penyimpanan data sensitif menggunakan
          Expo SecureStore. Gunakan data dummy saja.
        </Text>

        <SecureStorageTest />
      </ScrollView>
    </KeyboardAvoidingView>
  );

  return (
    <SafeAreaView
      style={styles.container}
      edges={['top', 'bottom', 'left', 'right']}
    >
      <StatusBar style="dark" />

      {/* Header */}
      <View
        style={[
          styles.header,
          isLandscape && styles.compactHeader,
        ]}
      >
        <Text style={styles.appTitle}>
          Smart Health
        </Text>

        <Text style={styles.appSubtitle}>
          Emergency Response System
        </Text>
      </View>

      {/* Layout utama */}
      <View
        style={[
          styles.mainLayout,
          isTablet && styles.tabletLayout,
        ]}
      >
        {isTablet && renderNavigation()}

        <View style={styles.content}>
          {activeTab === 'map' && renderMapPage()}

          {activeTab === 'documents' &&
            renderDocumentsPage()}

          {activeTab === 'secure' &&
            renderSecurePage()}
        </View>

        {!isTablet && renderNavigation()}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F3F6F8',
  },

  header: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E3E9ED',
  },

  compactHeader: {
    paddingVertical: 6,
  },

  appTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#087E8B',
  },

  appSubtitle: {
    fontSize: 12,
    color: '#718391',
    marginTop: 3,
  },

  mainLayout: {
    flex: 1,
    flexDirection: 'column',
  },

  tabletLayout: {
    flexDirection: 'row',
  },

  content: {
    flex: 1,
    minWidth: 0,
    minHeight: 0,
  },

  page: {
    flex: 1,
  },

  mapPage: {
    flex: 1,
    padding: 12,
    gap: 10,
  },

  tabletMapPage: {
    padding: 20,
    gap: 14,
  },

  compactMapPage: {
    padding: 8,
    gap: 8,
  },

  landscapeLayout: {
    flex: 1,
    flexDirection: 'row',
    gap: 10,
  },

  landscapePanel: {
    flex: 1,
    maxWidth: 300,
  },

  landscapePanelContent: {
    gap: 10,
    paddingBottom: 4,
  },

  mapContainer: {
    flex: 1,
    minHeight: 0,
    minWidth: 0,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#E8F0F5',
  },

  map: {
    flex: 1,
    width: '100%',
    height: '100%',
  },

  statusCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    elevation: 3,
  },

  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  statusDot: {
    backgroundColor: '#F0A333',
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 9,
  },

  statusDotActive: {
    backgroundColor: '#18A874',
  },

  statusText: {
    flex: 1,
    color: '#18364A',
    fontSize: 14,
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
    backgroundColor: '#087E8B',
    borderRadius: 10,
    padding: 10,
    marginTop: 10,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },

  trackingButtonActive: {
    backgroundColor: '#EAF2F6',
  },

  disabledButton: {
    opacity: 0.6,
  },

  trackingButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },

  trackingButtonTextActive: {
    color: '#18364A',
  },

  bottomCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    elevation: 3,
  },

  cardTitle: {
    color: '#18364A',
    fontSize: 16,
    fontWeight: '800',
  },

  cardSubtitle: {
    color: '#718391',
    fontSize: 11,
    marginTop: 4,
    marginBottom: 6,
  },

  distanceList: {
    flexGrow: 0,
  },

  distanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#EDF2F5',
  },

  distanceLabel: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },

  distanceMarkerDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#087E8B',
    marginRight: 9,
  },

  markerTitle: {
    flex: 1,
    color: '#29485A',
    fontSize: 13,
    fontWeight: '600',
  },

  distanceText: {
    color: '#087E8B',
    fontSize: 13,
    fontWeight: '800',
    marginLeft: 8,
  },

  emptyText: {
    color: '#718391',
    fontSize: 12,
    lineHeight: 18,
    paddingVertical: 4,
  },

  distanceNote: {
    color: '#718391',
    fontSize: 10,
    marginTop: 6,
  },

  currentMarker: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 3,
    borderColor: '#087E8B',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },

  currentMarkerDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: '#087E8B',
  },

  demoMarker: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#087E8B',
    borderWidth: 2,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 4,
  },

  demoMarkerNumber: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },

  pageContent: {
    padding: 16,
    paddingBottom: 24,
  },

  tabletPageContent: {
    width: '100%',
    maxWidth: 800,
    alignSelf: 'center',
    padding: 24,
  },

  pageTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#18364A',
  },

  pageDescription: {
    fontSize: 13,
    color: '#718391',
    lineHeight: 20,
    marginTop: 6,
    marginBottom: 16,
  },

  navigation: {
    backgroundColor: '#FFFFFF',
    flexShrink: 0,
    gap: 6,
  },

  bottomNavigation: {
    flexDirection: 'row',
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#E3E9ED',
  },

  sidebarNavigation: {
    width: 180,
    flexDirection: 'column',
    padding: 12,
    borderRightWidth: 1,
    borderRightColor: '#E3E9ED',
  },

  tabButton: {
    justifyContent: 'center',
    borderRadius: 10,
    minHeight: 48,
    paddingVertical: 10,
    paddingHorizontal: 8,
  },

  bottomTab: {
    flex: 1,
    alignItems: 'center',
  },

  sidebarTab: {
    alignItems: 'flex-start',
    paddingHorizontal: 16,
  },

  activeTabButton: {
    backgroundColor: '#E0F2F1',
  },

  tabText: {
    color: '#718391',
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },

  sidebarTabText: {
    fontSize: 14,
    textAlign: 'left',
  },

  activeTabText: {
    color: '#087E8B',
    fontWeight: '800',
  },

  webFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },

  webTitle: {
    color: '#18364A',
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },

  webDescription: {
    color: '#718391',
    fontSize: 13,
    marginTop: 8,
    textAlign: 'center',
  },
});
