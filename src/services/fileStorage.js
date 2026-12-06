
import { Directory, File, Paths } from 'expo-file-system';

// Folder khusus penyimpanan dokumen medis
const DOCUMENT_DIRECTORY = new Directory(
  Paths.document,
  'medical-documents'
);

// Membuat folder jika belum tersedia
function ensureDirectory() {
  if (!DOCUMENT_DIRECTORY.exists) {
    DOCUMENT_DIRECTORY.create({
      idempotent: true,
      intermediates: true,
    });
  }
}

// Mengambil ekstensi file
function getFileExtension(fileName) {
  if (typeof fileName !== 'string') return '.jpg';

  const cleanName = fileName.split('?')[0];
  const extension = cleanName.match(/\.[a-zA-Z0-9]+$/);

  return extension ? extension[0].toLowerCase() : '.jpg';
}

// Menyimpan dokumen atau foto
export async function saveDocument(
  sourceUri,
  originalName = 'document.jpg'
) {
  try {
    if (!sourceUri || typeof sourceUri !== 'string') {
      throw new Error('Lokasi file sumber tidak valid.');
    }

    ensureDirectory();

    const extension = getFileExtension(originalName);
    const fileName = `medical_${Date.now()}${extension}`;

    const sourceFile = new File(sourceUri);
    const destinationFile = new File(
      DOCUMENT_DIRECTORY,
      fileName
    );

    if (!sourceFile.exists) {
      throw new Error('File sumber tidak ditemukan.');
    }

    await sourceFile.copy(destinationFile);

    return {
      name: destinationFile.name,
      uri: destinationFile.uri,
      size: destinationFile.size,
    };
  } catch (error) {
    throw new Error(
      `Gagal menyimpan dokumen: ${error.message}`
    );
  }
}

// Mengambil semua dokumen
export async function getDocuments() {
  try {
    ensureDirectory();

    const files = DOCUMENT_DIRECTORY.list();

    return files
      .filter((item) => item instanceof File)
      .map((file) => ({
        name: file.name,
        uri: file.uri,
        size: file.size,
      }));
  } catch (error) {
    throw new Error(
      `Gagal membaca dokumen: ${error.message}`
    );
  }
}

// Menghapus dokumen
export async function deleteDocument(uri) {
  try {
    if (!uri || typeof uri !== 'string') {
      throw new Error('URI dokumen tidak valid.');
    }

    // Pastikan hanya file di folder medis yang bisa dihapus
    const normalizedDirectoryUri =
      DOCUMENT_DIRECTORY.uri.endsWith('/')
        ? DOCUMENT_DIRECTORY.uri
        : `${DOCUMENT_DIRECTORY.uri}/`;

    if (!uri.startsWith(normalizedDirectoryUri)) {
      throw new Error('Lokasi dokumen tidak diizinkan.');
    }

    const file = new File(uri);

    if (file.exists) {
      file.delete();
    }

    return true;
  } catch (error) {
    throw new Error(
      `Gagal menghapus dokumen: ${error.message}`
    );
  }
}

// Mengambil lokasi folder dokumen
export function getDocumentDirectory() {
  ensureDirectory();
  return DOCUMENT_DIRECTORY.uri;
}
