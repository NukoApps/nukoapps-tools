// Reads metadata from JPEG / PNG / WebP bytes and removes it from JPEG without re-encoding.
(function (root) {
  var TAGS = { 0x10E:'画像の説明',0x10F:'メーカー',0x110:'機種',0x112:'向き',0x131:'ソフトウェア',0x132:'更新日時',0x13B:'作者',0x8298:'著作権',
    0x829A:'露出時間',0x829D:'絞り値 (F)',0x8827:'ISO感度',0x9003:'撮影日時',0x9004:'デジタル化日時',0x9010:'時差（更新）',0x9011:'時差（撮影）',0x9209:'フラッシュ',0x920A:'焦点距離 (mm)',0x927C:'メーカー独自データ',
    0x9286:'コメント',0xA002:'記録された幅',0xA003:'記録された高さ',0xA405:'35mm換算焦点距離',0xA420:'画像の固有ID',0xA430:'カメラの所有者名',0xA431:'カメラのシリアル番号',0xA433:'レンズのメーカー',0xA434:'レンズの型番',0xA435:'レンズのシリアル番号' };
  var GPS = { 1:'緯度の南北',2:'緯度',3:'経度の東西',4:'経度',5:'標高の基準',6:'標高 (m)',7:'時刻 (UTC)',12:'速度の単位',13:'速度',16:'方位の基準',17:'撮影方向 (度)',27:'測位方法',29:'日付 (UTC)',31:'水平誤差 (m)' };
  var SIZE = [0,1,1,2,4,8,1,1,2,4,8,4,8];
  function str(u8, a, b) { var s = ''; for (var i = a; i < b; i++) s += String.fromCharCode(u8[i]); return s; }

  function tiff(u8) {
    var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength), le = str(u8, 0, 2) === 'II', r = { tags: [], gps: null, orientation: 1 }, g = {}, seen = {};
    if (!le && str(u8, 0, 2) !== 'MM') return r;
    var u16 = function (o) { return dv.getUint16(o, le); }, u32 = function (o) { return dv.getUint32(o, le); };
    function val(o) {
      var ty = u16(o + 2), n = u32(o + 4), sz = (SIZE[ty] || 1) * n, p = sz <= 4 ? o + 8 : u32(o + 8);
      if (p + sz > u8.length) return null;
      if (ty === 2) { var b = u8.subarray(p, p + n), z = b.indexOf(0); return new TextDecoder().decode(z >= 0 ? b.subarray(0, z) : b).trim(); }
      if (ty === 7 || ty === 1 && n > 4) return { bytes: n, u8: u8.subarray(p, p + n) };
      var a = [];
      for (var i = 0; i < Math.min(n, 16); i++) {
        if (ty === 3) a.push(u16(p + i * 2)); else if (ty === 4) a.push(u32(p + i * 4)); else if (ty === 9) a.push(dv.getInt32(p + i * 4, le));
        else if (ty === 5) a.push(u32(p + i * 8) / (u32(p + i * 8 + 4) || 1)); else if (ty === 10) a.push(dv.getInt32(p + i * 8, le) / (dv.getInt32(p + i * 8 + 4, le) || 1));
        else a.push(u8[p + i]);
      }
      return a;
    }
    function show(t, v) {
      if (v && v.bytes) {
        if (t === 0x9286) { var s = new TextDecoder().decode(v.u8.subarray(8)).replace(/\0/g, '').trim(); return s || null; }
        return v.bytes + ' バイト';
      }
      if (!Array.isArray(v)) return v;
      if (t === 0x829A && v[0] > 0 && v[0] < 1) return '1/' + Math.round(1 / v[0]) + ' 秒';
      return v.map(function (x) { return Math.round(x * 1000) / 1000; }).join(', ');
    }
    function ifd(o, kind) {
      if (!o || o + 2 > u8.length || seen[o]) return; seen[o] = 1;
      var n = u16(o);
      for (var i = 0; i < n; i++) {
        var e = o + 2 + i * 12; if (e + 12 > u8.length) return;
        var t = u16(e);
        if (kind === 'main' && t === 0x8769) { ifd(u32(e + 8), 'exif'); continue; }
        if (kind === 'main' && t === 0x8825) { ifd(u32(e + 8), 'gps'); continue; }
        var v; try { v = val(e); } catch (x) { v = null; }
        if (v === null || v === '') continue;
        if (kind === 'gps') g[t] = v;
        if (t === 0x112 && kind === 'main') r.orientation = v[0];
        var name = kind === 'gps' ? GPS[t] : TAGS[t], s = show(t, v);
        if (name && s !== null && s !== '') r.tags.push({ group: kind === 'gps' ? '位置情報' : '撮影情報', name: name, value: String(s) });
      }
    }
    ifd(u32(4), 'main');
    if (Array.isArray(g[2]) && Array.isArray(g[4]) && g[2].length > 2 && g[4].length > 2) {
      var la = g[2][0] + g[2][1] / 60 + g[2][2] / 3600, lo = g[4][0] + g[4][1] / 60 + g[4][2] / 3600;
      if (/^S/i.test(g[1])) la = -la; if (/^W/i.test(g[3])) lo = -lo;
      if (la || lo) r.gps = { lat: la, lon: lo };
    }
    return r;
  }

  // Splits a JPEG into segments; scan data stays attached to its SOS segment. end = just past the main image.
  function segments(u8) {
    var out = [], p = 2;
    while (p + 4 <= u8.length) {
      if (u8[p] !== 0xFF) throw new Error('JPEGの構造を読み取れませんでした');
      var m = u8[p + 1];
      if (m === 0xFF) { p++; continue; }
      if (m === 0xD9) return { list: out, end: p + 2 };
      var e = p + 2 + (u8[p + 2] << 8 | u8[p + 3]);
      if (m === 0xDA) while (e + 1 < u8.length && !(u8[e] === 0xFF && u8[e + 1] !== 0 && u8[e + 1] !== 0xFF && !(u8[e + 1] >= 0xD0 && u8[e + 1] <= 0xD7))) e++;
      out.push({ m: m, a: p, b: Math.min(e, u8.length) });
      p = e;
    }
    if (p + 1 < u8.length && u8[p] === 0xFF && u8[p + 1] === 0xD9) return { list: out, end: p + 2 };
    throw new Error('JPEGが途中で切れています');
  }
  function kind(u8, s) {
    var id = str(u8, s.a + 4, Math.min(s.a + 40, s.b));
    if (s.m === 0xE1) return id.indexOf('Exif\0') === 0 ? 'Exif' : id.indexOf('http://ns.adobe.com/') === 0 ? 'XMP' : 'APP1';
    if (s.m === 0xE2) return id.indexOf('ICC_PROFILE') === 0 ? 'ICC' : id.indexOf('MPF') === 0 ? 'MPF' : 'APP2';
    if (s.m === 0xED) return 'IPTC';
    if (s.m === 0xFE) return 'コメント';
    if (s.m === 0xE0) return 'JFIF';
    if (s.m === 0xEE) return 'Adobe';
    if (s.m >= 0xE0 && s.m <= 0xEF) return 'APP' + (s.m - 0xE0);
    return '';
  }
  function read(u8) {
    var r = { type: '', tags: [], gps: null, orientation: 1, blocks: [], trailing: 0 }, t = null, p, n;
    if (u8[0] === 0xFF && u8[1] === 0xD8) {
      r.type = 'JPEG'; var s = segments(u8);
      s.list.forEach(function (x) { var k = kind(u8, x); if (k && k !== 'JFIF' && k !== 'Adobe') r.blocks.push(k); if (k === 'Exif' && !t) t = u8.slice(x.a + 10, x.b); });
      r.trailing = u8.length - s.end;
    } else if (str(u8, 1, 4) === 'PNG') {
      r.type = 'PNG'; p = 8; var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
      while (p + 12 <= u8.length) { n = dv.getUint32(p); var c = str(u8, p + 4, p + 8); if (c === 'eXIf') t = u8.slice(p + 8, p + 8 + n); if (/^(eXIf|tEXt|iTXt|zTXt|tIME)$/.test(c)) r.blocks.push(c); p += 12 + n; }
    } else if (str(u8, 0, 4) === 'RIFF' && str(u8, 8, 12) === 'WEBP') {
      r.type = 'WebP'; p = 12; var d = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
      while (p + 8 <= u8.length) { n = d.getUint32(p + 4, true); var f = str(u8, p, p + 4); if (f === 'EXIF') { t = u8.slice(p + 8, p + 8 + n); if (str(t, 0, 4) === 'Exif') t = t.slice(6); } if (f === 'EXIF' || f === 'XMP ') r.blocks.push(f.trim()); p += 8 + n + (n & 1); }
    } else return null;
    if (t) { var x = tiff(t); r.tags = x.tags; r.gps = x.gps; r.orientation = x.orientation; }
    return r;
  }
  // Keeps picture data and the colour profile; writes back only the orientation so the photo does not turn sideways.
  function strip(u8) {
    var info = read(u8), s = segments(u8), parts = [new Uint8Array([0xFF, 0xD8])];
    if (info.orientation > 1 && info.orientation < 9)
      parts.push(new Uint8Array([0xFF,0xE1,0,34,0x45,0x78,0x69,0x66,0,0,0x4D,0x4D,0,42,0,0,0,8,0,1,0x01,0x12,0,3,0,0,0,1,0,info.orientation,0,0,0,0,0,0]));
    s.list.forEach(function (x) { var k = kind(u8, x); if (!k || k === 'JFIF' || k === 'Adobe' || k === 'ICC') parts.push(u8.subarray(x.a, x.b)); });
    parts.push(new Uint8Array([0xFF, 0xD9]));
    return new Blob(parts, { type: 'image/jpeg' });
  }
  root.PhotoMeta = { read: read, strip: strip };
})(window);
