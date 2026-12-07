require('dotenv').config();
const express = require('express');
const multer = require('multer');
const os = require('os');
const { simpan, daftar, ambil, BUCKET } = require('./lib/s3');

const app = express();
require('./lib/auth')(app, { brand: 'Kantor Desa Bontomarannu', warna: '#7a4b12', slogan: 'Surat masuk dan keluar dicatat dalam buku agenda digital.', loginBg: '', aksi: {'/unggah':'Mengunggah berkas'} });
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });
app.use(express.urlencoded({ extended: true }));
app.use(express.static(__dirname + '/public'));
const PORT = process.env.DESA_PORT || 8083;
const HOST = process.env.DESA_HOST || '0.0.0.0';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const tgl = d => new Date(d).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
const SIDE = `<div class="bx"><h3>Sekretaris Desa</h3><div class="in">Pelayanan 08.00&ndash;14.00</div></div>`;

function halaman(isi) {
  return `<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Kantor Desa Bontomarannu</title><link rel="stylesheet" href="/style.css"></head><body>
  <header><b>Kantor Desa Bontomarannu<small>Arsip Surat Masuk &amp; Keluar</small></b><div class="m">Server ${esc(os.hostname())}<br>Bucket ${esc(BUCKET)}</div></header><section class="hero"><div class="hin"><div><h2>Administrasi Desa Tanpa Kertas</h2><p>Surat masuk dan keluar dicatat dalam buku agenda digital.</p><div class="chips"><span>Kab. Gowa</span><span>Pelayanan 08.00&ndash;14.00</span><span>Arsip tersimpan aman</span></div></div><svg viewBox="0 0 150 150"><rect x="15" y="35" width="120" height="85" rx="6"/><path d="M15 40l60 45 60-45" fill="none" stroke="rgba(0,0,0,.25)" stroke-width="7"/></svg></div></section>
  <div class="grid"><main>${isi}</main><aside>${SIDE}</aside></div></body></html>`;
}

app.get('/', async (req, res) => {
  let baris = '', info = req.query.ok ? '<div class="note">Berkas berhasil disimpan.</div>' : '';
  try {
    const objek = await daftar('surat/');
    baris = objek.map(o => {
      const [, kode, f] = o.Key.split('/');
      const [jenis, nama] = f.split('~');
      return `<tr><td class="k">${esc(kode)}</td><td>${esc(nama.replace(/_/g, ' '))}</td><td><span class="tag">${esc(jenis)}</span></td>
        <td>${tgl(o.LastModified)}</td><td>${(o.Size / 1024).toFixed(1)} KB</td><td><a href="/unduh?key=${encodeURIComponent(o.Key)}">Unduh</a></td></tr>`;
    }).join('') || '<tr><td colspan="6" style="color:#777">Belum ada berkas.</td></tr>';
  } catch (e) {
    info = `<div class="note err"><b>Penyimpanan tidak dapat dihubungi.</b><br>${esc(e.name || '')}: ${esc(e.message)}</div>`;
  }
  let stat = '';
  try { const o = await daftar('surat/'); const kb = o.reduce((a, x) => a + x.Size, 0) / 1024;
    stat = `<div class="stats"><div><b>${o.length}</b><span>Total berkas</span></div><div><b>${new Set(o.map(x => x.Key.split('/')[1])).size}</b><span>No. Agenda berbeda</span></div><div><b>${kb.toFixed(1)} KB</b><span>Ruang terpakai</span></div></div>`; } catch (e) {}
  res.send(halaman(`<h1>Buku Agenda Surat</h1><p class="sub">Catat dan arsipkan setiap surat yang masuk atau keluar.</p>${stat}${info}
    <form method="post" action="/unggah" enctype="multipart/form-data"><fieldset><legend>Agenda Baru</legend><div class="row">
      <div><label>No. Agenda</label><input name="kode" placeholder="140/12/XII/2026" required></div>
      <div><label>Perihal</label><input name="nama" required></div>
      <div><label>Jenis</label><select name="jenis"><option>Surat Masuk</option><option>Surat Keluar</option><option>Undangan</option><option>SK Kepala Desa</option></select></div>
      <div><label>Berkas (PDF/gambar, maks 10 MB)</label><input type="file" name="berkas" accept=".pdf,image/*" required></div>
    </div><button>Simpan</button></fieldset></form>
    <table><tr><th>No. Agenda</th><th>Perihal</th><th>Jenis</th><th>Diunggah</th><th>Ukuran</th><th></th></tr>${baris}</table>`));
});

app.post('/unggah', upload.single('berkas'), async (req, res) => {
  try {
    const kode = (req.body.kode || 'X').replace(/[^A-Za-z0-9-]/g, '');
    const nama = (req.body.nama || '-').replace(/[^A-Za-z0-9 ]/g, '').replace(/ /g, '_');
    const asli = req.file.originalname.replace(/[^A-Za-z0-9._]/g, '_');
    await simpan(`surat/${kode}/${req.body.jenis}~${nama}~${Date.now()}_${asli}`, req.file.buffer, req.file.mimetype);
    res.redirect('/?ok=1');
  } catch (e) {
    res.status(500).send(halaman(`<h1>Gagal menyimpan</h1><div class="note err">${esc(e.name || '')}: ${esc(e.message)}</div><a href="/">&larr; Kembali</a>`));
  }
});

app.get('/unduh', async (req, res) => {
  try {
    const o = await ambil(req.query.key);
    res.setHeader('Content-Type', o.ContentType || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${req.query.key.split('_').pop()}"`);
    o.Body.pipe(res);
  } catch (e) { res.status(404).send('Berkas tidak ditemukan'); }
});

app.get('/health', (req, res) => res.json({ status: 'ok', host: os.hostname() }));
app.listen(PORT, HOST, () => console.log(`Kantor Desa Bontomarannu berjalan di http://${HOST}:${PORT}`));
