
import { useState } from 'react';
import {
  Alert,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import {
  saveToken,
  getToken,
  deleteToken,
  saveNIK,
  getNIK,
  deleteNIK,
  saveCredentials,
  getCredentials,
  clearSecureData,
} from '../services/secureStorage';

export default function SecureStorageTest() {
  const [token, setToken] = useState('TOKEN_DUMMY_123');
  const [nik, setNik] = useState('1234567890123456');
  const [username, setUsername] = useState('user_dummy');
  const [password, setPassword] = useState('password_dummy');

  const showResult = (title, message) => {
    Alert.alert(title, message);
  };

  const handleSave = async () => {
    try {
      await saveToken(token);
      await saveNIK(nik);
      await saveCredentials({ username, password });

      showResult('Berhasil', 'Data dummy berhasil disimpan secara aman.');
    } catch (error) {
      showResult('Gagal', error.message);
    }
  };

  const handleRead = async () => {
    try {
      const savedToken = await getToken();
      const savedNIK = await getNIK();
      const savedCredentials = await getCredentials();

      showResult(
        'Data Secure Storage',
        `Token: ${savedToken || 'Kosong'}\n` +
        `NIK: ${savedNIK || 'Kosong'}\n` +
        `Username: ${savedCredentials?.username || 'Kosong'}\n` +
        `Password: ${savedCredentials?.password ? 'Tersimpan' : 'Kosong'}`
      );
    } catch (error) {
      showResult('Gagal membaca', error.message);
    }
  };

  const handleDelete = async () => {
    try {
      await clearSecureData();

      showResult('Berhasil', 'Semua data Secure Storage dihapus.');
    } catch (error) {
      showResult('Gagal menghapus', error.message);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Secure Storage Test</Text>
      <Text style={styles.description}>
        Pengujian penyimpanan data terenkripsi menggunakan Expo SecureStore.
      </Text>

      <TextInput
        style={styles.input}
        value={token}
        onChangeText={setToken}
        placeholder="Token dummy"
        autoCapitalize="none"
      />

      <TextInput
        style={styles.input}
        value={nik}
        onChangeText={setNik}
        placeholder="NIK dummy"
        keyboardType="numeric"
      />

      <TextInput
        style={styles.input}
        value={username}
        onChangeText={setUsername}
        placeholder="Username dummy"
        autoCapitalize="none"
      />

      <TextInput
        style={styles.input}
        value={password}
        onChangeText={setPassword}
        placeholder="Password dummy"
        secureTextEntry
      />

      <TouchableOpacity style={styles.saveButton} onPress={handleSave}>
        <Text style={styles.buttonText}>Simpan Data</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.readButton} onPress={handleRead}>
        <Text style={styles.buttonText}>Baca Data</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.deleteButton} onPress={handleDelete}>
        <Text style={styles.buttonText}>Hapus Data</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginTop: 12,
  },
  title: {
    fontSize: 16,
    fontWeight: '800',
    color: '#18364A',
  },
  description: {
    color: '#718391',
    fontSize: 12,
    marginTop: 5,
    marginBottom: 12,
  },
  input: {
    backgroundColor: '#F3F6F8',
    borderRadius: 9,
    padding: 11,
    marginBottom: 9,
    color: '#18364A',
  },
  saveButton: {
    backgroundColor: '#087E8B',
    padding: 12,
    borderRadius: 9,
    alignItems: 'center',
    marginTop: 4,
  },
  readButton: {
    backgroundColor: '#315B75',
    padding: 12,
    borderRadius: 9,
    alignItems: 'center',
    marginTop: 8,
  },
  deleteButton: {
    backgroundColor: '#B42318',
    padding: 12,
    borderRadius: 9,
    alignItems: 'center',
    marginTop: 8,
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
