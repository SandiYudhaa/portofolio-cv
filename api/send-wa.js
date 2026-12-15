module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ ok: false, error: 'Metode tidak diizinkan.' });
  }

  const token = process.env.FONNTE_TOKEN;
  if (!token) {
    return res.status(500).json({
      ok: false,
      error: 'Konfigurasi FONNTE_TOKEN belum ditambahkan di Environment Variables Vercel.'
    });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const nama = String(body.name || '').trim();
    const email = String(body.email || '').trim();
    const subjek = String(body.subject || '').trim();
    const pesan = String(body.message || '').trim();
    let targetWa = String(body.wa_target || '').replace(/\D+/g, '');

    if (targetWa.startsWith('0')) {
      targetWa = '62' + targetWa.slice(1);
    } else if (targetWa.startsWith('8')) {
      targetWa = '62' + targetWa;
    }

    if (!nama || !email || !subjek || !pesan) {
      return res.status(400).json({ ok: false, error: 'Semua kolom wajib diisi.' });
    }
    if (!targetWa || targetWa.length < 10) {
      return res.status(400).json({ ok: false, error: 'Nomor WhatsApp tujuan tidak valid.' });
    }

    const now = new Date();
    const parts = new Intl.DateTimeFormat('id-ID', {
      timeZone: 'Asia/Jakarta',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    }).formatToParts(now);

    const pMap = {};
    for (const part of parts) {
      if (part.type !== 'literal') pMap[part.type] = part.value;
    }
    const waktu = `${pMap.day} ${pMap.month} ${pMap.year}, ${pMap.hour}.${pMap.minute} WIB`;

    const jktDateParts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(now);
    const dMap = {};
    for (const part of jktDateParts) {
      if (part.type !== 'literal') dMap[part.type] = part.value;
    }
    const refId = `SY-${dMap.year}${dMap.month}${dMap.day}-${String(now.getTime()).slice(-4)}`;

    const cleanPesan = pesan.replace(/\r\n/g, '\n').trim().replace(/\n/g, '\n> ');

    const text = [
      `🤖 *SANDI YUDHA — ASSISTANT PORTAL*`,
      `_Notifikasi Pesan Masuk Resmi_`,
      `━━━━━━━━━━━━━━`,
      `• *ID Ref :* ${refId}`,
      `• *Waktu  :* ${waktu}`,
      `• *Pengirim:* ${nama}`,
      `• *Email  :* ${email}`,
      `• *Subjek :* ${subjek}`,
      `━━━━━━━━━━━━━━`,
      `💬 *Pesan:*`,
      `> ${cleanPesan}`,
      `━━━━━━━━━━━━━━`,
      `_Dikirim melalui sistem formulir portofolio resmi Sandi Yudha._`
    ].join('\n');

    const params = new URLSearchParams();
    params.append('target', targetWa);
    params.append('message', text);
    params.append('countryCode', '62');
    params.append('footer', 'false');

    const fonnteRes = await fetch('https://api.fonnte.com/send', {
      method: 'POST',
      headers: {
        Authorization: token
      },
      body: params
    });

    const result = await fonnteRes.json().catch(() => ({}));

    if (!fonnteRes.ok || result.status === false) {
      return res.status(502).json({
        ok: false,
        error: result.reason || result.message || 'Gagal mengirim pesan melalui WhatsApp Gateway.'
      });
    }

    return res.status(200).json({ ok: true, refId });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: err.message || 'Terjadi kesalahan pada server.'
    });
  }
};