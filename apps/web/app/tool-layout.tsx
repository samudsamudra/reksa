"use client";

import { useEffect, useState, type ReactNode } from "react";

type Language = "en" | "id";
type Guide = readonly [purpose: string, steps: string, privacy: string];

const guides = {
  redact: {
    en: ["Cover visible details such as names, faces, or addresses in a PNG.", "Load an image, drag rectangles over sensitive areas or enter coordinates, then review the area list and export a new PNG.", "Processing stays in this browser. Uncovered pixels remain visible and the original file stays unchanged."],
    id: ["Tutupi detail yang terlihat, seperti nama, wajah, atau alamat dalam gambar PNG.", "Pilih gambar, tarik kotak di atas area sensitif atau isi koordinat, lalu tinjau daftar area dan ekspor PNG baru.", "Gambar diproses di browser. Bagian yang tidak ditutup tetap terlihat dan file asli tidak berubah."],
  },
  url: {
    en: ["Remove known tracking parameters from links before you share them.", "Paste up to 100 HTTP or HTTPS URLs, one per line. Review skipped lines, then copy or download the results.", "The browser never visits the links during cleaning. Some tracking can remain, and signed links may stop working."],
    id: ["Hapus parameter pelacakan yang dikenal dari tautan sebelum membagikannya.", "Tempel maksimal 100 URL HTTP atau HTTPS, satu per baris. Tinjau baris yang dilewati, lalu salin atau unduh hasilnya.", "Browser tidak membuka tautan saat membersihkan. Sebagian pelacakan mungkin tersisa dan tautan bertanda tangan bisa berhenti berfungsi."],
  },
  exif: {
    en: ["Identify file signatures, inspect header bytes, and read EXIF where supported.", "Choose any file up to 16 MiB and select Inspect file. Compare the SHA-256 hash or review available EXIF values.", "The file stays in this browser. Signatures can be misleading, and the report can contain private values."],
    id: ["Kenali signature file, periksa byte awal, dan baca EXIF jika formatnya didukung.", "Pilih file maksimal 16 MiB lalu jalankan pemeriksaan. Bandingkan hash SHA-256 atau tinjau nilai EXIF yang tersedia.", "File tetap di browser. Signature bisa keliru dan laporan bisa memuat informasi pribadi."],
  },
  jpeg: {
    en: ["Inspect JPEG metadata such as EXIF and locate possible GPS information before sharing a photo.", "Choose a supported JPEG and inspect it first, or clean it and review the before-and-after counts before downloading.", "The file stays on your device. Only recognized metadata in supported JPEGs is cleaned; identifying pixels remain visible."],
    id: ["Periksa metadata JPEG seperti EXIF dan cari kemungkinan informasi GPS sebelum membagikan foto.", "Pilih JPEG yang didukung untuk diperiksa atau dibersihkan. Bandingkan jumlah metadata sebelum dan sesudah, lalu unduh salinannya.", "File tetap di perangkatmu. Hanya metadata yang dikenali pada JPEG yang didukung yang dibersihkan. Detail yang terlihat di foto tetap ada."],
  },
  encryption: {
    en: ["Protect a file with a passphrase or restore a file encrypted with REKSA.", "Choose Encrypt or Decrypt, select a file, enter the passphrase, and download the result.", "Files and passphrases stay on your device. REKSA cannot recover a forgotten passphrase."],
    id: ["Lindungi file dengan frasa sandi atau pulihkan file yang dienkripsi dengan REKSA.", "Pilih enkripsi atau dekripsi, pilih file, masukkan frasa sandi, lalu unduh hasilnya.", "File dan frasa sandi tetap di perangkatmu. REKSA tidak bisa memulihkan frasa sandi yang lupa."],
  },
  download: {
    en: ["Open a public download link without sending the REKSA page as a referrer.", "Paste a direct HTTPS link, review the host, then download and save the file.", "The download omits cookies and referrer. The host still sees your IP. Opening a separate tab may send cookies."],
    id: ["Buka tautan unduhan tanpa mengirim alamat halaman REKSA sebagai referrer.", "Tempel tautan HTTPS langsung, periksa tujuan, lalu unduh dan simpan file.", "Unduhan tidak mengirim cookie atau referrer. Situs tujuan tetap melihat IP. Membuka tab baru bisa mengirim cookie."],
  },
  checksum: {
    en: ["Calculate a SHA-256 fingerprint and compare it with a value published by a trusted source.", "Choose a file. To verify it, paste the expected 64-character checksum before calculating.", "The file is read locally. A matching checksum is only as trustworthy as the source that provided it."],
    id: ["Hitung sidik jari SHA-256 dan bandingkan dengan nilai dari sumber tepercaya.", "Pilih file. Untuk memverifikasinya, tempel checksum 64 karakter yang diharapkan sebelum menghitung.", "File dibaca secara lokal. Nilai yang cocok hanya bisa diandalkan jika sumber checksum dapat dipercaya."],
  },
  secrets: {
    en: ["Flag likely passwords, keys, or credentials in a UTF-8 text file before sharing it.", "Select a text file and review the reported line numbers and categories in your own editor.", "The file stays local. The report does not display secret values, and some patterns can be missed."],
    id: ["Tandai kemungkinan kata sandi, kunci, atau kredensial di file teks UTF-8 sebelum membagikannya.", "Pilih file teks, lalu tinjau nomor baris dan kategori yang ditandai di editor milikmu.", "File tetap diproses secara lokal. Laporan tidak menampilkan nilai rahasia dan beberapa pola bisa terlewat."],
  },
  share: {
    en: ["Create a temporary link to a file encrypted in your browser. The current preview works only on this device.", "Choose a file, create a link, and keep the sender page open if you want to revoke it later.", "The local server receives ciphertext. Anyone holding the full link may open the file while access remains available."],
    id: ["Buat tautan sementara untuk file yang dienkripsi di browser. Pratinjau saat ini hanya bekerja di perangkat ini.", "Pilih file, buat tautan, dan biarkan halaman pengirim terbuka jika nanti ingin mencabut akses.", "Server lokal menerima data terenkripsi. Siapa pun yang memegang tautan lengkap bisa membuka file selama akses tersedia."],
  },
  recipient: {
    en: ["Open an encrypted file from a local REKSA share link.", "Select Retrieve and decrypt, then save the restored file. Retrieval uses a download attempt.", "Decryption happens in your browser. Keep the full link private because it contains the key."],
    id: ["Buka file terenkripsi dari tautan berbagi REKSA lokal.", "Ambil dan dekripsi file, lalu simpan hasilnya. Pengambilan memakai satu jatah unduhan.", "Dekripsi dilakukan di browser. Jaga tautan lengkap tetap privat karena memuat kunci."],
  },
} satisfies Record<string, Record<Language, Guide>>;

const headings = {
  en: ["Tool guide", "What it does", "How to use it", "Privacy and limits"],
  id: ["Panduan alat", "Kegunaan", "Cara pakai", "Privasi dan batasan"],
} as const;

const preference = "reksa-guide-language";

export default function ToolLayout({ tool, children }: { tool: keyof typeof guides; children: ReactNode }) {
  const [language, setLanguage] = useState<Language>("en");
  useEffect(() => {
    try {
      if (localStorage.getItem(preference) === "id") setLanguage("id");
    } catch {
      return;
    }
  }, []);

  function switchLanguage(value: Language) {
    setLanguage(value);
    try {
      localStorage.setItem(preference, value);
    } catch {
      return;
    }
  }

  const [title, ...sections] = headings[language];
  return (
    <main className="shell tool-layout">
      <div className="tool-workspace">{children}</div>
      <aside className="tool-guide" aria-labelledby="tool-guide-title">
        <div className="guide-switch" role="group" aria-label="Guide language / Bahasa panduan">
          <button type="button" lang="id" aria-pressed={language === "id"} onClick={() => switchLanguage("id")}>Indonesia</button>
          <button type="button" lang="en" aria-pressed={language === "en"} onClick={() => switchLanguage("en")}>English</button>
        </div>
        <div lang={language}>
          <h2 id="tool-guide-title">{title}</h2>
          {guides[tool][language].map((text, index) => (
            <section key={sections[index]}>
              <h3>{sections[index]}</h3>
              <p>{text}</p>
            </section>
          ))}
        </div>
      </aside>
    </main>
  );
}
