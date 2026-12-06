
import * as SecureStore from 'expo-secure-store';

// Key penyimpanan
const TOKEN_KEY = 'user_auth_token';
const NIK_KEY = 'user_nik';
const USER_CREDENTIAL_KEY = 'user_credentials';

// ================================
// TOKEN
// ================================

// Menyimpan token
export async function saveToken(token) {
  if (typeof token !== 'string' || !token.trim()) {
    throw new Error('Token tidak boleh kosong.');
  }

  try {
    await SecureStore.setItemAsync(TOKEN_KEY, token);
    return true;
  } catch (error) {
    throw new Error(`Gagal menyimpan token: ${error.message}`);
  }
}

// Membaca token
export async function getToken() {
  try {
    return await SecureStore.getItemAsync(TOKEN_KEY);
  } catch (error) {
    throw new Error(`Gagal membaca token: ${error.message}`);
  }
}

// Menghapus token
export async function deleteToken() {
  try {
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    return true;
  } catch (error) {
    throw new Error(`Gagal menghapus token: ${error.message}`);
  }
}

// ================================
// NIK
// ================================

// Menyimpan NIK
export async function saveNIK(nik) {
  if (!/^\d{16}$/.test(nik)) {
    throw new Error('NIK harus terdiri dari 16 digit angka.');
  }

  try {
    await SecureStore.setItemAsync(NIK_KEY, nik);
    return true;
  } catch (error) {
    throw new Error(`Gagal menyimpan NIK: ${error.message}`);
  }
}

// Membaca NIK
export async function getNIK() {
  try {
    return await SecureStore.getItemAsync(NIK_KEY);
  } catch (error) {
    throw new Error(`Gagal membaca NIK: ${error.message}`);
  }
}

// Menghapus NIK
export async function deleteNIK() {
  try {
    await SecureStore.deleteItemAsync(NIK_KEY);
    return true;
  } catch (error) {
    throw new Error(`Gagal menghapus NIK: ${error.message}`);
  }
}

// ================================
// USER CREDENTIALS
// ================================

// Menyimpan kredensial pengguna
export async function saveCredentials(credentials) {
  if (
    !credentials ||
    typeof credentials !== 'object' ||
    Array.isArray(credentials)
  ) {
    throw new Error('Data kredensial tidak valid.');
  }

  try {
    await SecureStore.setItemAsync(
      USER_CREDENTIAL_KEY,
      JSON.stringify(credentials)
    );

    return true;
  } catch (error) {
    throw new Error(`Gagal menyimpan kredensial: ${error.message}`);
  }
}

// Membaca kredensial pengguna
export async function getCredentials() {
  try {
    const data = await SecureStore.getItemAsync(USER_CREDENTIAL_KEY);

    return data ? JSON.parse(data) : null;
  } catch (error) {
    throw new Error(`Gagal membaca kredensial: ${error.message}`);
  }
}

// Menghapus kredensial
export async function deleteCredentials() {
  try {
    await SecureStore.deleteItemAsync(USER_CREDENTIAL_KEY);
    return true;
  } catch (error) {
    throw new Error(`Gagal menghapus kredensial: ${error.message}`);
  }
}

// ================================
// MENGHAPUS SEMUA DATA SENSITIF
// ================================

export async function clearSecureData() {
  try {
    await Promise.all([
      deleteToken(),
      deleteNIK(),
      deleteCredentials(),
    ]);

    return true;
  } catch (error) {
    throw new Error(`Gagal menghapus data sensitif: ${error.message}`);
  }
}
