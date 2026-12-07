import { supabase } from './supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = '@smart_health_medical_alerts';

// Mengambil notifikasi yang tersimpan di perangkat
export const getCachedMedicalAlerts = async () => {
  try {
    const storedAlerts = await AsyncStorage.getItem(STORAGE_KEY);

    return storedAlerts ? JSON.parse(storedAlerts) : [];
  } catch (error) {
    console.error('Gagal membaca cache notifikasi:', error);
    return [];
  }
};

// Menyimpan notifikasi ke penyimpanan lokal
export const saveMedicalAlertsToCache = async (alerts) => {
  try {
    await AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(alerts)
    );
  } catch (error) {
    console.error('Gagal menyimpan cache notifikasi:', error);
  }
};

// Mengambil notifikasi terbaru dari Supabase
export const fetchMedicalAlerts = async () => {
  const { data, error } = await supabase
    .from('medical_alerts')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    throw error;
  }

  const alerts = data || [];

  await saveMedicalAlertsToCache(alerts);

  return alerts;
};

// Menggabungkan notifikasi baru agar tidak duplikat
const addAlertToCache = async (newAlert) => {
  const cachedAlerts = await getCachedMedicalAlerts();

  const alreadyExists = cachedAlerts.some(
    (alert) => alert.id === newAlert.id
  );

  if (alreadyExists) {
    return;
  }

  const updatedAlerts = [newAlert, ...cachedAlerts];

  await saveMedicalAlertsToCache(updatedAlerts);
};

// Berlangganan notifikasi realtime Supabase
export const subscribeToMedicalAlerts = (onNewAlert) => {
  const channel = supabase
    .channel('medical-alerts-channel')
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'medical_alerts',
      },
      async (payload) => {
        const newAlert = payload.new;

        await addAlertToCache(newAlert);

        onNewAlert(newAlert);
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
};
