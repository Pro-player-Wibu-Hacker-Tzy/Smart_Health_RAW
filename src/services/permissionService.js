
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import { Linking } from 'react-native';

// Meminta izin kamera saat fitur kamera digunakan
export async function requestCameraAccess() {
  try {
    const permission =
      await ImagePicker.requestCameraPermissionsAsync();

    return permission.granted;
  } catch (error) {
    console.error('Camera permission error:', error);
    return false;
  }
}

// Meminta izin galeri saat fitur galeri digunakan
export async function requestGalleryAccess() {
  try {
    const permission =
      await ImagePicker.requestMediaLibraryPermissionsAsync();

    return permission.granted;
  } catch (error) {
    console.error('Gallery permission error:', error);
    return false;
  }
}

// Meminta izin lokasi saat fitur pelacakan digunakan
export async function requestLocationAccess() {
  try {
    const permission =
      await Location.requestForegroundPermissionsAsync();

    return permission.granted;
  } catch (error) {
    console.error('Location permission error:', error);
    return false;
  }
}

// Memeriksa status izin tanpa meminta izin baru
export async function getPermissionStatus() {
  try {
    const [camera, gallery, location] = await Promise.all([
      ImagePicker.getCameraPermissionsAsync(),
      ImagePicker.getMediaLibraryPermissionsAsync(),
      Location.getForegroundPermissionsAsync(),
    ]);

    return {
      camera: camera.status,
      gallery: gallery.status,
      location: location.status,
    };
  } catch (error) {
    console.error('Get permission status error:', error);
    throw error;
  }
}

// Membuka pengaturan aplikasi jika izin ditolak
export async function openPermissionSettings() {
  try {
    await Linking.openSettings();
  } catch (error) {
    console.error('Open settings error:', error);
    throw error;
  }
}

// Membuka kamera untuk mengambil foto medis
export async function captureMedicalPhoto() {
  const granted = await requestCameraAccess();

  if (!granted) {
    throw new Error('Izin kamera belum diberikan.');
  }

  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    quality: 0.8,
  });

  return result.canceled ? null : result.assets[0];
}

// Membuka galeri untuk memilih foto medis
export async function selectMedicalPhoto() {
  const granted = await requestGalleryAccess();

  if (!granted) {
    throw new Error('Izin galeri belum diberikan.');
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing: true,
    quality: 0.8,
  });

  return result.canceled ? null : result.assets[0];
}
