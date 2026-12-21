const { FilePicker } = Capacitor.Plugins;
const { Filesystem } = Capacitor.Plugins;

let db;
let externalFolderUri = localStorage.getItem('external_folder_uri') || '';

const request = indexedDB.open('VideoVaultDB', 1);
request.onupgradeneeded = (e) => {
  db = e.target.result;
  db.createObjectStore('videos', { keyPath: 'id', autoIncrement: true });
};
request.onsuccess = (e) => {
  db = e.target.result;
  updateUI();
};

function updateUI() {
  const status = document.getElementById('folderStatus');
  status.innerText = externalFolderUri ? 'المجلد الخارجي متصل وجاهز ✅' : 'اضغط الزر الأزرق لاختيار كرت الذاكرة أولاً';
  
  if (!db) return;
  const tx = db.transaction('videos', 'readonly');
  const store = tx.objectStore('videos');
  const getAll = store.getAll();

  getAll.onsuccess = () => {
    const videos = getAll.result;
    const list = document.getElementById('videoList');
    list.innerHTML = `<p style="color:#00c853;">عدد الفيديوهات المحفوظة: ${videos.length}</p>`;
    videos.forEach((vid) => {
      const div = document.createElement('div');
      div.className = 'video-item';
      div.innerHTML = `<span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:200px;">${vid.name}</span> 
                       <button style="width:auto;padding:8px 14px;margin:0;" onclick="playVideo('${vid.uri}')">تشغيل</button>`;
      list.appendChild(div);
    });
  };
}

async function selectExternalFolder() {
  try {
    const result = await FilePicker.pickDirectory();
    if (result && result.path) {
      externalFolderUri = result.path;
      localStorage.setItem('external_folder_uri', externalFolderUri);
      updateUI();
    }
  } catch (e) {
    alert('تم إلغاء اختيار المجلد');
  }
}

async function pickAndMoveVideo() {
  if (!externalFolderUri) {
    alert('اختر مجلد كرت الذاكرة (SD Card / OTG) أولاً!');
    return;
  }
  try {
    const result = await FilePicker.pickVideos({ multiple: true });
    if (result.files && result.files.length > 0) {
      document.getElementById('folderStatus').innerText = 'جاري نقل الفيديوهات... يرجى الانتظار ⏳';
      
      for (const file of result.files) {
        const fileName = 'VID_' + Date.now() + '_' + file.name;
        const destPath = externalFolderUri + '/' + fileName;

        await Filesystem.copy({
          from: file.path,
          to: destPath
        });

        await saveToDB({ name: file.name, uri: destPath });
      }
      updateUI();
      alert('تم حفظ جميع الفيديوهات بنجاح في الذاكرة الخارجية!');
    }
  } catch (e) {
    alert('خطأ أثناء النقل: ' + e.message);
  }
}

function saveToDB(videoObj) {
  return new Promise((resolve) => {
    const tx = db.transaction('videos', 'readwrite');
    tx.objectStore('videos').add(videoObj);
    tx.oncomplete = () => resolve();
  });
}

function playVideo(uri) {
  const player = document.getElementById('player');
  player.src = Capacitor.convertFileSrc(uri);
  player.style.display = 'block';
  player.play();
}
