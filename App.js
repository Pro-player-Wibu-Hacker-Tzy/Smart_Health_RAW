import { StatusBar } from 'expo-status-bar';
import { useEffect, useMemo, useRef, useState } from 'react';

import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  KeyboardAvoidingView,
} from 'react-native';

import NetInfo from '@react-native-community/netinfo';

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
import AnimatedPressable from './src/components/AnimatedPressable';
import AlertSkeleton from './src/components/AlertSkeleton';

import {
  getCachedMedicalAlerts,
  fetchMedicalAlerts,
  subscribeToMedicalAlerts,
} from './src/services/medicalAlertService';

// ==========================================
// KONFIGURASI APLIKASI
// ==========================================

const DEFAULT_REGION = {
  latitude: -6.2088,
  longitude: 106.8456,
  latitudeDelta: 0.04,
  longitudeDelta: 0.04,
};

const TABS = [
  { id: 'map', label: 'Peta' },
  { id: 'documents', label: 'Dokumen' },
  { id: 'alerts', label: 'Notifikasi' },
  { id: 'secure', label: 'Secure Storage' },
];

// ==========================================
// KOMPONEN UTAMA
// ==========================================

export default function App() {
  return (
    <SafeAreaProvider>
      <SmartHealthApp />
    </SafeAreaProvider>
  );
}

function SmartHealthApp() {
  const { width, height } = useWindowDimensions();

  const isTablet = Math.min(width, height) >= 768;
  const isLandscape = width > height;
  const isCompact = height < 600;

  const mapRef = useRef(null);
  const hasCenteredOnUserRef = useRef(false);
  const hasCreatedDemoMarkersRef = useRef(false);

  // State navigasi dan peta
  const [activeTab, setActiveTab] = useState('map');
  const [demoMarkers, setDemoMarkers] = useState([]);
  const [mapReady, setMapReady] = useState(false);

  // State notifikasi medis
  const [medicalAlerts, setMedicalAlerts] = useState([]);
  const [isLoadingAlerts, setIsLoadingAlerts] = useState(true);
  const [alertError, setAlertError] = useState(null);

  // State koneksi internet
  const [isOnline, setIsOnline] = useState(null);

  // Hook pelacakan lokasi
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

  // ==========================================
  // LOKASI PENGGUNA
  // ==========================================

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

  // ==========================================
  // OFFLINE FALLBACK + SUPABASE REALTIME
  // ==========================================

  useEffect(() => {
    let isMounted = true;
    let unsubscribeNetwork = null;
    let isSyncing = false;
    let previousOnlineStatus = null;

    // Menggabungkan notifikasi tanpa duplikasi
    const mergeAlerts = (existingAlerts, newAlerts) => {
      const alertMap = new Map();

      [...newAlerts, ...existingAlerts].forEach((alert) => {
        if (alert && alert.id) {
          alertMap.set(alert.id, alert);
        }
      });

      return Array.from(alertMap.values()).sort(
        (a, b) =>
          new Date(b.created_at || 0) -
          new Date(a.created_at || 0)
      );
    };

    // Sinkronisasi notifikasi dari Supabase
    const synchronizeAlerts = async () => {
      if (!isMounted || isSyncing) return;

      isSyncing = true;

      try {
        const latestAlerts = await fetchMedicalAlerts();

        if (!isMounted) return;

        setMedicalAlerts((previousAlerts) =>
          mergeAlerts(previousAlerts, latestAlerts)
        );

        setAlertError(null);
      } catch (syncError) {
        console.error(
          'Gagal sinkronisasi notifikasi:',
          syncError
        );

        if (isMounted) {
          setAlertError(
            'Gagal memperbarui data. Notifikasi tersimpan tetap ditampilkan.'
          );
        }
      } finally {
        isSyncing = false;

        if (isMounted) {
          setIsLoadingAlerts(false);
        }
      }
    };

    // Berlangganan notifikasi realtime Supabase
    const unsubscribeRealtime = subscribeToMedicalAlerts(
      (newAlert) => {
        if (!isMounted || !newAlert) return;

        setMedicalAlerts((previousAlerts) =>
          mergeAlerts(previousAlerts, [newAlert])
        );
      }
    );

    // Inisialisasi cache dan koneksi internet
    const initializeOfflineFallback = async () => {
      try {
        // 1. Ambil notifikasi dari cache lokal
        const cachedAlerts = await getCachedMedicalAlerts();

        if (!isMounted) return;

        const validCachedAlerts = Array.isArray(cachedAlerts)
          ? cachedAlerts
          : [];

        setMedicalAlerts(validCachedAlerts);
        setIsLoadingAlerts(false);

        // 2. Periksa koneksi internet saat aplikasi dibuka
        const networkState = await NetInfo.fetch();

        if (!isMounted) return;

        const online =
          networkState.isConnected === true &&
          networkState.isInternetReachable !== false;

        setIsOnline(online);
        previousOnlineStatus = online;

        // 3. Sinkronisasi apabila tersedia internet
        if (online) {
          await synchronizeAlerts();
        } else {
          setAlertError(null);
        }

        if (!isMounted) return;

        // 4. Pantau perubahan koneksi internet
        unsubscribeNetwork = NetInfo.addEventListener(
          (state) => {
            if (!isMounted) return;

            const currentlyOnline =
              state.isConnected === true &&
              state.isInternetReachable !== false;

            setIsOnline(currentlyOnline);

            // Ketika koneksi terputus
            if (!currentlyOnline) {
              setAlertError(null);
              previousOnlineStatus = false;
              return;
            }

            // Sinkronisasi ketika koneksi kembali
            const connectionRestored =
              previousOnlineStatus !== true;

            previousOnlineStatus = true;

            if (connectionRestored) {
              synchronizeAlerts();
            }
          }
        );
      } catch (cacheError) {
        console.error(
          'Gagal menginisialisasi offline fallback:',
          cacheError
        );

        if (isMounted) {
          setAlertError(
            'Gagal membaca penyimpanan notifikasi lokal.'
          );

          setIsLoadingAlerts(false);
        }
      }
    };

    initializeOfflineFallback();

    // 5. Membersihkan listener ketika komponen dilepas
    return () => {
      isMounted = false;

      if (unsubscribeNetwork) {
        unsubscribeNetwork();
      }

      unsubscribeRealtime();
    };
  }, []);

  // ==========================================
  // STATUS LOKASI
  // ==========================================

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

  // ==========================================
  // NAVIGASI
  // ==========================================

  const handleTabChange = (tabId) => {
    if (tabId === activeTab) return;

    if (tabId === 'map' || activeTab === 'map') {
      setMapReady(false);
    }

    setActiveTab(tabId);
  };

  useEffect(() => {
    hasCenteredOnUserRef.current = false;
  }, [activeTab]);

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
        <AnimatedPressable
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
        </AnimatedPressable>
      ))}
    </View>
  );

  // ==========================================
  // CARD STATUS LOKASI
  // ==========================================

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

      <AnimatedPressable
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
      </AnimatedPressable>
    </View>
  );

  // ==========================================
  // CARD INFORMASI JARAK
  // ==========================================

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

  // ==========================================
  // PETA INTERAKTIF
  // ==========================================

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

  // ==========================================
  // HALAMAN PETA RESPONSIF
  // ==========================================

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

  // ==========================================
  // HALAMAN DOKUMEN MEDIS
  // ==========================================

  const renderDocumentsPage = () => (
    <KeyboardAvoidingView
      style={styles.page}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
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
    </KeyboardAvoidingView>
  );

  // ==========================================
  // HALAMAN NOTIFIKASI MEDIS
  // ==========================================

  const renderAlertsPage = () => (
    <ScrollView
      style={styles.page}
      contentContainerStyle={[
        styles.pageContent,
        isTablet && styles.tabletPageContent,
      ]}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.pageTitle}>
        Notifikasi Medis
      </Text>

      <Text style={styles.pageDescription}>
        Informasi dan peringatan medis secara realtime
        melalui Supabase.
      </Text>

      {/* Indikator koneksi internet */}
      <View
        style={[
          styles.connectionBanner,
          isOnline === false && styles.offlineBanner,
          isOnline === true && styles.onlineBanner,
        ]}
      >
        <View
          style={[
            styles.connectionDot,
            isOnline === false && styles.offlineDot,
            isOnline === true && styles.onlineDot,
          ]}
        />

        <Text style={styles.connectionText}>
          {isOnline === null
            ? 'Memeriksa koneksi...'
            : isOnline
              ? 'Online - Data tersinkronisasi'
              : 'Offline - Menampilkan data tersimpan'}
        </Text>
      </View>

      {/* Peringatan sinkronisasi */}
      {alertError && (
        <View style={styles.alertWarningCard}>
          <Text style={styles.alertWarningText}>
            {alertError}
          </Text>
        </View>
      )}

      {/* Ringkasan notifikasi */}
      <View style={styles.alertSummary}>
        <View>
          <Text style={styles.alertSummaryTitle}>
            Total Notifikasi
          </Text>

          <Text style={styles.alertSummaryCount}>
            {medicalAlerts.length}
          </Text>
        </View>

        <View style={styles.alertSummaryIcon}>
          <Text style={styles.alertSummaryIconText}>
            !
          </Text>
        </View>
      </View>

      {isLoadingAlerts ? (
        <AlertSkeleton />
      ) : medicalAlerts.length === 0 ? (
        <View style={styles.alertEmptyCard}>
          <Text style={styles.alertEmptyTitle}>
            Belum Ada Notifikasi
          </Text>

          <Text style={styles.alertEmptyMessage}>
            Notifikasi medis yang masuk akan ditampilkan di sini.
          </Text>
        </View>
      ) : (
        medicalAlerts.map((alert) => {
          const severity = (
            alert.severity || 'info'
          ).toLowerCase();

          const severityColor =
            severity === 'critical'
              ? '#B42318'
              : severity === 'warning'
                ? '#B54708'
                : '#087E8B';

          const severityBackground =
            severity === 'critical'
              ? '#FEE4E2'
              : severity === 'warning'
                ? '#FEF0C7'
                : '#E0F2F1';

          return (
            <View
              key={alert.id}
              style={[
                styles.alertCard,
                { borderLeftColor: severityColor },
              ]}
            >
              <View style={styles.alertHeader}>
                <Text style={styles.alertTitle}>
                  {alert.title}
                </Text>

                <View
                  style={[
                    styles.alertSeverityBadge,
                    { backgroundColor: severityBackground },
                  ]}
                >
                  <Text
                    style={[
                      styles.alertSeverity,
                      { color: severityColor },
                    ]}
                  >
                    {severity.toUpperCase()}
                  </Text>
                </View>
              </View>

              <Text style={styles.alertMessage}>
                {alert.message}
              </Text>

              <View style={styles.alertDivider} />

              <Text style={styles.alertDate}>
                {alert.created_at
                  ? new Date(alert.created_at).toLocaleString('id-ID')
                  : 'Waktu tidak tersedia'}
              </Text>
            </View>
          );
        })
      )}
    </ScrollView>
  );

  // ==========================================
  // HALAMAN SECURE STORAGE
  // ==========================================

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

  // ==========================================
  // TAMPILAN UTAMA APLIKASI
  // ==========================================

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
          isLandscape && styles.landscapeHeader,
        ]}
      >
        <Text style={styles.appTitle}>
          Smart Health
        </Text>

        <Text
          style={[
            styles.appSubtitle,
            isLandscape && styles.landscapeSubtitle,
          ]}
        >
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

          {activeTab === 'alerts' &&
            renderAlertsPage()}

          {activeTab === 'secure' &&
            renderSecurePage()}
        </View>

        {!isTablet && renderNavigation()}
      </View>
    </SafeAreaView>
  );
}

// ==========================================
// STYLE APLIKASI
// ==========================================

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

  landscapeHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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

  landscapeSubtitle: {
    marginTop: 0,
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

  // Style halaman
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

  // Style indikator koneksi
  connectionBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 10,
    marginBottom: 14,
  },

  onlineBanner: {
    backgroundColor: '#DCFCE7',
  },

  offlineBanner: {
    backgroundColor: '#FEF0C7',
  },

  connectionDot: {
    width: 9,
    height: 9,
    borderRadius: 5,
    marginRight: 9,
    backgroundColor: '#718391',
  },

  onlineDot: {
    backgroundColor: '#16A34A',
  },

  offlineDot: {
    backgroundColor: '#D97706',
  },

  connectionText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#18364A',
    flex: 1,
  },

  alertWarningCard: {
    backgroundColor: '#FEF0C7',
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
  },

  alertWarningText: {
    color: '#92400E',
    fontSize: 12,
    lineHeight: 18,
  },

  // Style ringkasan notifikasi
  alertSummary: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    marginBottom: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    elevation: 2,
  },

  alertSummaryTitle: {
    fontSize: 12,
    color: '#718391',
    fontWeight: '600',
  },

  alertSummaryCount: {
    fontSize: 28,
    color: '#18364A',
    fontWeight: '800',
    marginTop: 4,
  },

  alertSummaryIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#E0F2F1',
    alignItems: 'center',
    justifyContent: 'center',
  },

  alertSummaryIconText: {
    fontSize: 25,
    fontWeight: '800',
    color: '#087E8B',
  },

  // Style kartu notifikasi
  alertCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    borderLeftWidth: 5,
    elevation: 2,
  },

  alertHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },

  alertTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '800',
    color: '#18364A',
  },

  alertSeverityBadge: {
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 6,
  },

  alertSeverity: {
    fontSize: 10,
    fontWeight: '800',
  },

  alertMessage: {
    fontSize: 13,
    color: '#29485A',
    lineHeight: 20,
    marginTop: 10,
  },

  alertDivider: {
    height: 1,
    backgroundColor: '#EDF2F5',
    marginTop: 12,
  },

  alertDate: {
    fontSize: 11,
    color: '#718391',
    marginTop: 10,
  },

  alertEmptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 20,
    alignItems: 'center',
  },

  alertEmptyTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#18364A',
  },

  alertEmptyMessage: {
    fontSize: 12,
    color: '#718391',
    textAlign: 'center',
    lineHeight: 19,
    marginTop: 8,
  },

  alertErrorCard: {
    backgroundColor: '#FEE4E2',
    borderRadius: 12,
    padding: 16,
  },

  alertErrorTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: '#B42318',
  },

  alertErrorMessage: {
    fontSize: 12,
    color: '#912018',
    lineHeight: 19,
    marginTop: 6,
  },

  // Style navigasi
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

  // Tampilan web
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
