const surahs=[['الفاتحة',7],['البقرة',286],['آل عمران',200],['النساء',176],['المائدة',120],['الأنعام',165],['الأعراف',206],['الأنفال',75],['التوبة',129],['يونس',109],['هود',123],['يوسف',111],['الرعد',43],['إبراهيم',52],['الحجر',99],['النحل',128],['الإسراء',111],['الكهف',110],['مريم',98],['طه',135],['الأنبياء',112],['الحج',78],['المؤمنون',118],['النور',64],['الفرقان',77],['الشعراء',227],['النمل',93],['القصص',88],['العنكبوت',69],['الروم',60],['لقمان',34],['السجدة',30],['الأحزاب',73],['سبأ',54],['فاطر',45],['يس',83],['الصافات',182],['ص',88],['الزمر',75],['غافر',85],['فصلت',54],['الشورى',53],['الزخرف',89],['الدخان',59],['الجاثية',37],['الأحقاف',35],['محمد',38],['الفتح',29],['الحجرات',18],['ق',45],['الذاريات',60],['الطور',49],['النجم',62],['القمر',55],['الرحمن',78],['الواقعة',96],['الحديد',29],['المجادلة',22],['الحشر',24],['الممتحنة',13],['الصف',14],['الجمعة',11],['المنافقون',11],['التغابن',18],['الطلاق',12],['التحريم',12],['الملك',30],['القلم',52],['الحاقة',52],['المعارج',44],['نوح',28],['الجن',28],['المزمل',20],['المدثر',56],['القيامة',40],['الإنسان',31],['المرسلات',50],['النبأ',40],['النازعات',46],['عبس',42],['التكوير',29],['الانفطار',19],['المطففين',36],['الانشقاق',25],['البروج',22],['الطارق',17],['الأعلى',19],['الغاشية',26],['الفجر',30],['البلد',20],['الشمس',15],['الليل',21],['الضحى',11],['الشرح',8],['التين',8],['العلق',19],['القدر',5],['البينة',8],['الزلزلة',8],['العاديات',11],['القارعة',11],['التكاثر',8],['العصر',3],['الهمزة',9],['الفيل',5],['قريش',4],['الماعون',7],['الكوثر',3],['الكافرون',6],['النصر',3],['المسد',5],['الإخلاص',4],['الفلق',5],['الناس',6]];
let current = 0;
let currentAya = 1;
let quranRows = [];
let filteredRows = null;
const $ = id => document.getElementById(id);
const list = $('surahList');
const CSV_PATH = 'data/Quran_text.csv';
const EXPECTED_AYAT = 6236;
const LAST_READ_KEY = 'tasabbur_last_read_v2';

const QURAN_AUDIO_RECITERS = [
  { label: 'عبد الباسط عبد الصمد', aliases: ['عبد الباسط عبد الصمد', 'عبدالباسط عبدالصمد'] },
  { label: 'محمد صديق المنشاوي', aliases: ['محمد صديق المنشاوي', 'محمد صديق المنشاوى', 'المنشاوي'] },
  { label: 'محمود خليل الحصري', aliases: ['محمود خليل الحصري', 'محمود خليل الحصرى', 'الحصري'] },
  { label: 'مشاري العفاسي', aliases: ['مشاري بن راشد العفاسي', 'مشاري العفاسي', 'مشاري'] },
  { label: 'ماهر المعيقلي', aliases: ['ماهر المعيقلي', 'ماهر المعيقلى'] },
  { label: 'ياسر الدوسري', aliases: ['ياسر الدوسري', 'ياسر الدوسرى'] }
];
let quranAudioChoices = [];
let selectedQuranAudio = null;

function normalizeArabicName(value) {
  return String(value || '').toLowerCase()
    .replace(/[ًٌٍَُِّْـ]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/[^\u0600-\u06FFa-z0-9]/g, '');
}

function updateQuranAudioSource() {
  const audio = $('quranAudio');
  const status = $('quranAudioStatus');
  if (!audio || !status || !selectedQuranAudio) return;
  const surahNumber = current + 1;
  if (surahNumber > selectedQuranAudio.surahTotal) {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    status.textContent = 'تسجيل هذه السورة غير متاح لهذا القارئ.';
    return;
  }
  const url = selectedQuranAudio.server + String(surahNumber).padStart(3, '0') + '.mp3';
  if (audio.dataset.surah !== String(surahNumber) || audio.dataset.reciter !== selectedQuranAudio.label) {
    audio.pause();
    audio.src = url;
    audio.dataset.surah = String(surahNumber);
    audio.dataset.reciter = selectedQuranAudio.label;
    audio.load();
  }
  status.textContent = 'استمع إلى سورة ' + surahs[current][0] + ' بصوت ' + selectedQuranAudio.label + '.';
}

async function setupQuranAudio() {
  const select = $('quranReciter');
  const status = $('quranAudioStatus');
  if (!select || !status) return;
  select.disabled = true;
  status.textContent = 'جارٍ تحميل قائمة القرّاء والتسجيلات…';
  try {
    const response = await fetch('https://mp3quran.net/api/v3/reciters?language=ar');
    if (!response.ok) throw new Error('تعذر الوصول إلى مصدر القرّاء.');
    const payload = await response.json();
    const reciters = Array.isArray(payload.reciters) ? payload.reciters : [];
    quranAudioChoices = QURAN_AUDIO_RECITERS.map(requested => {
      const match = reciters.find(reciter => {
        const name = normalizeArabicName(reciter.name);
        return requested.aliases.some(alias => name.includes(normalizeArabicName(alias)));
      });
      if (!match || !Array.isArray(match.moshaf)) return null;
      const editions = match.moshaf.filter(item => item && item.server && Number(item.surah_total) >= 114);
      const hafs = editions.find(item => /حفص|hafs/i.test(item.name || ''));
      const edition = hafs || editions[0];
      if (!edition) return null;
      return {
        label: requested.label,
        server: String(edition.server).endsWith('/') ? edition.server : edition.server + '/',
        surahTotal: Number(edition.surah_total)
      };
    }).filter(Boolean);

    select.textContent = '';
    quranAudioChoices.forEach((choice, index) => {
      const option = document.createElement('option');
      option.value = String(index);
      option.textContent = choice.label;
      select.appendChild(option);
    });
    if (!quranAudioChoices.length) {
      status.textContent = 'لم نتمكن من تحميل التسجيلات الآن. حاول مرة أخرى لاحقًا.';
      return;
    }
    select.disabled = false;
    selectedQuranAudio = quranAudioChoices[0];
    select.addEventListener('change', () => {
      selectedQuranAudio = quranAudioChoices[Number(select.value)] || quranAudioChoices[0];
      updateQuranAudioSource();
    });
    updateQuranAudioSource();
  } catch (error) {
    status.textContent = 'تعذر تحميل قائمة القرّاء. تحقق من اتصال الإنترنت ثم أعد تحميل الصفحة.';
  }
}

// Hafs 'an 'Asim division starts sourced from quran-meta/src/lists/HafsLists.ts.
const JUZ_STARTS = [{"number":1,"id":1,"surah":1,"ayah":1},{"number":2,"id":149,"surah":2,"ayah":142},{"number":3,"id":260,"surah":2,"ayah":253},{"number":4,"id":386,"surah":3,"ayah":93},{"number":5,"id":517,"surah":4,"ayah":24},{"number":6,"id":641,"surah":4,"ayah":148},{"number":7,"id":751,"surah":5,"ayah":82},{"number":8,"id":900,"surah":6,"ayah":111},{"number":9,"id":1042,"surah":7,"ayah":88},{"number":10,"id":1201,"surah":8,"ayah":41},{"number":11,"id":1328,"surah":9,"ayah":93},{"number":12,"id":1479,"surah":11,"ayah":6},{"number":13,"id":1649,"surah":12,"ayah":53},{"number":14,"id":1803,"surah":15,"ayah":1},{"number":15,"id":2030,"surah":17,"ayah":1},{"number":16,"id":2215,"surah":18,"ayah":75},{"number":17,"id":2484,"surah":21,"ayah":1},{"number":18,"id":2674,"surah":23,"ayah":1},{"number":19,"id":2876,"surah":25,"ayah":21},{"number":20,"id":3215,"surah":27,"ayah":56},{"number":21,"id":3386,"surah":29,"ayah":46},{"number":22,"id":3564,"surah":33,"ayah":31},{"number":23,"id":3733,"surah":36,"ayah":28},{"number":24,"id":4090,"surah":39,"ayah":32},{"number":25,"id":4265,"surah":41,"ayah":47},{"number":26,"id":4511,"surah":46,"ayah":1},{"number":27,"id":4706,"surah":51,"ayah":31},{"number":28,"id":5105,"surah":58,"ayah":1},{"number":29,"id":5242,"surah":67,"ayah":1},{"number":30,"id":5673,"surah":78,"ayah":1}];
const HIZB_STARTS = [{"number":1,"id":1,"surah":1,"ayah":1},{"number":2,"id":82,"surah":2,"ayah":75},{"number":3,"id":149,"surah":2,"ayah":142},{"number":4,"id":210,"surah":2,"ayah":203},{"number":5,"id":260,"surah":2,"ayah":253},{"number":6,"id":308,"surah":3,"ayah":15},{"number":7,"id":386,"surah":3,"ayah":93},{"number":8,"id":464,"surah":3,"ayah":171},{"number":9,"id":517,"surah":4,"ayah":24},{"number":10,"id":581,"surah":4,"ayah":88},{"number":11,"id":641,"surah":4,"ayah":148},{"number":12,"id":696,"surah":5,"ayah":27},{"number":13,"id":751,"surah":5,"ayah":82},{"number":14,"id":825,"surah":6,"ayah":36},{"number":15,"id":900,"surah":6,"ayah":111},{"number":16,"id":955,"surah":7,"ayah":1},{"number":17,"id":1042,"surah":7,"ayah":88},{"number":18,"id":1125,"surah":7,"ayah":171},{"number":19,"id":1201,"surah":8,"ayah":41},{"number":20,"id":1269,"surah":9,"ayah":34},{"number":21,"id":1328,"surah":9,"ayah":93},{"number":22,"id":1390,"surah":10,"ayah":26},{"number":23,"id":1479,"surah":11,"ayah":6},{"number":24,"id":1557,"surah":11,"ayah":84},{"number":25,"id":1649,"surah":12,"ayah":53},{"number":26,"id":1726,"surah":13,"ayah":19},{"number":27,"id":1803,"surah":15,"ayah":1},{"number":28,"id":1952,"surah":16,"ayah":51},{"number":29,"id":2030,"surah":17,"ayah":1},{"number":30,"id":2128,"surah":17,"ayah":99},{"number":31,"id":2215,"surah":18,"ayah":75},{"number":32,"id":2349,"surah":20,"ayah":1},{"number":33,"id":2484,"surah":21,"ayah":1},{"number":34,"id":2596,"surah":22,"ayah":1},{"number":35,"id":2674,"surah":23,"ayah":1},{"number":36,"id":2812,"surah":24,"ayah":21},{"number":37,"id":2876,"surah":25,"ayah":21},{"number":38,"id":3043,"surah":26,"ayah":111},{"number":39,"id":3215,"surah":27,"ayah":56},{"number":40,"id":3303,"surah":28,"ayah":51},{"number":41,"id":3386,"surah":29,"ayah":46},{"number":42,"id":3491,"surah":31,"ayah":22},{"number":43,"id":3564,"surah":33,"ayah":31},{"number":44,"id":3630,"surah":34,"ayah":24},{"number":45,"id":3733,"surah":36,"ayah":28},{"number":46,"id":3933,"surah":37,"ayah":145},{"number":47,"id":4090,"surah":39,"ayah":32},{"number":48,"id":4174,"surah":40,"ayah":41},{"number":49,"id":4265,"surah":41,"ayah":47},{"number":50,"id":4349,"surah":43,"ayah":24},{"number":51,"id":4511,"surah":46,"ayah":1},{"number":52,"id":4601,"surah":48,"ayah":18},{"number":53,"id":4706,"surah":51,"ayah":31},{"number":54,"id":4902,"surah":55,"ayah":1},{"number":55,"id":5105,"surah":58,"ayah":1},{"number":56,"id":5178,"surah":62,"ayah":1},{"number":57,"id":5242,"surah":67,"ayah":1},{"number":58,"id":5448,"surah":72,"ayah":1},{"number":59,"id":5673,"surah":78,"ayah":1},{"number":60,"id":5949,"surah":87,"ayah":1}];


function renderSurahs(filter = '') {
  list.textContent = '';
  surahs.forEach((s, i) => {
    if (!s[0].includes(filter)) return;
    const b = document.createElement('button');
    b.className = 'surah-item' + (i === current ? ' active' : '');
    b.type = 'button';
    const name = document.createElement('span');
    name.textContent = `${i + 1}. ${s[0]}`;
    const count = document.createElement('span');
    count.textContent = `${s[1]} آية`;
    b.append(name, count);
    b.addEventListener('click', () => selectSurah(i));
    list.appendChild(b);
  });
}

function parseCsvLine(line) {
  const cells = [];
  let value = '', quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"' && quoted && line[i + 1] === '"') { value += '"'; i++; }
    else if (ch === '"') quoted = !quoted;
    else if (ch === ',' && !quoted) { cells.push(value); value = ''; }
    else value += ch;
  }
  cells.push(value);
  return cells;
}

function validateQuranRows(rows) {
  if (rows.length !== EXPECTED_AYAT) throw new Error(`عدد الآيات في الملف ${rows.length} وليس ${EXPECTED_AYAT}.`);
  let expectedSurah = 1, expectedAyah = 1;
  for (const row of rows) {
    if (row.sura !== expectedSurah || row.aya !== expectedAyah || !row.uthmani) {
      throw new Error(`تعذر التحقق من تسلسل النص عند السورة ${expectedSurah} والآية ${expectedAyah}.`);
    }
    expectedAyah++;
    if (expectedAyah > surahs[expectedSurah - 1][1]) {
      expectedSurah++;
      expectedAyah = 1;
    }
  }
  if (expectedSurah !== 115 || expectedAyah !== 1) throw new Error('الملف لا يحتوي على تسلسل السور والآيات كاملًا.');
}

function updateQuranNavigationMeta() {
  if (!quranRows.length || filteredRows) return;
  const row = quranRows.find(item => item.sura === current + 1 && item.aya === currentAya);
  if (!row) return;
  const juz = [...JUZ_STARTS].reverse().find(item => item.id <= row.id);
  const hizb = [...HIZB_STARTS].reverse().find(item => item.id <= row.id);
  $('readerMeta').textContent = `السورة ${current + 1} من 114 · الجزء ${juz?.number || '—'} · الحزب ${hizb?.number || '—'} · رواية حفص عن عاصم`;
  if ($('juzSelect')) $('juzSelect').value = String(juz?.number || '');
  if ($('hizbSelect')) $('hizbSelect').value = String(hizb?.number || '');
}

function navigateToQuranStart(part) {
  if (!quranRows.length) {
    $('quranSourceStatus').textContent = 'انتظر حتى يكتمل تحميل نص القرآن.';
    return;
  }
  selectSurah(part.surah - 1);
  currentAya = part.ayah;
  const target = $('ayahContainer').querySelector('[data-ayah="' + part.ayah + '"]');
  if (target) {
    target.classList.add('ayah-selected');
    target.scrollIntoView({behavior:'smooth',block:'center'});
    $('quranSourceStatus').textContent = 'تم الانتقال إلى سورة ' + surahs[part.surah - 1][0] + '، الآية ' + part.ayah;
    $('saveSurah').textContent = '☆ حفظ الآية ' + currentAya;
  }
  updateQuranNavigationMeta();
}

function setupQuranNavigation() {
  const juzSelect = $('juzSelect'), hizbSelect = $('hizbSelect');
  if (!juzSelect || !hizbSelect) return;
  JUZ_STARTS.forEach(part => {
    const option = document.createElement('option');
    option.value = String(part.number);
    option.textContent = 'الجزء ' + part.number;
    juzSelect.appendChild(option);
  });
  HIZB_STARTS.forEach(part => {
    const option = document.createElement('option');
    option.value = String(part.number);
    option.textContent = 'الحزب ' + part.number;
    hizbSelect.appendChild(option);
  });
  juzSelect.addEventListener('change', () => {
    const part = JUZ_STARTS.find(item => item.number === Number(juzSelect.value));
    if (part) navigateToQuranStart(part);
  });
  hizbSelect.addEventListener('change', () => {
    const part = HIZB_STARTS.find(item => item.number === Number(hizbSelect.value));
    if (part) navigateToQuranStart(part);
  });
}

function renderCurrentSurah() {
  const [name, total] = surahs[current];
  $('surahTitle').textContent = filteredRows ? 'نتائج البحث' : name;
  $('surahNote').textContent = filteredRows ? `عدد النتائج: ${filteredRows.length}` : `سورة ${name} — ${total} آية`;
  $('readerMeta').textContent = filteredRows ? 'بحث في النص القرآني المحمّل' : `السورة ${current + 1} من 114 · رواية حفص عن عاصم`;
  const container = $('ayahContainer');
  container.textContent = '';
  if (!quranRows.length) {
    const note = document.createElement('p');
    note.className = 'source-note';
    note.textContent = 'النص غير متاح حتى تثبيت الحزمة الرسمية والتحقق منها.';
    container.appendChild(note);
    return;
  }
  const rows = filteredRows || quranRows.filter(r => r.sura === current + 1);
  if (!rows.length) {
    const empty = document.createElement('p');
    empty.textContent = 'لا توجد نتائج مطابقة.';
    container.appendChild(empty);
    return;
  }
  rows.forEach(row => {
    const span = document.createElement('button');
    span.type = 'button';
    span.className = 'ayah-unit';
    span.dir = 'rtl';
    span.dataset.ayah = String(row.aya);
    span.textContent = row.uthmani + ' ﴿' + row.aya + '﴾ ';
    span.setAttribute('aria-label', 'الآية ' + row.aya + '، اضغط لتحديد موضع القراءة');
    span.addEventListener('click', () => {
      currentAya = row.aya;
      container.querySelectorAll('.ayah-unit').forEach(x => x.classList.toggle('ayah-selected', x === span));
      $('saveSurah').textContent = '☆ حفظ الآية ' + currentAya;
      updateQuranNavigationMeta();
    });
    container.appendChild(span);
  });
  updateQuranNavigationMeta();
  const saved = readQuranBookmark();
  if (!filteredRows && saved && saved.surah === current + 1) {
    const savedSpan = container.querySelector('[data-ayah="' + saved.ayah + '"]');
    if (savedSpan) savedSpan.classList.add('ayah-selected');
  }
}

const MULTI_BOOKMARKS_KEY = 'tasabbur-quran-bookmarks-v1';

function readMultipleBookmarks() {
  try {
    const value = JSON.parse(localStorage.getItem(MULTI_BOOKMARKS_KEY) || '[]');
    return Array.isArray(value) ? value.filter(item => item && typeof item.id === 'string' && Number.isInteger(item.surah) && item.surah >= 1 && item.surah <= 114 && Number.isInteger(item.ayah) && item.ayah >= 1 && typeof item.name === 'string') : [];
  } catch { return []; }
}

function renderMultipleBookmarks() {
  const list = $('quranBookmarksList');
  if (!list) return;
  list.textContent = '';
  const bookmarks = readMultipleBookmarks();
  if (!bookmarks.length) {
    const empty = document.createElement('p');
    empty.className = 'bookmarks-empty';
    empty.textContent = 'لا توجد علامات محفوظة حتى الآن.';
    list.appendChild(empty);
    return;
  }
  bookmarks.forEach(bookmark => {
    const item = document.createElement('div');
    item.className = 'quran-bookmark-item';
    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'bookmark-open';
    open.textContent = bookmark.name + ' — سورة ' + (surahs[bookmark.surah - 1]?.[0] || bookmark.surah) + '، الآية ' + bookmark.ayah;
    open.addEventListener('click', () => {
      selectSurah(bookmark.surah - 1);
      currentAya = bookmark.ayah;
      const target = $('ayahContainer').querySelector('[data-ayah="' + bookmark.ayah + '"]');
      if (target) {
        target.classList.add('ayah-selected');
        target.scrollIntoView({behavior:'smooth',block:'center'});
        $('quranSourceStatus').textContent = 'تم فتح العلامة: ' + bookmark.name;
      }
    });
    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'bookmark-remove';
    remove.textContent = 'حذف';
    remove.setAttribute('aria-label', 'حذف العلامة ' + bookmark.name);
    remove.addEventListener('click', () => {
      const updated = readMultipleBookmarks().filter(entry => entry.id !== bookmark.id);
      localStorage.setItem(MULTI_BOOKMARKS_KEY, JSON.stringify(updated));
      renderMultipleBookmarks();
    });
    item.append(open, remove);
    list.appendChild(item);
  });
}

function readQuranBookmark() {
  try {
    const value = JSON.parse(localStorage.getItem(LAST_READ_KEY) || 'null');
    return value && Number.isInteger(value.surah) && value.surah >= 1 && value.surah <= 114 && Number.isInteger(value.ayah) && value.ayah >= 1 ? value : null;
  } catch { return null; }
}

function selectSurah(i) {
  currentAya = 1;
  current = (i + surahs.length) % surahs.length;
  filteredRows = null;
  $('ayahSearch').value = '';
  renderSurahs($('surahFilter').value.trim());
  renderCurrentSurah();
  updateQuranAudioSource();
}

async function loadQuranText() {
  const status = $('quranSourceStatus');
  try {
    const response = await fetch(CSV_PATH, { cache: 'no-store' });
    if (!response.ok) throw new Error('ملف النص غير موجود داخل مجلد data.');
    const csv = (await response.text()).replace(/^\uFEFF/, '');
    const lines = csv.split(/\r?\n/).filter(line => line.trim());
    const headers = parseCsvLine(lines.shift()).map(x => x.trim().toLowerCase());
    const idIndex = headers.indexOf('id'), suraIndex = headers.indexOf('sura');
    const ayaIndex = headers.indexOf('aya'), textIndex = headers.indexOf('uthmani');
    if ([idIndex, suraIndex, ayaIndex, textIndex].some(i => i < 0)) throw new Error('أعمدة ملف CSV لا تطابق الصيغة المطلوبة.');
    quranRows = lines.map(line => {
      const cells = parseCsvLine(line);
      return { id: Number(cells[idIndex]), sura: Number(cells[suraIndex]), aya: Number(cells[ayaIndex]), uthmani: cells[textIndex] || '' };
    });
    validateQuranRows(quranRows);
    status.textContent = 'تم تحميل الملف واجتاز فحص العدد والتسلسل';
    status.classList.add('source-ok');
    $('ayahSearch').disabled = false;
    renderCurrentSurah();
  } catch (error) {
    status.textContent = 'النص غير مثبت — لم يتم عرض آيات';
    status.title = error.message;
    $('ayahContainer').textContent = error.message + ' أضف Quran_text.csv داخل مجلد data بعد الحصول عليه من الحزمة الموثوقة.';
  }
}

renderSurahs();
renderMultipleBookmarks();
setupQuranNavigation();
setupQuranAudio();
$('surahFilter').addEventListener('input', e => renderSurahs(e.target.value.trim()));
$('prevSurah').addEventListener('click', () => selectSurah(current - 1));
$('nextSurah').addEventListener('click', () => selectSurah(current + 1));
$('saveSurah').addEventListener('click', () => {
  const bookmark = { surah: current + 1, ayah: currentAya, name: surahs[current][0], savedAt: new Date().toISOString() };
  localStorage.setItem(LAST_READ_KEY, JSON.stringify(bookmark));
  $('saveSurah').textContent = '✓ تم حفظ الآية ' + currentAya;
});
$('resumeReading').addEventListener('click', () => {
  const bookmark = readQuranBookmark();
  if (!bookmark) {
    $('quranSourceStatus').textContent = 'لا يوجد موضع قراءة محفوظ على هذا الجهاز.';
    return;
  }
  selectSurah(bookmark.surah - 1);
  currentAya = bookmark.ayah;
  const target = $('ayahContainer').querySelector('[data-ayah="' + bookmark.ayah + '"]');
  if (target) {
    target.classList.add('ayah-selected');
    target.scrollIntoView({behavior:'smooth',block:'center'});
    $('saveSurah').textContent = '✓ آخر موضع: الآية ' + bookmark.ayah;
    $('quranSourceStatus').textContent = 'تم استئناف القراءة من سورة ' + bookmark.name + '، الآية ' + bookmark.ayah;
  }
});
$('addBookmark').addEventListener('click', () => {
  if (!quranRows.length || filteredRows) {
    $('quranSourceStatus').textContent = 'افتح سورة من الفهرس وحدد آية قبل إضافة علامة.';
    return;
  }
  const name = $('bookmarkName').value.trim() || ('سورة ' + surahs[current][0] + ' — الآية ' + currentAya);
  const bookmarks = readMultipleBookmarks();
  if (bookmarks.length >= 50) {
    $('quranSourceStatus').textContent = 'وصلت إلى الحد الأقصى: 50 علامة محفوظة.';
    return;
  }
  bookmarks.unshift({id: String(Date.now()) + '-' + String(currentAya), name, surah: current + 1, ayah: currentAya, savedAt: new Date().toISOString()});
  localStorage.setItem(MULTI_BOOKMARKS_KEY, JSON.stringify(bookmarks));
  $('bookmarkName').value = '';
  $('quranSourceStatus').textContent = 'تمت إضافة العلامة: ' + name;
  renderMultipleBookmarks();
});
function normalizeArabicSearch(value) {
  return String(value || '')
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/ـ/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}

function renderQuranSearchResults(matches, query) {
  const panel = $('quranSearchResults');
  if (!panel) return;
  panel.textContent = '';
  panel.classList.add('show');
  const summary = document.createElement('p');
  summary.className = 'quran-search-summary';
  summary.textContent = matches.length
    ? `نتيجة البحث عن «${query}»: ${matches.length} آية${matches.length > 60 ? ' — نعرض أول 60 نتيجة' : ''}`
    : 'لا توجد آيات مطابقة. جرّب كلمة أخرى أو جزءًا أقصر من الآية.';
  panel.appendChild(summary);
  matches.slice(0, 60).forEach(row => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'quran-search-result';
    const verse = document.createElement('span');
    verse.className = 'quran-search-verse';
    verse.textContent = row.uthmani;
    const meta = document.createElement('small');
    meta.textContent = `سورة ${surahs[row.sura - 1][0]} · الآية ${row.aya}`;
    button.append(verse, meta);
    button.addEventListener('click', () => {
      $('quranSearchResults').classList.remove('show');
      $('quranSearchResults').textContent = '';
      selectSurah(row.sura - 1);
      currentAya = row.aya;
      const target = $('ayahContainer').querySelector('[data-ayah="' + row.aya + '"]');
      if (target) {
        target.classList.add('ayah-selected');
        target.scrollIntoView({behavior:'smooth',block:'center'});
      }
      updateQuranNavigationMeta();
      $('quranSourceStatus').textContent = `تم فتح نتيجة البحث: سورة ${surahs[row.sura - 1][0]}، الآية ${row.aya}`;
      $('saveSurah').textContent = '☆ حفظ الآية ' + currentAya;
    });
    panel.appendChild(button);
  });
}

$('ayahSearch').addEventListener('input', e => {
  const rawQuery = e.target.value.trim();
  const query = normalizeArabicSearch(rawQuery);
  const panel = $('quranSearchResults');
  if (!query) {
    if (panel) { panel.classList.remove('show'); panel.textContent = ''; }
    return;
  }
  if (!quranRows.length) {
    renderQuranSearchResults([], rawQuery);
    return;
  }
  const matches = quranRows.filter(row => normalizeArabicSearch(row.uthmani).includes(query));
  renderQuranSearchResults(matches, rawQuery);
});
$('theme').addEventListener('click', () => document.body.classList.toggle('night'));
$('menu').addEventListener('click', () => $('nav').classList.toggle('open'));
document.querySelectorAll('nav a').forEach(a => a.addEventListener('click', () => $('nav').classList.remove('open')));
const searchable = [['القرآن الكريم','#quran'],['السنة النبوية','#hadith'],['الأذكار والأدعية','#adhkar'],['تعلّم الإسلام','#learn'],['المكتبة الإسلامية','#library'],['أبواب الخير','#good'],['عن تَصَبُّر','#about']];
const search = $('search'), results = $('searchResults');
search.addEventListener('input', () => {
  const q = search.value.trim(); results.textContent = '';
  if (!q) { results.classList.remove('show'); return; }
  const hits = searchable.filter(x => x[0].includes(q));
  hits.forEach(x => { const a = document.createElement('a'); a.href = x[1]; a.textContent = x[0]; a.addEventListener('click', () => results.classList.remove('show')); results.appendChild(a); });
  if (!hits.length) { const p = document.createElement('div'); p.textContent = 'لا توجد نتيجة في أقسام النسخة الحالية.'; p.style.padding = '12px'; results.appendChild(p); }
  results.classList.add('show');
});
search.addEventListener('keydown', e => { if (e.key === 'Enter') { const first = results.querySelector('a'); if (first) location.hash = first.getAttribute('href'); } });
document.querySelectorAll('.pill').forEach(b => b.addEventListener('click', () => { document.querySelectorAll('.pill').forEach(x => x.classList.remove('active')); b.classList.add('active'); }));




const libraryResources = [
 {category:'quran',type:'موسوعة قرآنية',title:'موسوعة القرآن الكريم — QuranEnc',description:'ترجمات لمعاني القرآن بلغات متعددة، مع بيانات عن الترجمات ومصادرها.',audience:'للقراء والباحثين',url:'https://quranenc.com/'},
 {category:'quran',type:'قراءة وتدبر',title:'Quran.com',description:'قراءة القرآن والبحث والاستماع وأدوات تساعد على متابعة التلاوة.',audience:'للقراء',url:'https://quran.com/'},
 {category:'hadith',type:'موسوعة حديثية',title:'الموسوعة الحديثية — الدرر السنية',description:'البحث في الأحاديث وبيان أحكام المحدثين مع تخريج ومعلومات مرتبطة بالرواية.',audience:'للباحثين وطلاب العلم',url:'https://dorar.net/hadith'},
 {category:'hadith',type:'مصادر الحديث',title:'Sunnah.com',description:'مجموعات حديثية باللغة العربية والإنجليزية مع بيانات الكتب والأبواب والأرقام.',audience:'للقراء والباحثين',url:'https://sunnah.com/'},
 {category:'books',type:'كتب ومطبوعات',title:'مجمع الملك فهد لطباعة المصحف الشريف',description:'مصدر رسمي للمصحف الشريف وترجمات معانيه وإصدارات المجمع.',audience:'للقراء والباحثين',url:'https://qurancomplex.gov.sa/'},
 {category:'books',type:'مكتبة رقمية',title:'المكتبة الشاملة',description:'بوابة للبحث في كتب التراث والمراجع. تحقق من بيانات الطبعة والكتاب قبل النقل أو الاقتباس.',audience:'لطلبة العلم والباحثين',url:'https://shamela.ws/'},
 {category:'learning',type:'مواد تعليمية',title:'إسلام هاوس — IslamHouse',description:'مواد تعريفية وتعليمية بلغات مختلفة، مع الرجوع إلى بيانات الناشر وشروط الاستخدام لكل مادة.',audience:'للمبتدئين والمهتمين',url:'https://islamhouse.com/'},
 {category:'learning',type:'مقالات وفتاوى',title:'إسلام ويب',description:'مقالات ومواد معرفية وأجوبة شرعية؛ للاستفادة التعليمية مع مراعاة اختلاف المسائل وضرورة سؤال أهل العلم في الحالات الخاصة.',audience:'للقراء',url:'https://www.islamweb.net/'}
];
let activeLibraryFilter='all';
function renderLibrary(){
 const host=$('libraryCatalog'); if(!host)return;
 const query=($('librarySearch')?.value||'').trim().toLocaleLowerCase('ar');
 const matches=libraryResources.filter(item=>(activeLibraryFilter==='all'||item.category===activeLibraryFilter)&&[item.title,item.description,item.type,item.audience].some(v=>v.toLocaleLowerCase('ar').includes(query)));
 host.textContent='';
 if(!matches.length){const empty=document.createElement('p');empty.className='library-empty';empty.textContent='لا توجد مصادر مطابقة لبحثك.';host.append(empty);return;}
 matches.forEach(item=>{
  const card=document.createElement('article');card.className='library-resource';
  const type=document.createElement('span');type.className='library-type';type.textContent=item.type;
  const title=document.createElement('h3');title.textContent=item.title;
  const description=document.createElement('p');description.textContent=item.description;
  const audience=document.createElement('small');audience.className='library-audience';audience.textContent='مناسب لـ: '+item.audience;
  const link=document.createElement('a');link.href=item.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent='زيارة المصدر الأصلي ↗';
  card.append(type,title,description,audience,link);host.append(card);
 });
}
$('librarySearch')?.addEventListener('input',renderLibrary);
document.querySelectorAll('[data-library-filter]').forEach(btn=>btn.addEventListener('click',()=>{
 activeLibraryFilter=btn.dataset.libraryFilter;
 document.querySelectorAll('[data-library-filter]').forEach(x=>{const active=x===btn;x.classList.toggle('active',active);x.setAttribute('aria-pressed',String(active));});
 renderLibrary();
}));
renderLibrary();

const learningTracks = {
 belief:{lessons:[
  {title:'أركان الإسلام الخمسة',summary:'الإسلام يقوم على الشهادتين، وإقامة الصلاة، وإيتاء الزكاة، وصوم رمضان، وحج البيت لمن استطاع إليه سبيلاً. تعرّف إلى معنى كل ركن ومكانته في حياة المسلم.',source:'صحيح البخاري، حديث 8؛ صحيح مسلم، حديث 16',url:'https://sunnah.com/bukhari:8'},
  {title:'أركان الإيمان الستة',summary:'الإيمان بالله وملائكته وكتبه ورسله واليوم الآخر والقدر خيره وشره. هذا أصل جامع لفهم ما يؤمن به المسلم.',source:'صحيح مسلم، حديث 8 — حديث جبريل',url:'https://sunnah.com/muslim:8a'},
  {title:'الإحسان ومراقبة الله',summary:'الإحسان أن تعبد الله على استحضار مراقبته، فتجتهد في إخلاص العمل وإتقانه.',source:'صحيح مسلم، حديث 8 — حديث جبريل',url:'https://sunnah.com/muslim:8a'}
 ],quiz:{q:'كم عدد أركان الإيمان؟',a:['خمسة','ستة','سبعة'],correct:1,why:'أركان الإيمان ستة، كما وردت في حديث جبريل في صحيح مسلم.'}},
 worship:{lessons:[
  {title:'الطهارة مدخل الصلاة',summary:'تعرف إلى معنى الطهارة وأهميتها، والتمييز بين الوضوء والغسل والتيمم إجمالاً. تفاصيل الأحكام تُدرس على مذهب فقهي معتبر أو بتوجيه معلم مؤهل.',source:'القرآن الكريم: سورة المائدة، الآية 6',url:'https://quran.com/5/6'},
  {title:'مكانة الصلاة',summary:'الصلاة صلة يومية بين العبد وربه، وهي عبادة ذات أوقات وأركان وشروط. ابدأ بتعلم صفة صلاة النبي ﷺ من مصدر موثوق.',source:'صحيح البخاري، حديث 631',url:'https://sunnah.com/bukhari:631'},
  {title:'الصيام والزكاة والحج',summary:'تعرف إلى المقاصد العامة لهذه العبادات وأحكامها الأساسية، مع الانتباه إلى أن تفاصيل الوجوب والاستطاعة والمقادير تحتاج إلى تعلم فقهي.',source:'القرآن الكريم: سورة البقرة 183، وسورة آل عمران 97، وسورة التوبة 103',url:'https://quran.com/2/183'}
 ],quiz:{q:'ما العبادة التي يسبقها الوضوء في الأصل؟',a:['الصلاة','الصدقة','قراءة كتاب'],correct:0,why:'الوضوء من الطهارة المطلوبة للصلاة في أحوالها المعروفة، وتفاصيل ذلك تُدرس في باب الطهارة.'}},
 seerah:{lessons:[
  {title:'بداية الوحي',summary:'بدأ نزول الوحي على النبي محمد ﷺ في غار حراء، وكانت بداية الرسالة أمراً بالقراءة باسم الله.',source:'صحيح البخاري، حديث 3؛ سورة العلق 1–5',url:'https://sunnah.com/bukhari:3'},
  {title:'الهجرة النبوية',summary:'كانت الهجرة إلى المدينة مرحلة مفصلية في بناء المجتمع المسلم، وتعلمنا التخطيط والصحبة والتوكل على الله.',source:'القرآن الكريم: سورة التوبة، الآية 40',url:'https://quran.com/9/40'},
  {title:'بناء المجتمع في المدينة',summary:'أسس النبي ﷺ مجتمعاً يقوم على الإيمان والأخوة والحقوق والتعاون، وكانت للمسجد مكانة محورية في حياة المسلمين.',source:'القرآن الكريم: سورة الحشر، الآية 9',url:'https://quran.com/59/9'}
 ],quiz:{q:'أين نزل الوحي أول مرة على النبي ﷺ؟',a:['غار حراء','المسجد النبوي','غار ثور'],correct:0,why:'بدأ الوحي في غار حراء، كما ورد في حديث بدء الوحي في صحيح البخاري.'}},
 manners:{lessons:[
  {title:'الصدق',summary:'الصدق خلق عظيم يشمل القول والعمل والنية، ويقود إلى البر، بينما يجر الكذب إلى الفجور.',source:'صحيح البخاري، حديث 6094؛ صحيح مسلم، حديث 2607',url:'https://sunnah.com/bukhari:6094'},
  {title:'الرحمة',summary:'الرحمة خُلُق أصيل في التعامل مع الناس وسائر المخلوقات، ويحث الإسلام على الرفق والإحسان.',source:'صحيح البخاري، حديث 6013؛ صحيح مسلم، حديث 2319',url:'https://sunnah.com/bukhari:6013'},
  {title:'حقوق الجار',summary:'من كمال الإيمان الإحسان إلى الجار وكف الأذى عنه، مع حفظ الحقوق وحسن المعاملة.',source:'صحيح البخاري، حديث 6018',url:'https://sunnah.com/bukhari:6018'}
 ],quiz:{q:'أي خلق يقود إلى البر كما في الحديث؟',a:['الكذب','الصدق','التكبر'],correct:1,why:'ورد في الحديث: إن الصدق يهدي إلى البر.'}},
 prophets:{lessons:[
  {title:'نوح عليه السلام والصبر في الدعوة',summary:'يعرض القرآن دعوة نوح لقومه وما لقيه من إعراض، وفي قصته دروس في الصبر والثبات واللجوء إلى الله.',source:'القرآن الكريم: سورة نوح، الآيات 1–10',url:'https://quran.com/71/1-10'},
  {title:'إبراهيم عليه السلام والتوكل',summary:'في قصة إبراهيم عليه السلام مع قومه تظهر معاني الثبات على التوحيد، والحوار بالحكمة، والتوكل على الله.',source:'القرآن الكريم: سورة الأنبياء، الآيات 51–70',url:'https://quran.com/21/51-70'},
  {title:'موسى عليه السلام والثقة بالله',summary:'تذكر قصة موسى عليه السلام كيف حفظ الله نبيه، وتعلمنا حسن الظن بالله مع الأخذ بالأسباب.',source:'القرآن الكريم: سورة القصص، الآيات 7–13',url:'https://quran.com/28/7-13'}
 ],quiz:{q:'أي سورة تحمل اسم النبي نوح عليه السلام؟',a:['سورة إبراهيم','سورة نوح','سورة مريم'],correct:1,why:'سورة نوح هي السورة رقم 71 في القرآن الكريم.'}}
};
let currentLearningTrack='belief';
function renderLearning(track='belief'){
 currentLearningTrack=track;
 const host=$('learningLessons'); if(!host)return;
 host.textContent='';
 const data=learningTracks[track];
 data.lessons.forEach((lesson,index)=>{
  const card=document.createElement('article');card.className='learning-lesson';
  const number=document.createElement('span');number.className='learning-lesson-number';number.textContent='الدرس '+(index+1);
  const title=document.createElement('h3');title.textContent=lesson.title;
  const summary=document.createElement('p');summary.textContent=lesson.summary;
  const source=document.createElement('small');source.className='learning-source';source.textContent='المصدر: '+lesson.source;
  const link=document.createElement('a');link.href=lesson.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent='افتح المصدر الأصلي ↗';
  card.append(number,title,summary,source,link);host.append(card);
 });
 const quiz=data.quiz;
 $('learningQuestion').textContent=quiz.q;
 $('learningAnswers').textContent='';
 $('learningFeedback').textContent='';
 quiz.a.forEach((answer,index)=>{
  const button=document.createElement('button');button.type='button';button.className='learning-answer';button.textContent=answer;
  button.addEventListener('click',()=>{
   const correct=index===quiz.correct;
   $('learningFeedback').textContent=(correct?'إجابة صحيحة. ':'ليست الإجابة الصحيحة. ')+quiz.why;
   $('learningFeedback').classList.toggle('correct',correct);
   $('learningFeedback').classList.toggle('incorrect',!correct);
   $('learningAnswers').querySelectorAll('button').forEach((b,i)=>{b.disabled=true;if(i===quiz.correct)b.classList.add('answer-correct');});
  });
  $('learningAnswers').append(button);
 });
 document.querySelectorAll('[data-learning-track]').forEach(btn=>{
  const active=btn.dataset.learningTrack===track;
  btn.classList.toggle('active',active);btn.setAttribute('aria-pressed',String(active));
 });
}
document.querySelectorAll('[data-learning-track]').forEach(btn=>btn.addEventListener('click',()=>renderLearning(btn.dataset.learningTrack)));
renderLearning('belief');

const hadithEntries = [
 {id:'bukhari-1',category:'faith',title:'الأعمال بالنيات',text:'إِنَّمَا الأَعْمَالُ بِالنِّيَّاتِ، وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى، فَمَنْ كَانَتْ هِجْرَتُهُ إِلَى دُنْيَا يُصِيبُهَا أَوْ إِلَى امْرَأَةٍ يَنْكِحُهَا فَهِجْرَتُهُ إِلَى مَا هَاجَرَ إِلَيْهِ.',narrator:'عمر بن الخطاب رضي الله عنه',source:'صحيح البخاري، كتاب بدء الوحي، حديث 1',grade:'صحيح',url:'https://sunnah.com/bukhari/1/1',meaning:'يبين الحديث أن قيمة العمل وثوابه مرتبطان بالنية، وأن على المسلم أن يخلص قصده لله.'},
 {id:'bukhari-6018',category:'manners',title:'الكلمة الطيبة وحفظ حق الجار',text:'مَنْ كَانَ يُؤْمِنُ بِاللَّهِ وَالْيَوْمِ الآخِرِ فَلَا يُؤْذِ جَارَهُ، وَمَنْ كَانَ يُؤْمِنُ بِاللَّهِ وَالْيَوْمِ الآخِرِ فَلْيُكْرِمْ ضَيْفَهُ، وَمَنْ كَانَ يُؤْمِنُ بِاللَّهِ وَالْيَوْمِ الآخِرِ فَلْيَقُلْ خَيْرًا أَوْ لِيَصْمُتْ.',narrator:'أبو هريرة رضي الله عنه',source:'صحيح البخاري، كتاب الأدب، حديث 6018',grade:'صحيح',url:'https://sunnah.com/bukhari:6018',meaning:'يجمع الحديث ثلاثًا من مكارم الأخلاق: عدم إيذاء الجار، وإكرام الضيف، وانتقاء الكلام النافع.'},
 {id:'muslim-2564c',category:'heart',title:'العبرة بالقلوب والأعمال',text:'إِنَّ اللَّهَ لَا يَنْظُرُ إِلَى صُوَرِكُمْ وَأَمْوَالِكُمْ، وَلَكِنْ يَنْظُرُ إِلَى قُلُوبِكُمْ وَأَعْمَالِكُمْ.',narrator:'أبو هريرة رضي الله عنه',source:'صحيح مسلم، كتاب البر والصلة والآداب، حديث 2564c',grade:'صحيح',url:'https://sunnah.com/muslim/45/42',meaning:'يوجه الحديث إلى العناية بصلاح القلب والعمل، لا الاغترار بالمظهر أو المال.'}
];
let activeHadithFilter='all';
function renderHadith(){
 const host=$('hadithList'); if(!host) return;
 const q=($('hadithSearch')?.value||'').trim().toLocaleLowerCase('ar');
 const rows=hadithEntries.filter(h=>(activeHadithFilter==='all'||h.category===activeHadithFilter)&&[h.title,h.text,h.narrator,h.source,h.meaning].some(v=>v.toLocaleLowerCase('ar').includes(q)));
 host.textContent='';
 if(!rows.length){const p=document.createElement('p');p.className='hadith-empty';p.textContent='لا توجد أحاديث مطابقة لبحثك في هذه المجموعة.';host.append(p);return;}
 rows.forEach((h,i)=>{
  const card=document.createElement('article');card.className='hadith-card';
  const top=document.createElement('div');top.className='hadith-card-top';
  const tag=document.createElement('span');tag.className='hadith-grade';tag.textContent=h.grade;
  const num=document.createElement('span');num.className='hadith-number';num.textContent='حديث '+String(i+1).padStart(2,'0');
  top.append(tag,num);
  const title=document.createElement('h3');title.textContent=h.title;
  const text=document.createElement('p');text.className='hadith-text';text.dir='rtl';text.textContent='«'+h.text+'»';
  const narrator=document.createElement('p');narrator.className='hadith-meta';narrator.textContent='الراوي: '+h.narrator;
  const source=document.createElement('p');source.className='hadith-meta';source.textContent='المصدر: '+h.source;
  const meaning=document.createElement('div');meaning.className='hadith-meaning';
  const label=document.createElement('strong');label.textContent='المعنى الإجمالي';
  const desc=document.createElement('p');desc.textContent=h.meaning;meaning.append(label,desc);
  const link=document.createElement('a');link.href=h.url;link.target='_blank';link.rel='noopener noreferrer';link.textContent='تحقق من نص الحديث في المصدر ↗';
  card.append(top,title,text,narrator,source,meaning,link);host.append(card);
 });
}
$('hadithSearch')?.addEventListener('input',renderHadith);
document.querySelectorAll('[data-hadith-filter]').forEach(btn=>btn.addEventListener('click',()=>{
 activeHadithFilter=btn.dataset.hadithFilter;
 document.querySelectorAll('[data-hadith-filter]').forEach(x=>{const active=x===btn;x.classList.toggle('active',active);x.setAttribute('aria-pressed',String(active));});
 renderHadith();
}));
renderHadith();

const adhkarData = {
 morning: [
  {title:'دعاء الصباح',text:'اللهم بك أصبحنا، وبك أمسينا، وبك نحيا، وبك نموت، وإليك النشور.',count:'مرة واحدة',target:1,source:'رياض الصالحين 1453 — نقلاً عن أبي داود والترمذي، وقال الترمذي: حديث حسن.',url:'https://sunnah.com/riyadussalihin/15/46'},
  {title:'سور الإخلاص والمعوذتين',text:'يُقرأ: سورة الإخلاص، وسورة الفلق، وسورة الناس؛ ثلاث مرات.',count:'٣ مرات لكل سورة',target:3,source:'سنن أبي داود 5082 — حسّنه الألباني.',url:'https://sunnah.com/abudawud/43/310'}
 ],
 evening: [
  {title:'دعاء المساء',text:'اللهم بك أمسينا، وبك نحيا، وبك نموت، وإليك المصير.',count:'مرة واحدة',target:1,source:'رياض الصالحين 1453 — نقلاً عن أبي داود والترمذي، وقال الترمذي: حديث حسن.',url:'https://sunnah.com/riyadussalihin:1453'},
  {title:'سور الإخلاص والمعوذتين',text:'يُقرأ: سورة الإخلاص، وسورة الفلق، وسورة الناس؛ ثلاث مرات.',count:'٣ مرات لكل سورة',target:3,source:'سنن أبي داود 5082 — حسّنه الألباني.',url:'https://sunnah.com/abudawud/43/310'}
 ]
};
const adhkarProgress = {};
function adhkarProgressKey(kind,index){
 const today=new Date(); const date=[today.getFullYear(),String(today.getMonth()+1).padStart(2,'0'),String(today.getDate()).padStart(2,'0')].join('-');
 return 'tasabbur_adhkar_'+date+'_'+kind+'_'+index;
}
function getAdhkarCount(kind,index){
 const key=adhkarProgressKey(kind,index);
 if(adhkarProgress[key]!==undefined)return adhkarProgress[key];
 try{return adhkarProgress[key]=Math.min(Number(localStorage.getItem(key))||0,adhkarData[kind][index].target);}
 catch{return adhkarProgress[key]=0;}
}
function setAdhkarCount(kind,index,value){
 const key=adhkarProgressKey(kind,index);
 adhkarProgress[key]=value;
 try{localStorage.setItem(key,String(value));}catch{}
}
function renderAdhkar(kind='morning') {
 const host=$('adhkarList');
 if(!host) return;
 host.textContent='';
 adhkarData[kind].forEach((item,index)=>{
  const card=document.createElement('article'); card.className='adhkar-card';
  const heading=document.createElement('h3'); heading.textContent=item.title;
  const body=document.createElement('p'); body.className='adhkar-text'; body.textContent=item.text;
  const count=document.createElement('span'); count.className='adhkar-count'; count.textContent='المطلوب: '+item.count;
  const progress=document.createElement('p'); progress.className='adhkar-progress-text';
  const bar=document.createElement('span'); bar.className='adhkar-progress';
  const fill=document.createElement('i'); bar.append(fill);
  const actions=document.createElement('div'); actions.className='adhkar-actions';
  const add=document.createElement('button'); add.type='button'; add.className='adhkar-add';
  const reset=document.createElement('button'); reset.type='button'; reset.className='adhkar-reset'; reset.textContent='إعادة ضبط';
  const update=()=>{
   const done=getAdhkarCount(kind,index);
   progress.textContent='تم إنجازه: '+done+' / '+item.target;
   fill.style.width=(done/item.target*100)+'%';
   add.textContent=done>=item.target?'اكتمل الذكر ✓':'تسجيل تكرار ('+(done+1)+'/'+item.target+')';
   add.disabled=done>=item.target;
   card.classList.toggle('completed',done>=item.target);
  };
  add.addEventListener('click',()=>{setAdhkarCount(kind,index,Math.min(item.target,getAdhkarCount(kind,index)+1));update();});
  reset.addEventListener('click',()=>{setAdhkarCount(kind,index,0);update();});
  const source=document.createElement('p'); source.className='adhkar-source'; source.textContent='المصدر: '+item.source;
  const link=document.createElement('a'); link.href=item.url; link.target='_blank'; link.rel='noopener noreferrer'; link.textContent='عرض المرجع الحديثي';
  actions.append(add,reset); card.append(heading,body,count,progress,bar,actions,source,link); host.append(card); update();
 });
 document.querySelectorAll('[data-adhkar]').forEach(btn=>{
  const active=btn.dataset.adhkar===kind; btn.classList.toggle('active',active); btn.setAttribute('aria-pressed',String(active));
 });
}
document.querySelectorAll('[data-adhkar]').forEach(btn=>btn.addEventListener('click',()=>renderAdhkar(btn.dataset.adhkar)));
renderAdhkar('morning');

loadQuranText();


/* Visitor-local prayer times: country/city inferred from approximate IP location, with manual override. */
const prayerMethodByCountry={OM:8,EG:5,SA:4,AE:8,KW:9,QA:10,BH:8,JO:3,TR:13,GB:3,US:2,CA:2,PK:1,IN:1,BD:1,ID:11,MY:11};
let prayerLocation={city:'',country:'',countryCode:'',method:3};
let prayerSchedule=[];
let prayerCountdownTimer=null;
const prayerNames={Fajr:'الفجر',Sunrise:'الشروق',Dhuhr:'الظهر',Asr:'العصر',Maghrib:'المغرب',Isha:'العشاء'};
function datePartsInTimezone(timeZone, date = new Date()) {
 const parts = new Intl.DateTimeFormat('en-GB',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
 return Object.fromEntries(parts.filter(p=>p.type!=='literal').map(p=>[p.type,p.value]));
}
function apiDateInTimezone(timeZone, dayOffset = 0) {
 const p=datePartsInTimezone(timeZone);
 const d=new Date(Date.UTC(Number(p.year),Number(p.month)-1,Number(p.day)+dayOffset));
 return [String(d.getUTCDate()).padStart(2,'0'),String(d.getUTCMonth()+1).padStart(2,'0'),d.getUTCFullYear()].join('-');
}
function zonedPrayerDate(apiDate, time, timeZone) {
 const [day,month,year]=apiDate.split('-').map(Number);
 const [hour,minute]=cleanPrayerTime(time).split(':').map(Number);
 const desired=Date.UTC(year,month-1,day,hour||0,minute||0,0);
 let result=desired;
 for(let i=0;i<2;i++){
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).formatToParts(new Date(result));
  const values=Object.fromEntries(parts.filter(p=>p.type!=='literal').map(p=>[p.type,Number(p.value)]));
  const represented=Date.UTC(values.year,values.month-1,values.day,values.hour,values.minute,values.second);
  result+=desired-represented;
 }
 return new Date(result);
}
function cleanPrayerTime(value){return String(value||'').split(' ')[0].replace(/[()]/g,'').trim();}
function setPrayerStatus(message){const el=$('prayerStatus');if(el)el.textContent=message;}
function renderPrayerTimes(times){
 const host=$('prayerTimes');if(!host)return;host.textContent='';
 ['Fajr','Sunrise','Dhuhr','Asr','Maghrib','Isha'].forEach(key=>{
  const item=document.createElement('div');item.className='prayer-time';
  const name=document.createElement('span');name.textContent=prayerNames[key];
  const time=document.createElement('strong');time.textContent=cleanPrayerTime(times[key])||'—';
  item.append(name,time);host.append(item);
 });
}
const PRAYER_NOTIFICATIONS_KEY='tasabbur-prayer-notifications-v1';
let prayerNotificationTimer=null;
function setPrayerNotificationStatus(message){
 const el=$('prayerNotificationStatus');if(el)el.textContent=message;
}
function schedulePrayerNotification(){
 if(prayerNotificationTimer){clearTimeout(prayerNotificationTimer);prayerNotificationTimer=null;}
 let enabled=false;
 try{enabled=localStorage.getItem(PRAYER_NOTIFICATIONS_KEY)==='on';}catch(error){}
 if(!enabled||Notification.permission!=='granted'||!prayerSchedule.length)return;
 const upcoming=prayerSchedule.find(p=>p.date>new Date());
 if(!upcoming)return;
 const delay=upcoming.date.getTime()-Date.now();
 prayerNotificationTimer=setTimeout(async()=>{
  try{
   const registration=await navigator.serviceWorker.ready;
   await registration.showNotification('حان وقت صلاة '+upcoming.name,{
    body:'حيّ على الصلاة — تَصَبُّر يذكّرك بموعد الصلاة.',
    icon:'./icons/tasabbur-icon.svg',
    badge:'./icons/tasabbur-icon.svg',
    tag:'tasabbur-prayer-'+upcoming.name,
    renotify:false,
    dir:'rtl',
    lang:'ar'
   });
   setPrayerNotificationStatus('التنبيهات مفعّلة؛ سيصلك تذكير عند موعد الصلاة القادمة.');
  }catch(error){
   setPrayerNotificationStatus('تعذر عرض التنبيه. تأكد من السماح بإشعارات الموقع في المتصفح.');
  }
  schedulePrayerNotification();
 },Math.min(delay,2147483000));
}
async function enablePrayerNotifications(){
 if(!('Notification' in window)){
  setPrayerNotificationStatus('هذا المتصفح لا يدعم إشعارات الويب.');
  return;
 }
 if(!('serviceWorker' in navigator)){
  setPrayerNotificationStatus('متصفحك لا يدعم تشغيل إشعارات المنصة.');
  return;
 }
 try{
  const permission=await Notification.requestPermission();
  if(permission!=='granted'){
   setPrayerNotificationStatus(permission==='denied'?'الإشعارات محظورة من إعدادات المتصفح. يمكنك السماح بها من إعدادات الموقع.':'لم يتم منح إذن الإشعارات.');
   return;
  }
  localStorage.setItem(PRAYER_NOTIFICATIONS_KEY,'on');
  await navigator.serviceWorker.ready;
  const button=$('prayerNotificationEnable');
  if(button)button.textContent='إيقاف تنبيهات الصلاة';
  setPrayerNotificationStatus(prayerSchedule.length?'تم التفعيل. سيصلك تنبيه عند موعد الصلاة القادمة أثناء عمل المنصة.':'تم السماح بالإشعارات؛ حمّل مواقيت الصلاة لتفعيل التذكير.');
  schedulePrayerNotification();
 }catch(error){
  setPrayerNotificationStatus('تعذر تفعيل الإشعارات الآن. حاول مرة أخرى.');
 }
}
function togglePrayerNotifications(){
 let enabled=false;
 try{enabled=localStorage.getItem(PRAYER_NOTIFICATIONS_KEY)==='on';}catch(error){}
 if(enabled){
  try{localStorage.removeItem(PRAYER_NOTIFICATIONS_KEY);}catch(error){}
  if(prayerNotificationTimer)clearTimeout(prayerNotificationTimer);
  prayerNotificationTimer=null;
  const button=$('prayerNotificationEnable');
  if(button)button.textContent='تفعيل تنبيهات الصلاة';
  setPrayerNotificationStatus('تم إيقاف تنبيهات الصلاة.');
  return;
 }
 enablePrayerNotifications();
}
$('prayerNotificationEnable')?.addEventListener('click',togglePrayerNotifications);
try{
 if(localStorage.getItem(PRAYER_NOTIFICATIONS_KEY)==='on'&&'Notification' in window&&Notification.permission==='granted'){
  const button=$('prayerNotificationEnable');
  if(button)button.textContent='إيقاف تنبيهات الصلاة';
 }
}catch(error){}

function updatePrayerCountdown(){
 if(!prayerSchedule.length)return;
 const now=new Date();let upcoming=prayerSchedule.find(p=>p.date>now);
 if(!upcoming){return;}
 const diff=Math.max(0,upcoming.date-now);
 const hours=Math.floor(diff/3600000),minutes=Math.floor(diff%3600000/60000),seconds=Math.floor(diff%60000/1000);
 $('nextPrayerName').textContent=upcoming.name;
 $('nextPrayerCountdown').textContent='متبقي '+[hours,minutes,seconds].map(v=>String(v).padStart(2,'0')).join(':');
}
const PRAYER_LOCATION_KEY='tasabbur-prayer-location-v1';
function savePrayerLocation(){
 const city=$('prayerCity')?.value.trim(),country=$('prayerCountry')?.value.trim();
 if(!city||!country)return false;
 prayerLocation.city=city;prayerLocation.country=country;
 try{localStorage.setItem(PRAYER_LOCATION_KEY,JSON.stringify({city,country,countryCode:prayerLocation.countryCode||'',method:prayerLocation.method||3}));}catch(error){}
 return true;
}
function readPrayerLocation(){
 try{
  const saved=JSON.parse(localStorage.getItem(PRAYER_LOCATION_KEY)||'null');
  if(saved&&typeof saved.city==='string'&&saved.city.trim()&&typeof saved.country==='string'&&saved.country.trim()){
   prayerLocation={city:saved.city.trim(),country:saved.country.trim(),countryCode:saved.countryCode||'',method:Number(saved.method)||3};
   $('prayerCity').value=prayerLocation.city;$('prayerCountry').value=prayerLocation.country;
   return true;
  }
 }catch(error){}
 return false;
}
let qiblaBearing = null;
let compassHeading = null;
let compassListening = false;

function renderQiblaCompass() {
 const needle=$('qiblaNeedle');
 const face=$('qiblaCompassFace');
 if(!needle||qiblaBearing===null)return;
 const status=$('qiblaCompassStatus');
 // Rotate the compass face with the phone so its cardinal marks show
 // geographic directions relative to the device. The needle keeps the
 // absolute Qibla bearing; the parent's rotation makes it screen-relative.
 needle.style.transform='rotate('+qiblaBearing+'deg)';
 if(face)face.style.transform='rotate('+(compassHeading===null?0:-compassHeading)+'deg)';
 if(compassHeading===null){
  if(status)status.textContent='اتجاه القبلة محسوب؛ فعّل مستشعر الهاتف لتدوير وجه البوصلة مع اتجاهك.';
  return;
 }
 const delta=((qiblaBearing-compassHeading+540)%360)-180;
 if(!status)return;
 const deviation=Math.round(Math.abs(delta));
 if(Math.abs(delta)<=6){
  status.textContent='✓ أنت الآن تواجه اتجاه القبلة. أحسنت!';
  status.dataset.alignment='aligned';
 }else if(delta>0){
  status.textContent='لف يمينًا ' + deviation + '° لتواجه القبلة.';
  status.dataset.alignment='adjust';
 }else{
  status.textContent='لف يسارًا ' + deviation + '° لتواجه القبلة.';
  status.dataset.alignment='adjust';
 }
}

function handleAbsoluteCompass(event) {
 let heading=null;
 // iOS Safari exposes a north-referenced heading through this property.
 if(typeof event.webkitCompassHeading==='number'&&Number.isFinite(event.webkitCompassHeading)){
  heading=event.webkitCompassHeading;
 // The dedicated deviceorientationabsolute event is itself north-referenced
 // in browsers that implement it, even if the absolute flag is omitted.
 }else if((event.type==='deviceorientationabsolute'||event.absolute===true)&&typeof event.alpha==='number'&&Number.isFinite(event.alpha)){
  heading=(360-event.alpha+360)%360;
 }
 if(heading===null)return;
 compassHeading=heading;
 renderQiblaCompass();
}

async function enableQiblaCompass() {
 const status=$('qiblaCompassStatus');
 const button=$('qiblaCompassEnable');
 if(compassListening){status.textContent='مستشعر اتجاه الهاتف مفعّل بالفعل.';return;}
 try{
  if(typeof DeviceOrientationEvent==='undefined'){
   status.textContent='هذا الجهاز أو المتصفح لا يدعم مستشعر الاتجاه؛ السهم يعرض اتجاه القبلة الثابت.';
   return;
  }
  if(typeof DeviceOrientationEvent.requestPermission==='function'){
   const permission=await DeviceOrientationEvent.requestPermission();
   if(permission!=='granted'){status.textContent='لم يتم السماح باستخدام مستشعر الاتجاه. سيظل اتجاه القبلة الثابت ظاهرًا.';return;}
  }
  window.addEventListener('deviceorientationabsolute',handleAbsoluteCompass,true);
  window.addEventListener('deviceorientation',handleAbsoluteCompass,true);
  compassListening=true;
  status.textContent='في انتظار قراءة مستشعر اتجاه الهاتف…';
  button.textContent='إعادة تفعيل بوصلة الهاتف';
 }catch(error){
  status.textContent='تعذر تشغيل مستشعر الهاتف؛ يمكنك الاعتماد على زاوية القبلة الثابتة.';
 }
}

$('qiblaCompassEnable')?.addEventListener('click',enableQiblaCompass);

async function fetchPrayerDay(city,country,method,date){
 const url='https://api.aladhan.com/v1/timingsByCity/'+date+'?city='+encodeURIComponent(city)+'&country='+encodeURIComponent(country)+'&method='+method;
 const response=await fetch(url);if(!response.ok)throw new Error('Prayer API unavailable');
 const payload=await response.json();if(payload.code!==200||!payload.data?.timings)throw new Error('No prayer data');
 return payload.data;
}
async function loadPrayerTimes(){
 const city=$('prayerCity')?.value.trim(),country=$('prayerCountry')?.value.trim();
 if(!city||!country){setPrayerStatus('اكتب اسم المدينة والدولة لعرض المواقيت.');return;}
 prayerLocation.city=city;prayerLocation.country=country;savePrayerLocation();
 setPrayerStatus('جارٍ تحديث المواقيت…');
 try{
  const method=prayerLocation.method||3;
  let data=await fetchPrayerDay(city,country,method,apiDateInTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC'));
  const tz=data.meta?.timezone||Intl.DateTimeFormat().resolvedOptions().timeZone||'UTC';
  const targetDate=apiDateInTimezone(tz);
  if(data.date?.gregorian?.date!==targetDate)data=await fetchPrayerDay(city,country,method,targetDate);
  renderPrayerTimes(data.timings);
  const scheduleFor=(dayData,apiDate)=>['Fajr','Dhuhr','Asr','Maghrib','Isha'].map(key=>({name:prayerNames[key],date:zonedPrayerDate(apiDate,dayData.timings[key],tz)}));
  const todayApiDate=data.date?.gregorian?.date||targetDate;
  const today=scheduleFor(data,todayApiDate);
  prayerSchedule=today.filter(p=>p.date>new Date());
   schedulePrayerNotification();
  if(!prayerSchedule.length){
   const tomorrowDate=apiDateInTimezone(tz,1);
   const tomorrow=await fetchPrayerDay(city,country,method,tomorrowDate);
   prayerSchedule=scheduleFor(tomorrow,tomorrowDate).filter(p=>p.name==='الفجر');
  }
  updatePrayerCountdown();if(prayerCountdownTimer)clearInterval(prayerCountdownTimer);prayerCountdownTimer=setInterval(updatePrayerCountdown,1000);
  setPrayerStatus('المواقيت حسب: '+city+'، '+country+' · '+tz+' — طريقة الحساب رقم '+method+'.');
  if(data.meta?.latitude&&data.meta?.longitude){
   const q=await fetch('https://api.aladhan.com/v1/qibla/'+data.meta.latitude+'/'+data.meta.longitude);
   const qd=await q.json();if(qd.code===200&&qd.data?.direction!==undefined){qiblaBearing=Number(qd.data.direction);$('qiblaDirection').textContent=qiblaBearing.toFixed(1)+'° من الشمال';renderQiblaCompass();}
   $('qiblaNote').textContent='زاوية القبلة من الشمال وفق إحداثيات '+city+'.';
  }
 }catch(error){setPrayerStatus('تعذر تحميل المواقيت الآن. تحقق من اسم المدينة والدولة أو حاول مرة أخرى.');$('prayerTimes').textContent='لم تصل بيانات مواقيت الصلاة.';}
}
$('prayerRefresh')?.addEventListener('click',loadPrayerTimes);
async function detectVisitorPrayerLocation(){
 if(readPrayerLocation()){
  setPrayerStatus('تم استرجاع مدينتك المحفوظة: '+prayerLocation.city+'، '+prayerLocation.country+'.');
  await loadPrayerTimes();
  return;
 }
 try{
  const response=await fetch('https://ipapi.co/json/');if(!response.ok)throw new Error('Location lookup failed');
  const info=await response.json();
  const city=info.city||'',country=info.country_name||'',code=info.country_code||'';
  if(city)$('prayerCity').value=city;if(country)$('prayerCountry').value=country;
  prayerLocation.countryCode=code;prayerLocation.method=prayerMethodByCountry[code]||3;
  if(city&&country)await loadPrayerTimes();else setPrayerStatus('لم نتمكن من تحديد المدينة تلقائياً؛ أدخل المدينة والدولة يدوياً.');
 }catch(error){setPrayerStatus('تعذر تحديد الموقع تلقائياً؛ اكتب المدينة والدولة لعرض المواقيت.');}
}
detectVisitorPrayerLocation();


// Installable app + offline core assets. Prayer APIs remain online-only.
if ('serviceWorker' in navigator && location.protocol === 'https:') {
 window.addEventListener('load', () => {
  navigator.serviceWorker.register('./sw.js').catch(() => {
   // The site remains fully usable online if service-worker registration is unavailable.
  });
 });
}


/* Single-section navigation: dashboard tiles open their own focused view. */
(function setupSectionNavigation() {
  const homeIds = ['home'];
  const viewIds = ['quran','hadith','adhkar','prayer','learn','library','good','about','search-section'];
  const homeReturn = document.getElementById('homeReturn');
  const allViews = viewIds.map(id => document.getElementById(id)).filter(Boolean);
  function showCurrentView() {
    const requested = (location.hash || '#home').slice(1);
    const activeId = requested === 'home' || requested === 'sections' ? 'home' :
      (viewIds.includes(requested) ? requested : 'home');
    allViews.forEach(section => {
      const active = section.id === activeId;
      section.hidden = !active;
      section.setAttribute('aria-hidden', String(!active));
    });
    const hero = document.querySelector('.hero');
    const dashboard = document.getElementById('sections');
    const isHome = activeId === 'home';
    if (hero) hero.hidden = !isHome;
    if (dashboard) dashboard.hidden = !isHome;
    if (homeReturn) homeReturn.hidden = isHome;
    document.body.classList.toggle('section-view-open', !isHome);
    const nav = document.getElementById('nav');
    if (nav) nav.classList.remove('open');
    window.scrollTo({top:0,behavior:'auto'});
  }
  window.addEventListener('hashchange', showCurrentView);
  showCurrentView();
})();
