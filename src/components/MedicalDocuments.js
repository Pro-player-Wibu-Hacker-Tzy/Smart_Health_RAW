import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import {
  captureMedicalPhoto,
  selectMedicalPhoto,
} from '../services/permissionService';

import {
  saveDocument,
  getDocuments,
  deleteDocument,
} from '../services/fileStorage';

// RxJS
import { Subject, from, of } from 'rxjs';
import {
  debounceTime,
  distinctUntilChanged,
  switchMap,
  map,
  catchError,
} from 'rxjs/operators';

export default function MedicalDocuments() {
  const [documents, setDocuments] = useState([]);
  const [filteredDocuments, setFilteredDocuments] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchText, setSearchText] = useState('');

  // Subject untuk menerima kata kunci pencarian
  const searchSubject = useRef(new Subject());
  const searchQueryRef = useRef('');

  // Memuat daftar dokumen
  const loadDocuments = useCallback(async () => {
    try {
      const result = await getDocuments();

      setDocuments(result);

      // Perbarui hasil pencarian setelah daftar berubah
      searchSubject.current.next(searchQueryRef.current);
    } catch (error) {
      Alert.alert('Error', error.message);
    }
  }, []);

  // RxJS Search Pipeline
  useEffect(() => {
    const subscription = searchSubject.current
      .pipe(
        // Menunggu pengguna berhenti mengetik
        debounceTime(350),

        // Mengabaikan kata kunci yang sama
        distinctUntilChanged(),

        // Mengganti pencarian sebelumnya
        switchMap((query) =>
          from(getDocuments()).pipe(
            map((items) => {
              const keyword = query.trim().toLowerCase();

              if (!keyword) {
                return items;
              }

              return items.filter((document) =>
                document.name.toLowerCase().includes(keyword)
              );
            }),

            // Menangani kegagalan pencarian
            catchError((error) => {
              console.error('Search error:', error);
              return of([]);
            })
          )
        )
      )
      .subscribe((result) => {
        setFilteredDocuments(result);
      });

    // Pencarian awal
    searchSubject.current.next(searchQueryRef.current);

    return () => {
      subscription.unsubscribe();
    };
  }, [documents]);

  useEffect(() => {
    loadDocuments();
  }, [loadDocuments]);

  // Menangani perubahan kata kunci
  const handleSearch = (value) => {
    setSearchText(value);
    searchQueryRef.current = value;
    searchSubject.current.next(value);
  };

  // Menyimpan dokumen ke sandbox aplikasi
  const handleSaveDocument = async (asset) => {
    if (!asset) return;

    try {
      setLoading(true);

      const savedFile = await saveDocument(
        asset.uri,
        asset.fileName || 'medical_photo.jpg'
      );

      await loadDocuments();

      Alert.alert(
        'Berhasil',
        `Dokumen berhasil disimpan: ${savedFile.name}`
      );
    } catch (error) {
      Alert.alert('Gagal menyimpan', error.message);
    } finally {
      setLoading(false);
    }
  };

  // Mengambil foto dari kamera
  const handleCamera = async () => {
    try {
      const asset = await captureMedicalPhoto();
      await handleSaveDocument(asset);
    } catch (error) {
      Alert.alert('Akses kamera', error.message);
    }
  };

  // Mengambil foto dari galeri
  const handleGallery = async () => {
    try {
      const asset = await selectMedicalPhoto();
      await handleSaveDocument(asset);
    } catch (error) {
      Alert.alert('Akses galeri', error.message);
    }
  };

  // Menghapus dokumen
  const handleDelete = (document) => {
    Alert.alert(
      'Hapus dokumen',
      `Hapus ${document.name}?`,
      [
        {
          text: 'Batal',
          style: 'cancel',
        },
        {
          text: 'Hapus',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteDocument(document.uri);
              await loadDocuments();

              Alert.alert('Berhasil', 'Dokumen berhasil dihapus.');
            } catch (error) {
              Alert.alert('Gagal', error.message);
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Dokumen Medis</Text>

      <Text style={styles.subtitle}>
        Simpan foto dokumen medis secara lokal di perangkat.
      </Text>

      <View style={styles.buttonRow}>
        <TouchableOpacity
          style={styles.button}
          onPress={handleCamera}
          disabled={loading}
        >
          <Text style={styles.buttonText}>Ambil Foto</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.galleryButton}
          onPress={handleGallery}
          disabled={loading}
        >
          <Text style={styles.galleryButtonText}>Pilih Galeri</Text>
        </TouchableOpacity>
      </View>

      {loading && (
        <Text style={styles.info}>Menyimpan dokumen...</Text>
      )}

      {/* Pencarian dokumen dengan RxJS */}
      <TextInput
        style={styles.searchInput}
        placeholder="Cari nama dokumen medis..."
        placeholderTextColor="#8A9AA5"
        value={searchText}
        onChangeText={handleSearch}
        autoCapitalize="none"
        clearButtonMode="while-editing"
      />

      <View style={styles.listHeader}>
        <Text style={styles.listTitle}>
          Dokumen Tersimpan ({documents.length})
        </Text>

        <TouchableOpacity onPress={loadDocuments}>
          <Text style={styles.refresh}>Refresh</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.documentList}>
        {filteredDocuments.length === 0 ? (
          <Text style={styles.empty}>
            {searchText.trim()
              ? 'Dokumen yang dicari tidak ditemukan.'
              : 'Belum ada dokumen medis tersimpan.'}
          </Text>
        ) : (
          filteredDocuments.map((document) => (
            <View key={document.uri} style={styles.documentItem}>
              <Image
                source={{ uri: document.uri }}
                style={styles.thumbnail}
              />

              <View style={styles.documentInfo}>
                <Text
                  style={styles.documentName}
                  numberOfLines={1}
                >
                  {document.name}
                </Text>

                <Text style={styles.documentSize}>
                  {document.size
                    ? `${(document.size / 1024).toFixed(1)} KB`
                    : 'Ukuran tidak tersedia'}
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => handleDelete(document)}
                style={styles.deleteButton}
              >
                <Text style={styles.deleteText}>Hapus</Text>
              </TouchableOpacity>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    marginTop: 12,
  },
  title: {
    color: '#18364A',
    fontSize: 17,
    fontWeight: '800',
  },
  subtitle: {
    color: '#718391',
    fontSize: 12,
    marginTop: 5,
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 15,
  },
  button: {
    backgroundColor: '#087E8B',
    borderRadius: 10,
    flex: 1,
    padding: 12,
    alignItems: 'center',
  },
  galleryButton: {
    backgroundColor: '#EAF2F6',
    borderRadius: 10,
    flex: 1,
    padding: 12,
    alignItems: 'center',
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  galleryButtonText: {
    color: '#18364A',
    fontWeight: '700',
  },
  info: {
    color: '#087E8B',
    fontSize: 12,
    marginTop: 10,
  },
  searchInput: {
    backgroundColor: '#F4F7F9',
    borderColor: '#E1E9EE',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginTop: 16,
    color: '#18364A',
    fontSize: 13,
  },
  listHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 20,
    marginBottom: 10,
  },
  listTitle: {
    color: '#18364A',
    fontWeight: '700',
  },
  refresh: {
    color: '#087E8B',
    fontWeight: '700',
  },
  documentList: {
    maxHeight: 200,
  },
  empty: {
    color: '#718391',
    fontSize: 12,
    paddingVertical: 15,
    textAlign: 'center',
  },
  documentItem: {
    alignItems: 'center',
    borderTopColor: '#EDF2F5',
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    paddingVertical: 10,
  },
  thumbnail: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: '#EAF2F6',
  },
  documentInfo: {
    flex: 1,
    marginHorizontal: 10,
  },
  documentName: {
    color: '#29485A',
    fontSize: 12,
    fontWeight: '700',
  },
  documentSize: {
    color: '#718391',
    fontSize: 11,
    marginTop: 4,
  },
  deleteButton: {
    padding: 8,
  },
  deleteText: {
    color: '#D92D20',
    fontSize: 12,
    fontWeight: '700',
  },
});
