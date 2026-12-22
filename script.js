document.addEventListener('DOMContentLoaded', () => {
    // Input Elements
    const addFileInput = document.getElementById('mediaAddFiles');
    const fileInput = document.getElementById('mediaFiles');
    const addMediaBtn = document.getElementById('addMediaBtn');
    const replaceMediaBtn = document.getElementById('replaceMediaBtn');
    const durationInput = document.getElementById('photoDuration');
    const audioInput = document.getElementById('audioFiles');
    const bgInput = document.getElementById('bgFile');
    const muteCheckbox = document.getElementById('muteVideo');
    const enableEdcCheckbox = document.getElementById('enableEdcNotif');
    const autoPrintCheckbox = document.getElementById('autoPrintReceipt');
    const startBtn = document.getElementById('startBtn');
    const resetBtn = document.getElementById('resetBtn');

    // Status Text & Queue UI
    const mediaStatus = document.getElementById('mediaStatus');
    const botSyncStatus = document.getElementById('botSyncStatus');
    const mediaQueuePanel = document.getElementById('mediaQueuePanel');
    const mediaQueueCount = document.getElementById('mediaQueueCount');
    const toggleMediaListBtn = document.getElementById('toggleMediaListBtn');
    const mediaQueueList = document.getElementById('mediaQueueList');
    const liveSyncToast = document.getElementById('liveSyncToast');
    const audioStatus = document.getElementById('audioStatus');
    const bgStatus = document.getElementById('bgStatus');

    // UI Elements
    const setupPanel = document.getElementById('setupPanel');
    const slideshowArea = document.getElementById('slideshowArea');
    const imageDisplay = document.getElementById('imageDisplay');
    const videoDisplay = document.getElementById('videoDisplay');

    // Background Elements
    const bgLeftContainer = document.getElementById('bgLeftContainer');
    const bgRightContainer = document.getElementById('bgRightContainer');
    const bgLeftImg = document.getElementById('bgLeftImg');
    const bgRightImg = document.getElementById('bgRightImg');
    const bgLeftVid = document.getElementById('bgLeftVid');
    const bgRightVid = document.getElementById('bgRightVid');

    // Controls
    const closeBtn = document.getElementById('closeBtn');
    const pauseBtn = document.getElementById('pauseBtn');
    const prevBtn = document.getElementById('prevBtn');
    const nextBtn = document.getElementById('nextBtn');

    // State Variables
    let manualMediaFiles = [];
    let botMediaItems = [];
    let dismissedBotIds = new Set();
    let prioritySlideQueue = [];
    let isMediaListExpanded = false;
    let activeMediaObjectUrl = null;
    let liveSyncToastTimer = null;

    let audioFilesList = [];
    let customBgFile = null;
    let currentIndex = 0;
    let currentAudioIndex = 0;
    let timer = null;
    let wakeLock = null;
    let isPaused = false;
    let bgAudio = new Audio();

    // ==========================================
    // MEDIA NORMALIZATION & QUEUE HELPERS
    // ==========================================
    function makeManualEntry(blob, name, mime, size, idx = 0) {
        return {
            id: `man_${Date.now().toString(36)}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
            source: 'manual',
            name: String(name || `Media_${idx + 1}`),
            type: String(mime || (blob && blob.type) || 'image/jpeg').toLowerCase(),
            size: Number(size || (blob && blob.size) || 0),
            blob,
            createdAtMs: Date.now()
        };
    }

    function resolveItemBlob(item) {
        if (!item) return null;
        if (item instanceof Blob) return item;
        if (item.blob instanceof Blob) return item.blob;
        return null;
    }

    function resolveItemMime(item) {
        if (!item) return 'image/jpeg';
        const m = item.type || (item.blob && item.blob.type) || '';
        return String(m || 'image/jpeg').toLowerCase();
    }

    function resolveItemName(item, idx = 0) {
        if (!item) return `Media #${idx + 1}`;
        return String(item.caption || item.name || item.fileName || `Media #${idx + 1}`);
    }

    function resolveItemSize(item) {
        if (!item) return 0;
        return Number(item.size || (item.blob && item.blob.size) || 0);
    }

    function resolveItemKey(item, idx = 0) {
        if (!item) return `idx:${idx}`;
        if (item.botId) return `bot:${item.botId}`;
        if (item.id) return `man:${item.id}`;
        return `man:${resolveItemName(item, idx)}:${resolveItemSize(item)}`;
    }

    function formatShortBytes(bytes) {
        if (!bytes || bytes <= 0) return '-';
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    }

    function sortBotItemsNewestFirst(items) {
        return [...items].sort((a, b) => {
            const timeDiff = Number(b?.createdAtMs || 0) - Number(a?.createdAtMs || 0);
            if (timeDiff !== 0) return timeDiff;
            return String(b?.botId || '').localeCompare(String(a?.botId || ''));
        });
    }

    function getCombinedPlaylist() {
        const list = [];
        for (const item of botMediaItems) {
            if (resolveItemBlob(item)) list.push(item);
        }
        for (const item of manualMediaFiles) {
            if (resolveItemBlob(item)) list.push(item);
        }
        return list;
    }

    function setBotSyncStatus(text, isOffline = false) {
        if (!botSyncStatus) return;
        botSyncStatus.textContent = text;
        botSyncStatus.classList.toggle('is-offline', Boolean(isOffline));
    }

    function showLiveSyncToast(text) {
        if (!liveSyncToast || !slideshowArea || slideshowArea.classList.contains('hidden')) return;
        liveSyncToast.textContent = text;
        liveSyncToast.classList.remove('hidden');
        if (liveSyncToastTimer) clearTimeout(liveSyncToastTimer);
        liveSyncToastTimer = setTimeout(() => {
            if (liveSyncToast) liveSyncToast.classList.add('hidden');
        }, 4200);
    }

    function renderMediaManagerUI() {
        const playlist = getCombinedPlaylist();
        const manualCount = manualMediaFiles.filter((x) => Boolean(resolveItemBlob(x))).length;
        const botCount = botMediaItems.filter((x) => Boolean(resolveItemBlob(x))).length;
        const total = playlist.length;

        if (startBtn) startBtn.disabled = (total === 0);

        if (mediaStatus) {
            mediaStatus.innerText = total > 0
                ? `✔️ Siap diputar: ${total} file (Manual: ${manualCount} | 🤖 Bot: ${botCount})`
                : '';
        }

        if (mediaQueuePanel && mediaQueueCount) {
            if (total === 0) {
                mediaQueuePanel.classList.add('hidden');
            } else {
                mediaQueuePanel.classList.remove('hidden');
                mediaQueueCount.textContent = `Daftar Slide (${total})`;
            }
        }

        if (!mediaQueueList || !isMediaListExpanded) return;
        mediaQueueList.innerHTML = '';

        const renderEntry = (item, idx, isBot) => {
            const row = document.createElement('div');
            row.className = 'media-queue-item';

            const icon = document.createElement('span');
            icon.className = 'media-queue-icon';
            icon.textContent = resolveItemMime(item).startsWith('video/') ? '🎬' : '🖼️';

            const info = document.createElement('div');
            info.className = 'media-queue-info';

            const nameEl = document.createElement('div');
            nameEl.className = 'media-queue-name';
            nameEl.textContent = resolveItemName(item, idx);

            const metaEl = document.createElement('div');
            metaEl.className = 'media-queue-meta';

            const badge = document.createElement('span');
            badge.className = `media-badge ${isBot ? 'bot' : 'manual'}`;
            badge.textContent = isBot ? '🤖 Bot Telegram' : '📁 Manual HP';

            const sizeSpan = document.createElement('span');
            sizeSpan.textContent = formatShortBytes(resolveItemSize(item));

            metaEl.appendChild(badge);
            metaEl.appendChild(sizeSpan);
            info.appendChild(nameEl);
            info.appendChild(metaEl);

            const delBtn = document.createElement('button');
            delBtn.type = 'button';
            delBtn.className = 'media-queue-del';
            delBtn.textContent = '×';
            delBtn.title = isBot ? 'Keluarkan dari HP (di Bot atur lewat /slides)' : 'Hapus slide ini';
            delBtn.addEventListener('click', () => {
                if (isBot && item.botId) {
                    botMediaItems = botMediaItems.filter((b) => b.botId !== item.botId);
                    dismissedBotIds.add(item.botId);
                    saveToDB('botMediaItems', botMediaItems);
                    saveToDB('dismissedBotIds', Array.from(dismissedBotIds));
                } else {
                    manualMediaFiles.splice(idx, 1);
                    saveToDB('mediaFiles', manualMediaFiles);
                }
                renderMediaManagerUI();
            });

            row.appendChild(icon);
            row.appendChild(info);
            row.appendChild(delBtn);
            mediaQueueList.appendChild(row);
        };

        botMediaItems.forEach((item, idx) => {
            if (resolveItemBlob(item)) renderEntry(item, idx, true);
        });
        manualMediaFiles.forEach((item, idx) => {
            if (resolveItemBlob(item)) renderEntry(item, idx, false);
        });
    }

    if (toggleMediaListBtn && mediaQueueList) {
        toggleMediaListBtn.addEventListener('click', () => {
            isMediaListExpanded = !isMediaListExpanded;
            mediaQueueList.classList.toggle('hidden', !isMediaListExpanded);
            toggleMediaListBtn.textContent = isMediaListExpanded ? '🙈 Tutup Daftar' : '👁️ Lihat / Atur';
            if (isMediaListExpanded) renderMediaManagerUI();
        });
    }

    if (addMediaBtn && addFileInput) {
        addMediaBtn.addEventListener('click', () => addFileInput.click());
    }
    if (replaceMediaBtn && fileInput) {
        replaceMediaBtn.addEventListener('click', () => fileInput.click());
    }

    // ==========================================
    // INDEXEDDB SETUP (AUTO-SAVE FITUR)
    // ==========================================
    const DB_NAME = 'RockySignageDB';
    const STORE_NAME = 'filesStore';
    let db;
    let resolveLoadSaved = null;
    const loadSavedPromise = new Promise((resolve) => {
        resolveLoadSaved = resolve;
    });

    const request = indexedDB.open(DB_NAME, 1);

    request.onupgradeneeded = (e) => {
        db = e.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
        }
    };

    request.onsuccess = (e) => {
        db = e.target.result;
        loadSavedData().finally(() => {
            if (resolveLoadSaved) resolveLoadSaved();
            drainAndroidSharedMedia();
        });
    };

    request.onerror = (e) => {
        console.error("Gagal buka IndexedDB", e);
        if (resolveLoadSaved) resolveLoadSaved();
    };

    function saveToDB(key, value) {
        if (!db) return;
        try {
            const tx = db.transaction(STORE_NAME, 'readwrite');
            tx.objectStore(STORE_NAME).put(value, key);
        } catch (err) {
            console.log("Gagal save ke DB:", err);
        }
    }

    function getFromDB(key) {
        return new Promise((resolve) => {
            if (!db) return resolve(null);
            try {
                const tx = db.transaction(STORE_NAME, 'readonly');
                const req = tx.objectStore(STORE_NAME).get(key);
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => resolve(null);
            } catch (err) {
                resolve(null);
            }
        });
    }

    async function loadSavedData() {
        try {
            const [savedMedia, savedBotMedia, savedDismissed, savedAudio, savedBg, savedDur, savedMute, savedEdc, savedAutoPrint] = await Promise.all([
                getFromDB('mediaFiles'),
                getFromDB('botMediaItems'),
                getFromDB('dismissedBotIds'),
                getFromDB('audioFiles'),
                getFromDB('bgFile'),
                getFromDB('duration'),
                getFromDB('mute'),
                getFromDB('enableEdcNotif'),
                getFromDB('autoPrintReceipt')
            ]);

            if (Array.isArray(savedMedia) && savedMedia.length > 0) {
                manualMediaFiles = savedMedia.filter((x) => Boolean(resolveItemBlob(x)));
            }
            if (Array.isArray(savedBotMedia) && savedBotMedia.length > 0) {
                botMediaItems = sortBotItemsNewestFirst(
                    savedBotMedia.filter((x) => Boolean(resolveItemBlob(x)))
                );
            }
            if (Array.isArray(savedDismissed)) {
                dismissedBotIds = new Set(savedDismissed.map(String));
            }
            renderMediaManagerUI();
            if (botMediaItems.length > 0) {
                setBotSyncStatus(`🤖 Bot Telegram: ${botMediaItems.length} media tersimpan offline (Menunggu cek server...)`, false);
            }

            if (savedAudio && savedAudio.length > 0) {
                audioFilesList = savedAudio;
                audioStatus.innerText = `✔️ Tersimpan: ${audioFilesList.length} lagu`;
            }

            if (savedBg) {
                if (savedBg && savedBg.buffer) {
                    customBgFile = new File([savedBg.buffer], savedBg.name || 'pengisi', { type: savedBg.type || '' });
                } else if (savedBg && savedBg.blob instanceof Blob) {
                    customBgFile = new File([savedBg.blob], savedBg.name || 'pengisi', { type: savedBg.type || savedBg.blob.type || '' });
                } else {
                    customBgFile = savedBg;
                }
                bgStatus.innerText = `✔️ Tersimpan: ${customBgFile.name || 'file pengisi'}`;
            }

            if (savedDur) durationInput.value = savedDur;
            if (savedMute !== null && savedMute !== undefined) muteCheckbox.checked = Boolean(savedMute);
            if (savedEdc !== null && savedEdc !== undefined && enableEdcCheckbox) {
                enableEdcCheckbox.checked = Boolean(savedEdc);
            }
            if (savedAutoPrint !== null && savedAutoPrint !== undefined && autoPrintCheckbox) {
                autoPrintCheckbox.checked = Boolean(savedAutoPrint);
            }
        } catch (err) {
            console.log("Error loading saved data", err);
        }
    }

    resetBtn.addEventListener('click', () => {
        if (confirm('Yakin mau hapus semua file tersimpan di memori HP? (Slide yang masih aktif di Bot Telegram akan disinkron ulang otomatis bila online.)')) {
            if (db) {
                const tx = db.transaction(STORE_NAME, 'readwrite');
                tx.objectStore(STORE_NAME).clear();
            }
            manualMediaFiles = [];
            botMediaItems = [];
            dismissedBotIds.clear();
            prioritySlideQueue = [];
            audioFilesList = [];
            customBgFile = null;

            mediaStatus.innerText = '';
            audioStatus.innerText = '';
            bgStatus.innerText = '';

            if (addFileInput) addFileInput.value = '';
            fileInput.value = '';
            audioInput.value = '';
            bgInput.value = '';
            renderMediaManagerUI();

            alert('Memori lokal bersih. Jika Bot Telegram punya slide aktif, akan otomatis disinkronkan lagi.');
            if (typeof syncBotDisplayMedia === 'function') {
                syncBotDisplayMedia(true);
            }
        }
    });

    // ==========================================
    // LISTENER INPUT FILE & SHARE -> SAVE KE DB
    // ==========================================
    if (addFileInput) {
        addFileInput.addEventListener('change', (e) => {
            const picked = Array.from(e.target.files || []);
            if (picked.length > 0) {
                const newItems = picked.map((f, i) => makeManualEntry(f, f.name, f.type, f.size, i));
                manualMediaFiles = [...manualMediaFiles, ...newItems];
                saveToDB('mediaFiles', manualMediaFiles);
                renderMediaManagerUI();
                addFileInput.value = '';
            }
        });
    }

    fileInput.addEventListener('change', (e) => {
        const picked = Array.from(e.target.files || []);
        if (picked.length > 0) {
            manualMediaFiles = picked.map((f, i) => makeManualEntry(f, f.name, f.type, f.size, i));
            saveToDB('mediaFiles', manualMediaFiles);
            renderMediaManagerUI();
            fileInput.value = '';
        }
    });

    audioInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            audioFilesList = Array.from(e.target.files);
            saveToDB('audioFiles', audioFilesList);
            audioStatus.innerText = `✔️ Terpilih: ${audioFilesList.length} lagu`;
        }
    });

    bgInput.addEventListener('change', async (e) => {
        if (e.target.files.length > 0) {
            customBgFile = e.target.files[0];
            bgStatus.innerText = `✔️ Terpilih: ${customBgFile.name}`;
            try {
                const buffer = await customBgFile.arrayBuffer();
                saveToDB('bgFile', { buffer, name: customBgFile.name, type: customBgFile.type });
            } catch (err) {
                console.log('Gagal simpan pengisi:', err);
            }
        }
    });

    let shareDrainInFlight = false;
    async function drainAndroidSharedMedia() {
        if (shareDrainInFlight) return;
        shareDrainInFlight = true;
        try {
            await loadSavedPromise;
            const bridge = getAndroidBridge();
            if (!bridge || typeof bridge.getPendingSharedMediaJson !== 'function') return;
            const rawJson = bridge.getPendingSharedMediaJson();
            if (!rawJson || rawJson === '[]') return;
            let items = [];
            try {
                items = JSON.parse(rawJson);
            } catch (_) {
                items = [];
            }
            if (!Array.isArray(items) || items.length === 0) return;

            let importedCount = 0;
            for (let i = 0; i < items.length; i++) {
                const item = items[i];
                if (!item || !item.id || !item.localFileName) continue;
                try {
                    const res = await fetch(`__shared_inbox/${encodeURIComponent(item.localFileName)}`, { cache: 'no-store' });
                    if (!res.ok) continue;
                    const blob = await res.blob();
                    if (!blob || blob.size <= 0) continue;
                    const entry = makeManualEntry(blob, item.fileName || item.localFileName, item.mimeType || blob.type, blob.size, i);
                    entry.id = `share_${item.id}`;
                    manualMediaFiles.push(entry);
                    importedCount++;
                    if (!slideshowArea.classList.contains('hidden')) {
                        prioritySlideQueue.push(resolveItemKey(entry));
                    }
                    if (typeof bridge.consumeSharedMedia === 'function') {
                        bridge.consumeSharedMedia(String(item.id));
                    }
                } catch (err) {
                    console.warn('[DeX Display] Gagal impor file share:', err);
                }
            }

            if (importedCount > 0) {
                saveToDB('mediaFiles', manualMediaFiles);
                renderMediaManagerUI();
                showLiveSyncToast(`📥 ${importedCount} media Share ditambahkan ke slideshow`);
            }
        } finally {
            shareDrainInFlight = false;
        }
    }

    window.onAndroidSharedMediaQueued = () => {
        drainAndroidSharedMedia();
    };

    durationInput.addEventListener('change', () => saveToDB('duration', durationInput.value));
    muteCheckbox.addEventListener('change', () => saveToDB('mute', muteCheckbox.checked));
    if (enableEdcCheckbox) {
        enableEdcCheckbox.addEventListener('change', () => saveToDB('enableEdcNotif', enableEdcCheckbox.checked));
    }
    if (autoPrintCheckbox) {
        autoPrintCheckbox.addEventListener('change', () => saveToDB('autoPrintReceipt', autoPrintCheckbox.checked));
    }

    // ==========================================
    // HISTORY API: MENCEGAH TOMBOL BACK KELUAR APLIKASI
    // ==========================================
    window.addEventListener('popstate', () => {
        if (!slideshowArea.classList.contains('hidden')) {
            stopSlideshow(false);
        }
    });

    // ==========================================
    // LOGIKA SLIDESHOW UTAMA
    // ==========================================
    startBtn.addEventListener('click', async () => {
        const playlist = getCombinedPlaylist();
        if (playlist.length === 0) return;

        history.pushState({ isSlideshow: true }, "", "#slideshow");

        try {
            if (document.activeElement && document.activeElement !== document.body && typeof document.activeElement.blur === 'function') {
                document.activeElement.blur();
            }
        } catch (_) {}

        setupPanel.classList.add('hidden');
        slideshowArea.classList.remove('hidden');
        slideshowArea.classList.remove('show-ui');
        window.__samdexSlideshowRunning = true;
        if (typeof refreshDailyTargetProgress === 'function') {
            refreshDailyTargetProgress(false);
        }

        try {
            if (document.documentElement.requestFullscreen) {
                await document.documentElement.requestFullscreen();
            }
        } catch (err) {
            console.log("Error requesting fullscreen:", err);
        }

        requestWakeLock();
        setAndroidSwipeRefresh(false);

        if (customBgFile) {
            const bgUrl = URL.createObjectURL(customBgFile);
            const bgName = String(customBgFile.name || '').toLowerCase();
            const bgType = String(customBgFile.type || '');
            const isVideo = bgType.startsWith('video/') || /\.(mp4|webm|mov|mkv|3gp)$/.test(bgName) || (!bgType && !/\.(jpg|jpeg|png|gif|webp)$/.test(bgName));

            bgLeftContainer.classList.remove('hidden');
            bgRightContainer.classList.remove('hidden');

            if (isVideo) {
                bgLeftImg.classList.add('hidden');
                bgRightImg.classList.add('hidden');

                bgLeftVid.src = bgUrl;
                bgRightVid.src = bgUrl;
                bgLeftVid.classList.remove('hidden');
                bgRightVid.classList.remove('hidden');

                [bgLeftVid, bgRightVid].forEach((v) => {
                    v.muted = true;
                    v.loop = true;
                    v.playsInline = true;
                    v.preload = 'auto';
                    const tryPlay = () => v.play().catch(err => console.log("Bg play block:", err));
                    v.oncanplay = tryPlay;
                    v.load();
                    tryPlay();
                });
            } else {
                bgLeftVid.classList.add('hidden');
                bgRightVid.classList.add('hidden');

                bgLeftImg.src = bgUrl;
                bgRightImg.src = bgUrl;
                bgLeftImg.classList.remove('hidden');
                bgRightImg.classList.remove('hidden');
            }
        }

        currentIndex = 0;
        currentAudioIndex = 0;
        isPaused = false;
        pauseBtn.innerText = '⏸ Pause';

        playMedia();

        if (audioFilesList.length > 0) {
            playBackgroundMusic();
        }
    });

    slideshowArea.addEventListener('click', (e) => {
        if (e.target.tagName === 'BUTTON' || (e.target.closest && e.target.closest('#dailyTargetBar'))) return;
        slideshowArea.classList.toggle('show-ui');
    });

    pauseBtn.addEventListener('click', () => {
        const playlist = getCombinedPlaylist();
        if (playlist.length === 0) return;
        isPaused = !isPaused;

        const safeIdx = ((currentIndex % playlist.length) + playlist.length) % playlist.length;
        const item = playlist[safeIdx];
        const isVideo = resolveItemMime(item).startsWith('video/');

        if (isPaused) {
            pauseBtn.innerText = '▶️ Play';

            if (audioFilesList.length > 0) bgAudio.pause();
            if (customBgFile && (String(customBgFile.type || '').startsWith('video/') || /\.(mp4|webm|mov|mkv|3gp)$/i.test(String(customBgFile.name || '')))) {
                bgLeftVid.pause();
                bgRightVid.pause();
            }

            if (isVideo) {
                videoDisplay.pause();
            } else {
                if (timer) clearTimeout(timer);
            }
        } else {
            pauseBtn.innerText = '⏸ Pause';

            if (audioFilesList.length > 0) bgAudio.play();
            if (customBgFile && (String(customBgFile.type || '').startsWith('video/') || /\.(mp4|webm|mov|mkv|3gp)$/i.test(String(customBgFile.name || '')))) {
                bgLeftVid.play();
                bgRightVid.play();
            }

            if (isVideo) {
                videoDisplay.play();
            } else {
                const durationSecs = parseInt(durationInput.value) || 5;
                timer = setTimeout(nextMedia, durationSecs * 1000);
            }
        }
    });

    closeBtn.addEventListener('click', () => {
        stopSlideshow(true);
    });

    prevBtn.addEventListener('click', prevMedia);
    nextBtn.addEventListener('click', nextMedia);

    let ramadhanUsbScanBuffer = '';
    let ramadhanUsbLastKeyMs = 0;
    let ramadhanUsbFlushTimer = null;

    function clearRamadhanUsbFlushTimer() {
        if (ramadhanUsbFlushTimer) {
            clearTimeout(ramadhanUsbFlushTimer);
            ramadhanUsbFlushTimer = null;
        }
    }

    function extractRamadhanHidChar(e) {
        if (!e || e.ctrlKey || e.metaKey || e.altKey) return '';
        const key = String(e.key || '');
        const code = String(e.code || '');
        const kc = Number(e.keyCode || e.which || 0);

        if (key === 'Enter' || key === 'Tab' || code === 'Enter' || code === 'NumpadEnter' || code === 'Tab' || kc === 13 || kc === 9) {
            return '__ENTER__';
        }
        if (key.length === 1) {
            return key;
        }
        if (/^Key[A-Z]$/.test(code)) {
            const ch = code.slice(3);
            return e.shiftKey ? ch : ch.toLowerCase();
        }
        if (/^Digit[0-9]$/.test(code)) {
            return e.shiftKey ? '' : code.slice(5);
        }
        if (/^Numpad[0-9]$/.test(code)) {
            return code.slice(6);
        }
        if (code === 'Semicolon' || kc === 186 || kc === 59) {
            return e.shiftKey ? ':' : ';';
        }
        if (code === 'Minus' || code === 'NumpadSubtract' || kc === 189 || kc === 109) {
            return e.shiftKey ? '_' : '-';
        }
        if (kc >= 65 && kc <= 90) {
            const ch = String.fromCharCode(kc);
            return e.shiftKey ? ch : ch.toLowerCase();
        }
        if (kc >= 48 && kc <= 57 && !e.shiftKey) {
            return String.fromCharCode(kc);
        }
        if (kc >= 96 && kc <= 105) {
            return String(kc - 96);
        }
        return '';
    }

    function tryFlushRamadhanUsbBuffer(candidateRaw) {
        clearRamadhanUsbFlushTimer();
        const candidate = String(candidateRaw || '').trim();
        const qrCode = normalizeScannedRamadhanQr(candidate);
        if (qrCode) {
            ramadhanUsbScanBuffer = '';
            handleScannedRamadhanQr(qrCode);
            return true;
        }
        return false;
    }

    window.addEventListener('keydown', (e) => {
        const activeTag = document.activeElement && document.activeElement.tagName
            ? document.activeElement.tagName.toUpperCase()
            : '';
        const isRamadhanInput = document.activeElement && document.activeElement.id === 'ramadhanScannerInput';
        const isSlideshowOpen = slideshowArea && !slideshowArea.classList.contains('hidden');
        const inOtherInput = !isSlideshowOpen && (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') && !isRamadhanInput;

        if (!inOtherInput) {
            const hidChar = extractRamadhanHidChar(e);
            const nowMs = Date.now();
            if (nowMs - ramadhanUsbLastKeyMs > 1200) {
                ramadhanUsbScanBuffer = '';
                clearRamadhanUsbFlushTimer();
            }
            if (hidChar === '__ENTER__' && !isRamadhanInput) {
                const candidate = String(ramadhanUsbScanBuffer || '').trim();
                ramadhanUsbScanBuffer = '';
                clearRamadhanUsbFlushTimer();
                if (/rmd1[:;]/i.test(candidate)) {
                    e.preventDefault();
                    e.stopPropagation();
                    handleScannedRamadhanQr(candidate);
                    return;
                }
            } else if (hidChar && hidChar.length === 1 && !isRamadhanInput) {
                if (/[a-zA-Z0-9:;_-]/.test(hidChar)) {
                    ramadhanUsbScanBuffer += hidChar;
                    ramadhanUsbLastKeyMs = nowMs;
                    if (ramadhanUsbScanBuffer.length > 160) {
                        ramadhanUsbScanBuffer = ramadhanUsbScanBuffer.slice(-160);
                    }
                    const rmdPos = ramadhanUsbScanBuffer.search(/rmd1[:;]/i);
                    if (rmdPos > 0) {
                        ramadhanUsbScanBuffer = ramadhanUsbScanBuffer.slice(rmdPos);
                    }
                    clearRamadhanUsbFlushTimer();
                    if (/^rmd1[:;][a-zA-Z0-9_-]{6,64}[:;][a-fA-F0-9]{16,64}$/i.test(ramadhanUsbScanBuffer)) {
                        const snapshot = ramadhanUsbScanBuffer;
                        ramadhanUsbFlushTimer = setTimeout(() => {
                            if (ramadhanUsbScanBuffer === snapshot) {
                                tryFlushRamadhanUsbBuffer(snapshot);
                            }
                        }, 420);
                    }
                } else if (hidChar !== ' ') {
                    ramadhanUsbScanBuffer = '';
                    clearRamadhanUsbFlushTimer();
                }
            }
        }

        if (isSlideshowOpen) {
            if (e.key === 'ArrowRight') {
                nextMedia();
            } else if (e.key === 'ArrowLeft') {
                prevMedia();
            } else if (e.key === ' ' || e.key === 'Spacebar') {
                e.preventDefault();
                pauseBtn.click();
            } else if (e.key === 'Escape') {
                const weatherOverlay = document.getElementById('weatherAlertOverlay');
                if (weatherOverlay && !weatherOverlay.classList.contains('hidden')) {
                    closeWeatherAlertPopup();
                    return;
                }
                const qrisOverlay = document.getElementById('qrisSuccessOverlay');
                if (qrisOverlay && !qrisOverlay.classList.contains('hidden')) {
                    closeQrisSuccessPopup();
                    return;
                }
                stopSlideshow(true);
            }
        }
    }, true);

    document.addEventListener('fullscreenchange', () => {
        if (!document.fullscreenElement && !slideshowArea.classList.contains('hidden')) {
            stopSlideshow(true);
        }
    });

    function revokeActiveSlideUrl() {
        if (activeMediaObjectUrl) {
            try {
                URL.revokeObjectURL(activeMediaObjectUrl);
            } catch (_) {}
            activeMediaObjectUrl = null;
        }
    }

    function playMedia() {
        if (timer) clearTimeout(timer);
        const playlist = getCombinedPlaylist();
        if (playlist.length === 0) {
            stopSlideshow(true);
            return;
        }

        if (currentIndex >= playlist.length) {
            currentIndex = 0;
        } else if (currentIndex < 0) {
            currentIndex = playlist.length - 1;
        }

        const item = playlist[currentIndex];
        const blob = resolveItemBlob(item);
        if (!blob) {
            nextMedia();
            return;
        }
        const isVideo = resolveItemMime(item).startsWith('video/');
        const fileURL = URL.createObjectURL(blob);

        if (isVideo) {
            imageDisplay.classList.add('hidden');
            imageDisplay.src = '';
            revokeActiveSlideUrl();
            activeMediaObjectUrl = fileURL;

            videoDisplay.classList.remove('hidden');
            videoDisplay.src = fileURL;
            videoDisplay.muted = muteCheckbox.checked;

            if (!isPaused) {
                videoDisplay.play().catch(err => {
                    console.log("Video auto-play di-block:", err);
                    nextMedia();
                });
            }

            videoDisplay.onended = () => {
                nextMedia();
            };
        } else {
            videoDisplay.classList.add('hidden');
            videoDisplay.pause();
            videoDisplay.src = '';
            videoDisplay.removeAttribute('src');
            revokeActiveSlideUrl();
            activeMediaObjectUrl = fileURL;

            imageDisplay.classList.remove('hidden');
            imageDisplay.src = fileURL;

            if (!isPaused) {
                const durationSecs = parseInt(durationInput.value) || 5;
                timer = setTimeout(nextMedia, durationSecs * 1000);
            }
        }
    }

    function playBackgroundMusic() {
        if (audioFilesList.length === 0) return;

        if (currentAudioIndex >= audioFilesList.length) {
            currentAudioIndex = 0;
        }

        const file = audioFilesList[currentAudioIndex];
        bgAudio.src = URL.createObjectURL(file);

        if (!isPaused) {
            bgAudio.play().catch(err => {
                console.log("Audio autoplay diblokir browser:", err);
            });
        }

        bgAudio.onended = () => {
            currentAudioIndex++;
            playBackgroundMusic();
        };
    }

    function nextMedia() {
        const playlist = getCombinedPlaylist();
        if (playlist.length > 0 && prioritySlideQueue.length > 0) {
            while (prioritySlideQueue.length > 0) {
                const nextKey = prioritySlideQueue.shift();
                const foundIdx = playlist.findIndex((it, i) => resolveItemKey(it, i) === nextKey);
                if (foundIdx >= 0) {
                    currentIndex = foundIdx;
                    playMedia();
                    return;
                }
            }
        }
        currentIndex++;
        playMedia();
    }

    function prevMedia() {
        currentIndex--;
        playMedia();
    }

    function stopSlideshow(goBackInHistory = true) {
        if (timer) clearTimeout(timer);
        videoDisplay.pause();
        videoDisplay.src = '';
        imageDisplay.src = '';
        revokeActiveSlideUrl();

        bgAudio.pause();
        bgAudio.src = '';

        bgLeftVid.pause();
        bgRightVid.pause();
        bgLeftVid.src = '';
        bgRightVid.src = '';
        bgLeftVid.classList.add('hidden');
        bgRightVid.classList.add('hidden');

        bgLeftImg.src = '';
        bgRightImg.src = '';
        bgLeftImg.classList.add('hidden');
        bgRightImg.classList.add('hidden');

        bgLeftContainer.classList.add('hidden');
        bgRightContainer.classList.add('hidden');

        isPaused = false;
        pauseBtn.innerText = '⏸ Pause';

        slideshowArea.classList.add('hidden');
        setupPanel.classList.remove('hidden');
        slideshowArea.classList.remove('show-ui');
        window.__samdexSlideshowRunning = false;
        try {
            const bridge = getAndroidBridge();
            if (bridge && typeof bridge.applyPendingOtaIfReady === 'function') {
                bridge.applyPendingOtaIfReady();
            }
        } catch (e) {}

        if (document.fullscreenElement) {
            document.exitFullscreen().catch(err => console.log(err));
        }
        releaseWakeLock();
        setAndroidSwipeRefresh(true);

        if (goBackInHistory && window.location.hash === "#slideshow") {
            history.back();
        }
    }

    function getAndroidBridge() {
        if (window.RockyAndroid) return window.RockyAndroid;
        if (window.Android) return window.Android;
        return null;
    }

    function setAndroidKeepScreenOn(keepOn) {
        try {
            const bridge = getAndroidBridge();
            if (bridge && typeof bridge.setKeepScreenOn === 'function') {
                bridge.setKeepScreenOn(Boolean(keepOn));
            }
        } catch (e) {}
    }

    function setAndroidSwipeRefresh(enabled) {
        try {
            const bridge = getAndroidBridge();
            if (bridge && typeof bridge.setSwipeRefreshEnabled === 'function') {
                bridge.setSwipeRefreshEnabled(Boolean(enabled));
            }
        } catch (e) {}
    }

    async function requestWakeLock() {
        setAndroidKeepScreenOn(true);
        try {
            if ('wakeLock' in navigator) {
                wakeLock = await navigator.wakeLock.request('screen');
                wakeLock.addEventListener('release', () => {
                    console.log('Wake Lock lepas');
                });
            }
        } catch (err) {
            console.error(`Wake Lock error: ${err.name}, ${err.message}`);
        }
    }

    function releaseWakeLock() {
        if (wakeLock !== null) {
            wakeLock.release().then(() => { wakeLock = null; }).catch(() => { wakeLock = null; });
        }
    }

    document.addEventListener('visibilitychange', async () => {
        if (document.visibilityState === 'visible') {
            setAndroidKeepScreenOn(true);
            refreshPrinterStatusBadge();
            drainAndroidSharedMedia();
            syncBotDisplayMedia(false);
            if (!slideshowArea.classList.contains('hidden')) {
                requestWakeLock();
                setAndroidSwipeRefresh(false);
            }
        }
    });

    // ==========================================
    // TRIPLE CLICK EXIT (MENCEGAH TERJEBAK DI DEX)
    // ==========================================
    let clickCount = 0;
    let clickTimer = null;
    
    document.addEventListener('click', () => {
        clickCount++;
        if (clickCount === 1) {
            clickTimer = setTimeout(() => {
                clickCount = 0;
            }, 600); // Batas waktu 600ms buat 3 klik
        } else if (clickCount >= 3) {
            clearTimeout(clickTimer);
            clickCount = 0;
            
            // Panggil fungsi Java untuk keluar dari aplikasi
            if (window.RockyAndroid && typeof window.RockyAndroid.exitApp === 'function') {
                window.RockyAndroid.exitApp();
            } else if (window.Android && typeof window.Android.exitApp === 'function') {
                window.Android.exitApp();
            } else {
                alert("Triple click: Aplikasi akan ditutup (Hanya aktif di Android murni).");
            }
        }
    });

    // ==========================================
    // KONEKSI REALTIME SUPABASE & AUTO-PRINT STRUK
    // ==========================================
    const SUPABASE_URL = "https://ismjupxoiywttkrekmfg.supabase.co";
    const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlzbWp1cHhvaXl3dHRrcmVrbWZnIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzkyNzc4MDEsImV4cCI6MjA5NDg1MzgwMX0.WVwqEdkPQ_x9NWR8QXTm85mIAvN8d9V2FaMJ2NiAMC0";
    const CLEVER_MEDIA_PROXY_BASE = "https://myxrvipyodadnldtomzs.supabase.co/functions/v1/clever-responder";
    const ROCKY_EDGE_FUNCTION_BASE = "https://ulxirpihvpgcgmkontnp.supabase.co/functions/v1/rocky-notif";
    const DEFAULT_STORE_NAME = "Rocky Hijab";
    const STAFF_DAILY_NOTE_DOC_ID = "__staff_daily_home_note";
    const SAMDEX_SYNC_DOC_ID = "__samdex_display_sync";
    const SAMDEX_SLIDE_PREFIX = "__samdex_slide_";
    const ADMIN_DAILY_TARGET_DEFAULT = 2500000;
    const ADMIN_STATUS_DURATION_MS = 30000;
    const ADMIN_STATUS_SOUND_MS = 10000;
    const PAID_QRIS_STATUSES = new Set(['settlement', 'capture', 'paid', 'success', 'lunas']);
    const DEFAULT_RECEIPT_TEXT_SETTINGS = {
        storeName: 'ROCKY HIJAB',
        storeSubtext: '',
        dailyTitle: 'TRANSAKSI HARI INI',
        dateLabel: 'Tanggal',
        cashierLabel: 'Kasir',
        productLabel: 'Produk',
        totalLabel: 'Total',
        countLabel: 'Jumlah',
        footerText: 'Terima kasih',
        bottomFeedLines: 6
    };

    const appStartedAtMs = Date.now();
    window.__samdexSlideshowRunning = false;
    let supabaseClient = null;
    let shownPaymentKeys = new Set();
    let shownAdminStatusKeys = new Set();
    let baselineAdminStatusUpdatedAtMs = 0;
    let printedReceiptKeys = new Set();
    let pendingDigitalQrisPrints = new Map();
    let receiptSettingsState = { ...DEFAULT_RECEIPT_TEXT_SETTINGS };
    let currentStoreName = DEFAULT_STORE_NAME;
    let qrisOverlayTimer = null;
    let qrisProgressInterval = null;
    let qrisVoiceTimer = null;
    let adminStatusOverlayTimer = null;
    let adminStatusProgressInterval = null;
    let adminStatusSoundTimer = null;
    const WEATHER_ALERT_DURATION_MS = 60 * 1000;
    const WEATHER_ALERT_POLL_MS = 5 * 60 * 1000;
    const WEATHER_ALERT_COOLDOWN_MS = 2 * 60 * 60 * 1000;
    const WEATHER_ALERT_STORAGE_KEY = 'samdex_weather_alert_last_v1';
    let weatherAlertOverlayTimer = null;
    let weatherAlertProgressInterval = null;
    let weatherAlertVoiceActive = false;
    let weatherAlertPrevBgVolume = null;
    let weatherAlertPollInFlight = false;
    let markasAudioFallbackEl = null;
    let cachedTargetSettingsRows = [];
    let cachedActiveTargetUsers = new Set();
    let cachedTargetMetaAtMs = 0;
    let targetRefreshTimer = null;
    let targetPollCycle = 0;
    let qrisSfxAudioElement = null;
    let wasPausedBeforePopup = false;
    let botSyncInFlight = false;
    let botSyncPendingAgain = false;
    let lastBotSyncRev = null;
    let realtimeChannelsReady = { broadcast: false, qrisDb: false, txDb: false, ppobDb: false, adminStatusDb: false, targetDb: false, samdexMediaDb: false };

    const realtimeStatusBadge = document.getElementById('realtimeStatusBadge');
    const printerStatusBadge = document.getElementById('printerStatusBadge');
    const qrisOverlay = document.getElementById('qrisSuccessOverlay');
    const qrisCloseBtn = document.getElementById('qrisDexCloseBtn');
    const adminStatusOverlay = document.getElementById('adminStatusOverlay');
    const adminStatusCloseBtn = document.getElementById('adminStatusCloseBtn');
    const weatherAlertOverlay = document.getElementById('weatherAlertOverlay');
    const weatherAlertCloseBtn = document.getElementById('weatherAlertCloseBtn');
    const testWeatherAlertBtn = document.getElementById('testWeatherAlertBtn');
    const dailyTargetBar = document.getElementById('dailyTargetBar');
    const dailyTargetFill = document.getElementById('dailyTargetFill');
    const dailyTargetPercent = document.getElementById('dailyTargetPercent');
    const testQrisBtn = document.getElementById('testQrisDexBtn');
    const testEdcBtn = document.getElementById('testEdcDexBtn');
    const checkPrinterBtn = document.getElementById('checkPrinterBtn');
    const testPrintBtn = document.getElementById('testPrintBtn');
    const testAdminStatusBtn = document.getElementById('testAdminStatusBtn');

    function setBadgeState(el, status, label) {
        if (!el) return;
        el.classList.remove('status-connecting', 'status-connected', 'status-error');
        el.classList.add(status);
        el.textContent = label;
    }

    function setRealtimeBadge(status, label) {
        setBadgeState(realtimeStatusBadge, status, label);
    }

    function refreshRealtimeBadgeSummary() {
        if (realtimeChannelsReady.broadcast || realtimeChannelsReady.qrisDb || realtimeChannelsReady.txDb || realtimeChannelsReady.ppobDb) {
            setRealtimeBadge('status-connected', '🟢 Realtime Terhubung ke Server Kasir & Admin');
        }
    }

    function refreshPrinterStatusBadge() {
        const bridge = getAndroidBridge();
        if (!bridge) {
            setBadgeState(printerStatusBadge, 'status-error', '🖨️ Mode Browser (Printer Bluetooth hanya aktif di APK Android)');
            return;
        }
        try {
            if (typeof bridge.getPrinterStatusJson === 'function') {
                const st = JSON.parse(bridge.getPrinterStatusJson() || '{}');
                if (st.ok) {
                    setBadgeState(printerStatusBadge, 'status-connected', `🖨️ Printer Siap: ${st.printerName || st.preferredName || 'Bluetooth'}`);
                } else if (!st.hasPermission) {
                    setBadgeState(printerStatusBadge, 'status-connecting', '🖨️ Izin Bluetooth belum aktif — klik Cek Printer');
                } else if (!st.bluetoothEnabled) {
                    setBadgeState(printerStatusBadge, 'status-error', '🖨️ Bluetooth HP mati — nyalakan untuk cetak otomatis');
                } else {
                    setBadgeState(printerStatusBadge, 'status-error', `🖨️ Printer ${st.preferredName || 'Bluetooth'} belum di-pairing di HP`);
                }
                return;
            }
            if (typeof bridge.isPrinterReady === 'function') {
                const ready = Boolean(bridge.isPrinterReady());
                setBadgeState(printerStatusBadge, ready ? 'status-connected' : 'status-error', ready ? '🖨️ Printer Bluetooth Siap' : '🖨️ Printer Bluetooth belum siap');
            }
        } catch (e) {
            setBadgeState(printerStatusBadge, 'status-error', '🖨️ Gagal membaca status printer');
        }
    }

    function isEdcNotifEnabled() {
        return !enableEdcCheckbox || enableEdcCheckbox.checked;
    }

    function isAutoPrintEnabled() {
        return !autoPrintCheckbox || autoPrintCheckbox.checked;
    }

    function cleanReceiptLine(value, fallback = '', max = 42) {
        const cleaned = String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
        return cleaned || fallback;
    }

    function cleanReceiptMultiline(value, fallback = '', maxLines = 4, maxEach = 42) {
        const lines = String(value ?? '')
            .split(/\r?\n/)
            .map((x) => x.replace(/\s+/g, ' ').trim().slice(0, maxEach))
            .filter(Boolean)
            .slice(0, maxLines);
        return lines.length ? lines.join('\n') : fallback;
    }

    function normalizeReceiptSettings(raw = {}) {
        const merged = { ...DEFAULT_RECEIPT_TEXT_SETTINGS, ...(raw || {}) };
        const feed = Math.round(Number(merged.bottomFeedLines ?? DEFAULT_RECEIPT_TEXT_SETTINGS.bottomFeedLines));
        return {
            storeName: cleanReceiptLine(merged.storeName, DEFAULT_RECEIPT_TEXT_SETTINGS.storeName, 42),
            storeSubtext: cleanReceiptMultiline(merged.storeSubtext, '', 3, 42),
            dailyTitle: cleanReceiptLine(merged.dailyTitle, DEFAULT_RECEIPT_TEXT_SETTINGS.dailyTitle, 42),
            dateLabel: cleanReceiptLine(merged.dateLabel, DEFAULT_RECEIPT_TEXT_SETTINGS.dateLabel, 12),
            cashierLabel: cleanReceiptLine(merged.cashierLabel, DEFAULT_RECEIPT_TEXT_SETTINGS.cashierLabel, 12),
            productLabel: cleanReceiptLine(merged.productLabel, DEFAULT_RECEIPT_TEXT_SETTINGS.productLabel, 12),
            totalLabel: cleanReceiptLine(merged.totalLabel, DEFAULT_RECEIPT_TEXT_SETTINGS.totalLabel, 12),
            countLabel: cleanReceiptLine(merged.countLabel, DEFAULT_RECEIPT_TEXT_SETTINGS.countLabel, 12),
            footerText: cleanReceiptMultiline(merged.footerText, DEFAULT_RECEIPT_TEXT_SETTINGS.footerText, 3, 42),
            bottomFeedLines: Math.max(0, Math.min(20, Number.isFinite(feed) ? feed : DEFAULT_RECEIPT_TEXT_SETTINGS.bottomFeedLines))
        };
    }

    function applyReceiptSettingsData(rawData) {
        receiptSettingsState = normalizeReceiptSettings(rawData);
        updateStoreThanksText(receiptSettingsState.storeName || DEFAULT_STORE_NAME);
    }

    function updateStoreThanksText(storeName) {
        const clean = String(storeName || '').trim() || DEFAULT_STORE_NAME;
        currentStoreName = clean;
        const thanksEl = document.getElementById('qrisDexThanks');
        if (thanksEl) {
            thanksEl.textContent = `Terima Kasih Telah Berbelanja di ${clean}`;
        }
    }

    function isPaidQrisStatus(status) {
        return PAID_QRIS_STATUSES.has(String(status || '').trim().toLowerCase());
    }

    function formatWibTime(input) {
        try {
            const dt = input ? new Date(input) : new Date();
            if (Number.isNaN(dt.getTime())) return '-';
            return dt.toLocaleTimeString('id-ID', {
                hour: '2-digit',
                minute: '2-digit',
                hour12: false,
                timeZone: 'Asia/Jakarta'
            }).replace('.', ':') + ' WIB';
        } catch (e) {
            return '-';
        }
    }

    function formatDateId(input) {
        try {
            if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}/.test(input)) {
                const [y, m, d] = input.slice(0, 10).split('-');
                return `${d}/${m}/${y}`;
            }
            const dt = input ? new Date(input) : new Date();
            if (Number.isNaN(dt.getTime())) return '-';
            return dt.toLocaleDateString('id-ID', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                timeZone: 'Asia/Jakarta'
            });
        } catch (e) {
            return '-';
        }
    }

    function formatRpNumber(n) {
        return new Intl.NumberFormat('id-ID').format(Math.round(Number(n || 0)));
    }

    // ==========================================
    // FORMAT STRUK IDENTIK ADMIN ONLY & STAFF
    // ==========================================
    function receiptLine() {
        return '-'.repeat(32);
    }

    function receiptLabel(label, width = 8) {
        const s = cleanReceiptLine(label, '-', 12);
        return `${s.length < width ? s.padEnd(width, ' ') : s} :`;
    }

    function receiptSummaryLine(label, value, indent = '') {
        return `${indent}${receiptLabel(label, 11)} ${String(value ?? '').trim()}`;
    }

    function receiptHeaderLines(s = receiptSettingsState) {
        const lines = [s.storeName];
        if (s.storeSubtext) {
            lines.push(...String(s.storeSubtext).split(/\n/).filter(Boolean));
        }
        return lines.join('\n');
    }

    function receiptFooterLines(s = receiptSettingsState) {
        return String(s.footerText || DEFAULT_RECEIPT_TEXT_SETTINGS.footerText)
            .split(/\n/)
            .filter(Boolean)
            .join('\n');
    }

    function receiptBottomFeed(s = receiptSettingsState) {
        return '\n'.repeat(Math.max(0, Math.min(20, Number(s.bottomFeedLines ?? 6))));
    }

    function receiptProductNumbered(note, indent = '') {
        const sep = receiptLine();
        const lines = String(note || 'Transaksi')
            .split(/\r?\n/)
            .map((x) => cleanReceiptLine(x, '', 32))
            .filter(Boolean);
        const finalLines = lines.length ? lines : ['Transaksi'];
        return finalLines.flatMap((line) => [`${indent}> ${line}`, `${indent}${sep}`]).join('\n');
    }

    function buildQrisReceiptText({ orderId, amount, note, cashierName, timeMs }) {
        const s = receiptSettingsState;
        const tanggal = `${formatDateId(timeMs || Date.now())} ${formatWibTime(timeMs || Date.now())}`;
        const kasir = cashierName || '-';
        const nominal = Number(amount || 0);
        const sep = receiptLine();
        const orderLine = orderId ? `${receiptSummaryLine('Order ID', String(orderId).slice(-20))}\n` : '';
        const cleanNote = String(note || '').trim();
        const noteLines = cleanNote && cleanNote !== '-'
            ? `Keterangan:\n${receiptProductNumbered(cleanNote)}\n\n`
            : '';

        return `${receiptHeaderLines(s)}
${sep}
      BUKTI PEMBAYARAN QRIS
${sep}
${receiptLabel(s.dateLabel)} ${tanggal}
${receiptLabel(s.cashierLabel)} ${kasir}
${receiptSummaryLine('Metode', 'QRIS')}
${receiptSummaryLine('Status', 'LUNAS')}
${orderLine}${sep}
${noteLines}${receiptSummaryLine('TOTAL', `Rp ${formatRpNumber(nominal)}`)}
${sep}
${receiptFooterLines(s)}${receiptBottomFeed(s)}
`;
    }

    function buildEdcReceiptText(tx) {
        const s = receiptSettingsState;
        const ts = Number(tx.paymentConfirmedAtMs || tx.settledAtMs || tx.createdAtMs || Date.now());
        const tanggal = `${formatDateId(tx.dateKey || ts)} ${formatWibTime(ts)}`;
        const kasir = tx.name || tx.cashier_name || tx.user || '-';
        const nominal = Number(tx.amount || 0);
        const pay = tx.paymentLabel || 'Transfer via EDC';
        const productLabel = cleanReceiptLine(s.productLabel || 'Produk', 'Produk', 12);

        return `${receiptHeaderLines(s)}
${receiptLine()}
${receiptLabel(s.dateLabel)} ${tanggal}
${receiptLabel(s.cashierLabel)} ${kasir}
${productLabel}:
${receiptProductNumbered(tx.note || 'Transaksi')}

${receiptSummaryLine('Total Bayar', `Rp ${formatRpNumber(nominal)}`)}
${receiptSummaryLine('Bayar', pay)}
${receiptLine()}
${receiptFooterLines(s)}${receiptBottomFeed(s)}
`;
    }

    function buildPpobReceiptText(tx) {
        const s = receiptSettingsState;
        const storeName = s.storeName || 'ROCKY HIJAB';
        const ts = tx.settledAtMs || tx.paymentConfirmedAtMs || tx.createdAtMs || tx.created_at || Date.now();
        const dateStr = `${formatDateId(tx.dateKey || tx.date_key || ts)} ${formatWibTime(ts)}`;
        const cashier = tx.cashier_name || tx.name || tx.user_id || tx.user || 'Kasir';
        const sep = receiptLine();
        const refId = tx.ref_id || tx.id || '-';
        const prodName = tx.product_name || tx.note || 'Produk Digital';
        const targetNo = tx.customer_no || '-';
        const skuOrNote = String(tx.buyer_sku_code || tx.note || prodName).toLowerCase();
        const isPln = skuOrNote.includes('pln');
        const stLabel = 'LUNAS / SUKSES';

        const ch = String(tx.paymentChannel || '').toLowerCase();
        const pm = String(tx.paymentMethod || tx.payment_method || '').toLowerCase();
        const payStr = String(
            ch === 'qris_barcode' || pm === 'qris_transfer'
                ? 'QRIS BARCODE'
                : (ch === 'edc' || pm === 'transfer' ? 'TRANSFER VIA EDC' : (tx.paymentLabel || 'TUNAI'))
        ).toUpperCase();

        const sell = Number(tx.price_sell ?? tx.amount ?? 0);
        const snLine = isPln ? `TOKEN   : ${tx.sn || 'SEDANG DIPROSES'}\n` : `SN      : ${tx.sn || 'SEDANG DIPROSES'}\n`;
        const hintLine = isPln ? 'Masukkan 20 digit token di meteran\n' : 'Simpan struk sebagai bukti transaksi\n';

        return `${storeName}\n${sep}\n` +
            `Tanggal : ${dateStr}\n` +
            `Kasir   : ${cashier}\n` +
            `No Ref  : ${refId}\n` +
            `${sep}\n` +
            `Produk  : ${prodName}\n` +
            `Tujuan  : ${targetNo}\n` +
            snLine +
            `Status  : ${stLabel}\n` +
            `${sep}\n` +
            `${receiptSummaryLine('TOTAL', `Rp ${formatRpNumber(sell)}`)}\n` +
            `${receiptSummaryLine('BAYAR', payStr)}\n` +
            `${sep}\n` +
            hintLine +
            `Terima kasih telah berbelanja\ndi ${currentStoreName || 'Rocky Hijab'}${receiptBottomFeed(s)}\n`;
    }

    function printReceiptViaAndroid(text, silent = true) {
        const receipt = String(text || '');
        if (!receipt.trim()) return false;
        const bridge = getAndroidBridge();
        if (!bridge) return false;
        try {
            if (silent && typeof bridge.printReceiptAuto === 'function') {
                return Boolean(bridge.printReceiptAuto(receipt));
            }
            if (typeof bridge.printReceipt === 'function') {
                if (silent && typeof bridge.isPrinterReady === 'function' && !bridge.isPrinterReady()) {
                    return false;
                }
                return Boolean(bridge.printReceipt(receipt));
            }
        } catch (e) {
            console.warn('[DeX Print] Gagal kirim ke printer:', e);
        }
        return false;
    }

    function rememberSetBounded(setObj, key) {
        if (!key) return;
        setObj.add(key);
        if (setObj.size > 200) {
            const arr = Array.from(setObj);
            const trimmed = arr.slice(arr.length - 100);
            setObj.clear();
            trimmed.forEach((item) => setObj.add(item));
        }
    }

    function tryAutoPrintOnce(printKey, receiptText) {
        if (!isAutoPrintEnabled()) return false;
        if (!printKey || printedReceiptKeys.has(printKey)) return false;
        rememberSetBounded(printedReceiptKeys, printKey);
        return printReceiptViaAndroid(receiptText, true);
    }

    function isDigitalOrderTx(tx) {
        if (!tx) return false;
        return Boolean(
            tx.provider === 'zidstore' ||
            tx.isZidstore === true ||
            tx.type === 'zidstore' ||
            tx.source === 'zidstore_transaction' ||
            tx.isPpob === true ||
            tx.type === 'ppob' ||
            tx.category === 'ppob' ||
            tx.source === 'ppob_transaction'
        );
    }

    function isDigitalOrderSuccess(row) {
        if (!row) return false;
        const raw = String(row.status || '').toLowerCase().trim();
        const rc = String(row.rc || '').trim();
        return raw === 'sukses' || raw === 'success' || rc === '00';
    }

    function isDigitalRowPaidAndSuccess(row) {
        if (!row || row.deleted === true || row.isDummy === true || row.trialMode === true || row.excludeFromReports === true || row.is_testing === true) {
            return false;
        }
        if (!isDigitalOrderSuccess(row)) return false;
        const ps = String(row.paymentStatus ?? row.payment_status ?? 'success').toLowerCase().trim();
        return ps === '' || ps === 'success';
    }

    function isDigitalQrisOrderId(orderId) {
        const oid = String(orderId || '').trim().toUpperCase();
        return oid.startsWith('QRP-') || oid.startsWith('QRZ-');
    }

    function cancelPendingQrisFallbackPrint(qrisOrderId) {
        const oid = String(qrisOrderId || '').trim();
        if (!oid) return;
        const timerId = pendingDigitalQrisPrints.get(oid);
        if (timerId) {
            clearTimeout(timerId);
            pendingDigitalQrisPrints.delete(oid);
        }
        rememberSetBounded(printedReceiptKeys, `print:qris:${oid}`);
    }

    function normalizeTxRow(row) {
        if (!row) return null;
        const data = row.data && typeof row.data === 'object' ? row.data : row;
        return { id: row.id || data.id || '', ...data };
    }

    function classifyNonCashTx(tx) {
        if (!tx || tx.deleted === true || tx.isDummy === true || tx.trialMode === true || tx.excludeFromReports === true) {
            return null;
        }
        if (tx.ramadhanMode === true || tx.ramadhanDepositId || String(tx.source || '').trim() === 'ramadhan_deposit_dex_qr') {
            return null;
        }
        const payStatus = String(tx.paymentStatus || '').trim().toLowerCase();
        if (tx.paymentConfirmed !== true || payStatus !== 'success') {
            return null;
        }
        const ch = String(tx.paymentChannel || '').trim().toLowerCase();
        const pm = String(tx.paymentMethod || tx.payment_method || '').trim().toLowerCase();
        const lbl = String(tx.paymentLabel || tx.payment_label || '').trim().toLowerCase();
        const qrisOrderId = String(tx.qrisOrderId || '').trim();

        if (ch === 'edc' || pm === 'transfer' || lbl.includes('edc') || lbl.includes('transfer bank')) {
            return { methodType: 'edc', methodLabel: tx.paymentLabel || 'Transfer via EDC' };
        }
        if (ch === 'qris_barcode' || pm === 'qris_transfer' || qrisOrderId) {
            return { methodType: 'qris', methodLabel: tx.paymentLabel || 'QRIS Barcode' };
        }
        return null;
    }

    function resolvePaymentDedupKey(data) {
        if (!data) return '';
        const orderId = String(data.orderId || '').trim();
        if (orderId) return `qris:${orderId}`;
        const txId = String(data.txId || '').trim();
        if (txId) return `tx:${txId}`;
        return '';
    }

    if (qrisCloseBtn) {
        qrisCloseBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            closeQrisSuccessPopup();
        });
    }

    if (qrisOverlay) {
        qrisOverlay.addEventListener('click', (e) => {
            if (e.target === qrisOverlay) {
                closeQrisSuccessPopup();
            }
        });
    }

    if (testQrisBtn) {
        testQrisBtn.addEventListener('click', () => {
            displayQrisSuccessPopup({
                methodType: 'qris',
                methodLabel: 'QRIS Barcode',
                orderId: 'QR-TEST-' + Date.now().toString().slice(-6),
                amount: 15000,
                cashierName: 'Kasir Rocky',
                note: 'Jilbab Voal Premium',
                timeStr: formatWibTime(Date.now())
            });
        });
    }

    if (testEdcBtn) {
        testEdcBtn.addEventListener('click', () => {
            displayQrisSuccessPopup({
                methodType: 'edc',
                methodLabel: 'Transfer via EDC',
                txId: 'EDC-TEST-' + Date.now().toString().slice(-6),
                orderId: 'EDC-TEST-' + Date.now().toString().slice(-6),
                amount: 85000,
                cashierName: 'Kasir Rocky',
                note: 'Pembayaran Mesin EDC BCA',
                timeStr: formatWibTime(Date.now())
            });
        });
    }

    if (checkPrinterBtn) {
        checkPrinterBtn.addEventListener('click', () => {
            const bridge = getAndroidBridge();
            if (bridge && typeof bridge.checkPrinter === 'function') {
                bridge.checkPrinter();
            } else {
                alert('Printer Bluetooth hanya tersedia saat dibuka lewat APK Android.');
            }
            setTimeout(refreshPrinterStatusBadge, 400);
        });
    }

    if (testPrintBtn) {
        testPrintBtn.addEventListener('click', () => {
            const sampleText = buildQrisReceiptText({
                orderId: 'QR-TEST-' + Date.now().toString().slice(-6),
                amount: 15000,
                note: 'Tes Cetak Struk Samdex Display',
                cashierName: 'Kasir Rocky',
                timeMs: Date.now()
            });
            const sent = printReceiptViaAndroid(sampleText, false);
            if (!sent) {
                alert('Printer belum siap atau sedang berjalan di browser biasa.');
            }
            setTimeout(refreshPrinterStatusBadge, 400);
        });
    }

    if (adminStatusCloseBtn) {
        adminStatusCloseBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            closeAdminStatusPopup();
        });
    }

    if (adminStatusOverlay) {
        adminStatusOverlay.addEventListener('click', (e) => {
            if (e.target === adminStatusOverlay) {
                closeAdminStatusPopup();
            }
        });
    }

    if (testAdminStatusBtn) {
        testAdminStatusBtn.addEventListener('click', () => {
            displayAdminStatusPopup({
                note: 'Tes pesan dari Markas: info operasional toko hari ini aktif!',
                updatedByName: 'Admin',
                updatedAtMs: Date.now()
            });
        });
    }

    if (weatherAlertCloseBtn) {
        weatherAlertCloseBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            closeWeatherAlertPopup();
        });
    }

    if (weatherAlertOverlay) {
        weatherAlertOverlay.addEventListener('click', (e) => {
            if (e.target === weatherAlertOverlay) {
                closeWeatherAlertPopup();
            }
        });
    }

    if (testWeatherAlertBtn) {
        testWeatherAlertBtn.addEventListener('click', () => {
            displayWeatherAlertPopup({
                id: 'test-wx-' + Date.now(),
                severity: 'high',
                title: 'Hujan Lebat Disertai Angin Kencang',
                timing: 'Tes Display',
                detail: 'Cicurug · angin 42 km/j, curah hujan 18 mm. Amankan barang depan toko.',
                source: 'Simulasi BMKG'
            }, { playVoice: true });
        });
    }

    // ==========================================
    // TARGET OMZET HARIAN (BAR + PERSENTASE SAJA)
    // ==========================================
    function getWibDateKey(input) {
        try {
            const dt = input ? new Date(input) : new Date();
            if (!Number.isNaN(dt.getTime())) {
                return dt.toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
            }
        } catch (e) {}
        return new Date().toISOString().slice(0, 10);
    }

    function normalizeTargetDateKey(value, fallback) {
        const fb = fallback || getWibDateKey();
        const raw = String(value || '').trim();
        if (/^\d{4}-\d{2}-\d{2}$/.test(raw.slice(0, 10))) return raw.slice(0, 10);
        let m = raw.match(/^(\d{1,2})$/);
        if (m) {
            const day = Number(m[1]);
            if (day >= 1 && day <= 31) return `${fb.slice(0, 7)}-${String(day).padStart(2, '0')}`;
        }
        m = raw.match(/^(\d{1,2})[\/-](\d{1,2})$/);
        if (m) {
            const day = Number(m[1]);
            const month = Number(m[2]);
            if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
                return `${fb.slice(0, 4)}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
            }
        }
        return fb;
    }

    function isDailyTargetSettingRow(row = {}) {
        const id = String(row.id || '');
        return id === 'daily_target' ||
            id === '__daily_target' ||
            id === 'default' ||
            id.startsWith('daily_target_') ||
            String(row.type || '') === 'daily_target_setting' ||
            String(row.targetSettingType || '') === 'daily_target';
    }

    function extractTargetSettingDate(row = {}) {
        const idMatch = String(row.id || '').match(/^daily_target_(\d{4}-\d{2}-\d{2})$/);
        const raw = row.effectiveDate || row.dateKey || row.startDate || row.targetDate || (idMatch ? idMatch[1] : '');
        return raw ? normalizeTargetDateKey(raw, '') : '';
    }

    function pickDailyTargetAmount(rows = [], dk = getWibDateKey()) {
        const targetDate = normalizeTargetDateKey(dk, dk);
        let best = null;
        let bestDate = '';
        let bestUpdated = 0;

        rows.filter(isDailyTargetSettingRow).forEach((row) => {
            const rowDate = extractTargetSettingDate(row);
            if (rowDate && rowDate > targetDate) return;
            const scoreDate = rowDate || '0000-00-00';
            const updated = Number(row.updatedAtMs || 0);
            if (!best || scoreDate > bestDate || (scoreDate === bestDate && updated >= bestUpdated)) {
                best = row;
                bestDate = scoreDate;
                bestUpdated = updated;
            }
        });

        const keys = ['targetAmount', 'dailyTargetAmount', 'dailyOmzetTarget', 'omzetTarget'];
        if (best) {
            for (const k of keys) {
                const n = Number(best[k]);
                if (Number.isFinite(n) && n > 0) return n;
            }
        }
        return ADMIN_DAILY_TARGET_DEFAULT;
    }

    function updateDailyTargetUi(totalAmount, targetAmount) {
        const safeTarget = Math.max(1, Number(targetAmount || ADMIN_DAILY_TARGET_DEFAULT));
        const safeTotal = Math.max(0, Number(totalAmount || 0));
        const rawPct = (safeTotal / safeTarget) * 100;
        const clampedPct = Math.max(0, Math.min(100, Number.isFinite(rawPct) ? rawPct : 0));
        const roundedOneDecimal = Math.round((Number.isFinite(rawPct) ? rawPct : 0) * 10) / 10;
        const pctLabel = `${roundedOneDecimal.toLocaleString('id-ID')}%`;
        const reached = safeTotal >= safeTarget;

        if (dailyTargetFill) {
            dailyTargetFill.style.width = `${clampedPct.toFixed(1)}%`;
        }
        if (dailyTargetPercent) {
            dailyTargetPercent.textContent = pctLabel;
        }
        if (dailyTargetBar) {
            dailyTargetBar.classList.toggle('reached', reached);
        }
    }

    async function ensureTargetMetaLoaded(forceRefresh = false) {
        if (!supabaseClient) return;
        const now = Date.now();
        if (!forceRefresh && cachedTargetMetaAtMs > 0 && (now - cachedTargetMetaAtMs) < 5 * 60 * 1000) {
            return;
        }
        const [settingsRes, usersRes] = await Promise.all([
            supabaseClient.from('targetSettings').select('id,data').limit(200),
            supabaseClient.from('users').select('id,data').limit(200)
        ]);

        if (!settingsRes.error && Array.isArray(settingsRes.data)) {
            cachedTargetSettingsRows = settingsRes.data.map(normalizeTxRow).filter(Boolean);
        }

        if (!usersRes.error && Array.isArray(usersRes.data)) {
            const activeSet = new Set();
            usersRes.data.forEach((raw) => {
                const u = normalizeTxRow(raw);
                if (!u) return;
                const uname = String(u.username || u.id || '').trim().toLowerCase();
                if (!uname || u.active === false || u.deleted === true) return;
                if (String(u.role || '').toLowerCase() === 'admin') return;
                if (u.isDummy === true || u.trialMode === true || u.excludeFromReports === true || String(u.accountType || '').toLowerCase() === 'dummy') return;
                activeSet.add(uname);
            });
            cachedActiveTargetUsers = activeSet;
        }

        cachedTargetMetaAtMs = Date.now();
    }

    async function refreshDailyTargetProgress(forceMeta = false) {
        if (!supabaseClient) return;
        try {
            await ensureTargetMetaLoaded(forceMeta);
            const todayDk = getWibDateKey();
            const targetAmount = pickDailyTargetAmount(cachedTargetSettingsRows, todayDk);

            const { data, error } = await supabaseClient
                .from('transactions')
                .select('id,data')
                .eq('data->>dateKey', todayDk)
                .limit(1000);

            if (error || !Array.isArray(data)) return;

            let totalAmount = 0;
            for (const raw of data) {
                const tx = normalizeTxRow(raw);
                if (!tx || tx.deleted === true || tx.isDummy === true || tx.trialMode === true || tx.excludeFromReports === true) {
                    continue;
                }
                const uname = String(tx.user || tx.username || '').trim().toLowerCase();
                if (cachedActiveTargetUsers.size > 0 && uname && !cachedActiveTargetUsers.has(uname)) {
                    continue;
                }
                if (isDigitalOrderTx(tx) && !isDigitalRowPaidAndSuccess(tx)) {
                    continue;
                }
                totalAmount += Number(tx.amount || 0);
            }

            updateDailyTargetUi(totalAmount, targetAmount);
        } catch (err) {
            console.warn('[DeX Display] Gagal hitung target harian:', err);
        }
    }

    function scheduleTargetRefresh(delayMs = 350) {
        if (targetRefreshTimer) clearTimeout(targetRefreshTimer);
        targetRefreshTimer = setTimeout(() => {
            targetRefreshTimer = null;
            refreshDailyTargetProgress(false);
        }, delayMs);
    }

    async function syncAdminStoreSettings() {
        if (!supabaseClient) return;
        try {
            const { data, error } = await supabaseClient
                .from('closings')
                .select('id,data')
                .eq('id', '__receipt_text_settings')
                .maybeSingle();

            if (!error && data && data.data) {
                applyReceiptSettingsData(data.data);
            }
        } catch (err) {
            console.warn('[DeX Display] Gagal sinkron pengaturan toko Admin:', err);
        }
    }

    async function seedBaselinePayments() {
        if (!supabaseClient) return;
        try {
            const [qrisRes, txRes, ppobRes, noteRes] = await Promise.all([
                supabaseClient
                    .from('qris_payments')
                    .select('order_id,status')
                    .order('created_at', { ascending: false })
                    .limit(15),
                supabaseClient
                    .from('transactions')
                    .select('id,data')
                    .order('id', { ascending: false })
                    .limit(20),
                supabaseClient
                    .from('ppob_transactions')
                    .select('id,ref_id,status,payment_status,is_testing')
                    .order('created_at', { ascending: false })
                    .limit(15),
                supabaseClient
                    .from('closings')
                    .select('id,data')
                    .eq('id', STAFF_DAILY_NOTE_DOC_ID)
                    .maybeSingle()
            ]);

            if (!qrisRes.error && Array.isArray(qrisRes.data)) {
                qrisRes.data.forEach((row) => {
                    if (isPaidQrisStatus(row.status) && row.order_id) {
                        const oid = String(row.order_id).trim();
                        rememberSetBounded(shownPaymentKeys, `qris:${oid}`);
                        rememberSetBounded(printedReceiptKeys, `print:qris:${oid}`);
                    }
                });
            }

            if (!txRes.error && Array.isArray(txRes.data)) {
                txRes.data.forEach((raw) => {
                    const tx = normalizeTxRow(raw);
                    if (!tx) return;
                    if (isDigitalOrderTx(tx)) {
                        if (isDigitalRowPaidAndSuccess(tx)) {
                            const refId = String(tx.ref_id || tx.id || '').trim();
                            if (refId) rememberSetBounded(printedReceiptKeys, `print:digital:${refId}`);
                        }
                    }
                    const cls = classifyNonCashTx(tx);
                    if (!cls) return;
                    const key = cls.methodType === 'qris' && tx.qrisOrderId
                        ? `qris:${String(tx.qrisOrderId).trim()}`
                        : `tx:${String(tx.id).trim()}`;
                    rememberSetBounded(shownPaymentKeys, key);
                    if (!isDigitalOrderTx(tx)) {
                        const pKey = cls.methodType === 'qris' && tx.qrisOrderId
                            ? `print:qris:${String(tx.qrisOrderId).trim()}`
                            : `print:tx:${String(tx.id).trim()}`;
                        rememberSetBounded(printedReceiptKeys, pKey);
                    }
                });
            }

            if (!ppobRes.error && Array.isArray(ppobRes.data)) {
                ppobRes.data.forEach((row) => {
                    if (isDigitalRowPaidAndSuccess(row)) {
                        const refId = String(row.ref_id || row.id || '').trim();
                        if (refId) rememberSetBounded(printedReceiptKeys, `print:digital:${refId}`);
                    }
                });
            }

            if (!noteRes.error && noteRes.data && noteRes.data.data) {
                const nd = noteRes.data.data;
                const ts = Number(nd.updatedAtMs || Date.parse(nd.updatedAt || '') || 0);
                baselineAdminStatusUpdatedAtMs = ts;
                const cleanNote = String(nd.note || '').trim();
                const baseKey = ts > 0 ? String(ts) : cleanNote;
                if (baseKey) rememberSetBounded(shownAdminStatusKeys, baseKey);
            }
        } catch (err) {
            console.warn('[DeX Display] Baseline seed warning:', err);
        }
    }

    function handleAdminStatusRecord(rawData) {
        if (!rawData || rawData.enabled === false) return;
        const note = String(rawData.note || '').trim();
        if (!note) return;

        const updatedAtMs = Number(rawData.updatedAtMs || Date.parse(rawData.updatedAt || '') || 0);
        if (updatedAtMs > 0 && baselineAdminStatusUpdatedAtMs > 0 && updatedAtMs <= baselineAdminStatusUpdatedAtMs) {
            return;
        }

        const statusKey = updatedAtMs > 0 ? String(updatedAtMs) : note;
        if (shownAdminStatusKeys.has(statusKey)) return;
        rememberSetBounded(shownAdminStatusKeys, statusKey);
        if (updatedAtMs > baselineAdminStatusUpdatedAtMs) {
            baselineAdminStatusUpdatedAtMs = updatedAtMs;
        }

        displayAdminStatusPopup({
            note,
            updatedByName: rawData.updatedByName || rawData.updatedBy || 'Admin',
            updatedAtMs: updatedAtMs || Date.now()
        });
    }

    function scheduleOrPrintQrisReceipt(data) {
        if (!isAutoPrintEnabled()) return;
        const oid = String(data.orderId || '').trim();
        if (!oid) return;
        const printKey = `print:qris:${oid}`;
        if (printedReceiptKeys.has(printKey)) return;

        const qrisText = buildQrisReceiptText({
            orderId: oid,
            amount: data.amount,
            note: data.note,
            cashierName: data.cashierName,
            timeMs: data.timeMs || Date.now()
        });

        // Untuk QRIS PPOB/ZidStore (QRP-/QRZ-), tunggu sebentar agar struk lengkap dengan SN/Token tercetak sekali
        if (isDigitalQrisOrderId(oid)) {
            if (!pendingDigitalQrisPrints.has(oid)) {
                const fallbackTimer = setTimeout(() => {
                    pendingDigitalQrisPrints.delete(oid);
                    tryAutoPrintOnce(printKey, qrisText);
                }, 15000);
                pendingDigitalQrisPrints.set(oid, fallbackTimer);
            }
            return;
        }

        tryAutoPrintOnce(printKey, qrisText);
    }

    function handleQrisRowRecord(row) {
        if (!row || !isPaidQrisStatus(row.status) || !row.order_id) return;
        const createdAtMs = Date.parse(row.created_at || '') || Date.now();
        if ((Date.now() - createdAtMs) > 10 * 60 * 1000) return;

        handleIncomingPayment({
            methodType: 'qris',
            methodLabel: 'QRIS Barcode',
            orderId: row.order_id,
            amount: row.amount,
            cashierName: row.cashier_name || row.cashier_username || 'Kasir',
            note: row.note || '',
            timeMs: createdAtMs,
            timeStr: formatWibTime(createdAtMs)
        });
    }

    function handlePpobRowRecord(row) {
        if (!isDigitalRowPaidAndSuccess(row)) return;
        const refId = String(row.ref_id || row.id || '').trim();
        if (!refId) return;
        const createdAtMs = Date.parse(row.created_at || '') || Date.now();
        if (createdAtMs < (appStartedAtMs - 30 * 60 * 1000)) return;

        tryAutoPrintOnce(`print:digital:${refId}`, buildPpobReceiptText(row));
    }

    function handleTransactionRecord(rawRow, oldRawRow = null, fromRealtime = false) {
        const tx = normalizeTxRow(rawRow);
        if (!tx || tx.deleted === true || tx.isDummy === true || tx.trialMode === true || tx.excludeFromReports === true) {
            return;
        }
        if (tx.ramadhanMode === true || tx.ramadhanDepositId || String(tx.source || '').trim() === 'ramadhan_deposit_dex_qr') {
            return;
        }

        const oldTx = oldRawRow ? normalizeTxRow(oldRawRow) : null;
        const oldPayStatus = String(oldTx?.paymentStatus || '').trim().toLowerCase();
        const transitionedToPaid = fromRealtime && oldTx && oldPayStatus && oldPayStatus !== 'success';
        const isDigital = isDigitalOrderTx(tx);

        // 1. Cetak otomatis PPOB & ZidStore yang sukses + lunas (Tunai, QRIS, maupun EDC)
        if (isDigital && isDigitalRowPaidAndSuccess(tx)) {
            const digitalTs = Number(tx.settledAtMs || tx.paymentConfirmedAtMs || tx.updatedAtMs || tx.createdAtMs || 0);
            if (digitalTs === 0 || digitalTs >= (appStartedAtMs - 30 * 60 * 1000)) {
                const refId = String(tx.ref_id || tx.id || '').trim();
                if (tx.qrisOrderId) {
                    cancelPendingQrisFallbackPrint(tx.qrisOrderId);
                }
                if (refId) {
                    tryAutoPrintOnce(`print:digital:${refId}`, buildPpobReceiptText(tx));
                }
            }
        }

        // 2. Notifikasi layar & cetak untuk pembayaran non-tunai (EDC / Transfer & backup QRIS)
        const cls = classifyNonCashTx(tx);
        if (!cls) return;
        if (cls.methodType === 'edc' && !isEdcNotifEnabled()) return;
        if (tx.updatedBy && !transitionedToPaid) return;

        const confirmedAtMs = Number(tx.paymentConfirmedAtMs || tx.settledAtMs || tx.createdAtMs || 0);
        if (confirmedAtMs > 0 && confirmedAtMs < (appStartedAtMs - 120000)) return;

        handleIncomingPayment({
            methodType: cls.methodType,
            methodLabel: cls.methodLabel,
            txId: tx.id,
            orderId: tx.qrisOrderId || '',
            amount: tx.amount,
            cashierName: tx.name || tx.cashier_name || tx.user || 'Kasir',
            note: tx.note || '',
            timeMs: confirmedAtMs || Date.now(),
            timeStr: formatWibTime(confirmedAtMs || Date.now()),
            isDigitalOrder: isDigital,
            rawTx: tx
        });
    }

    async function initQrisRealtimeListener() {
        refreshPrinterStatusBadge();
        if (typeof window.supabase === 'undefined' || !window.supabase.createClient) {
            console.warn('[DeX Display] window.supabase belum siap, mencoba lagi...');
            setTimeout(initQrisRealtimeListener, 1000);
            return;
        }

        try {
            supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
            console.log('[DeX Display] Terhubung ke Supabase Realtime Rocky Hijab.');

            await Promise.all([
                syncAdminStoreSettings(),
                seedBaselinePayments(),
                refreshDailyTargetProgress(true),
                syncBotDisplayMedia(true)
            ]);

            // 1. DENGARKAN BROADCAST REALTIME (LATENCY < 100ms)
            const broadcastChannel = supabaseClient.channel('rocky_qris_display');
            broadcastChannel
                .on('broadcast', { event: 'qris_payment_success' }, (payload) => {
                    console.log('[DeX Display] Menerima broadcast payment success:', payload);
                    if (payload && payload.payload) {
                        const p = payload.payload;
                        const isEdc = String(p.methodType || p.paymentChannel || '').toLowerCase() === 'edc';
                        if (isEdc && !isEdcNotifEnabled()) return;
                        const ts = p.timestamp || Date.now();
                        handleIncomingPayment({
                            methodType: isEdc ? 'edc' : 'qris',
                            methodLabel: p.methodLabel || (isEdc ? 'Transfer via EDC' : 'QRIS Barcode'),
                            orderId: p.orderId || '',
                            txId: p.txId || '',
                            amount: p.amount,
                            cashierName: p.cashierName || 'Kasir',
                            note: p.note || '',
                            timeMs: ts,
                            timeStr: p.timeStr || formatWibTime(ts)
                        });
                        scheduleTargetRefresh(900);
                    }
                })
                .subscribe((status) => {
                    console.log('[DeX Display] Status Broadcast Channel:', status);
                    realtimeChannelsReady.broadcast = (status === 'SUBSCRIBED');
                    if (status === 'SUBSCRIBED') {
                        refreshRealtimeBadgeSummary();
                    } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
                        setRealtimeBadge('status-error', '🔴 Gangguan Realtime (Mode Polling Cadangan Aktif)');
                    }
                });

            // 2. DENGARKAN POSTGRES CHANGES QRIS (INSERT & UPDATE)
            supabaseClient
                .channel('rocky_qris_db_watch')
                .on(
                    'postgres_changes',
                    { event: '*', schema: 'public', table: 'qris_payments' },
                    (payload) => {
                        console.log('[DeX Display] Event DB qris_payments:', payload);
                        if (payload.new) {
                            handleQrisRowRecord(payload.new);
                        }
                    }
                )
                .subscribe((status) => {
                    realtimeChannelsReady.qrisDb = (status === 'SUBSCRIBED');
                    if (status === 'SUBSCRIBED') refreshRealtimeBadgeSummary();
                });

            // 3. DENGARKAN POSTGRES CHANGES TRANSACTIONS (EDC, PPOB/ZIDSTORE, BACKUP QRIS & TARGET OMZET)
            supabaseClient
                .channel('rocky_tx_display_watch')
                .on(
                    'postgres_changes',
                    { event: '*', schema: 'public', table: 'transactions' },
                    (payload) => {
                        if (payload.new) {
                            handleTransactionRecord(payload.new, payload.old || null, true);
                        }
                        scheduleTargetRefresh(300);
                    }
                )
                .subscribe((status) => {
                    realtimeChannelsReady.txDb = (status === 'SUBSCRIBED');
                    if (status === 'SUBSCRIBED') refreshRealtimeBadgeSummary();
                });

            // 4. DENGARKAN POSTGRES CHANGES PPOB_TRANSACTIONS (PPOB & ZIDSTORE)
            supabaseClient
                .channel('rocky_ppob_display_watch')
                .on(
                    'postgres_changes',
                    { event: '*', schema: 'public', table: 'ppob_transactions' },
                    (payload) => {
                        if (payload.new) {
                            handlePpobRowRecord(payload.new);
                        }
                    }
                )
                .subscribe((status) => {
                    realtimeChannelsReady.ppobDb = (status === 'SUBSCRIBED');
                    if (status === 'SUBSCRIBED') refreshRealtimeBadgeSummary();
                });

            // 5. DENGARKAN UPDATE PENGATURAN TOKO & STRUK DARI ADMIN ONLINE
            supabaseClient
                .channel('rocky_admin_settings_watch')
                .on(
                    'postgres_changes',
                    { event: '*', schema: 'public', table: 'closings', filter: 'id=eq.__receipt_text_settings' },
                    (payload) => {
                        if (payload.new && payload.new.data) {
                            applyReceiptSettingsData(payload.new.data);
                        }
                    }
                )
                .subscribe();

            // 6. DENGARKAN UPDATE STATUS / CATATAN HOME DARI ADMIN ONLINE (MUNCUL 10 DETIK)
            supabaseClient
                .channel('rocky_admin_status_watch')
                .on(
                    'postgres_changes',
                    { event: '*', schema: 'public', table: 'closings', filter: `id=eq.${STAFF_DAILY_NOTE_DOC_ID}` },
                    (payload) => {
                        if (payload.new && payload.new.data) {
                            handleAdminStatusRecord(payload.new.data);
                        }
                    }
                )
                .subscribe((status) => {
                    realtimeChannelsReady.adminStatusDb = (status === 'SUBSCRIBED');
                });

            // 7. DENGARKAN PERUBAHAN JADWAL / NILAI TARGET HARIAN DARI ADMIN
            supabaseClient
                .channel('rocky_target_settings_watch')
                .on(
                    'postgres_changes',
                    { event: '*', schema: 'public', table: 'targetSettings' },
                    () => {
                        refreshDailyTargetProgress(true);
                    }
                )
                .subscribe((status) => {
                    realtimeChannelsReady.targetDb = (status === 'SUBSCRIBED');
                });

            // 7B. DENGARKAN UPDATE SLIDESHOW DARI BOT TELEGRAM (REALTIME < 1 DETIK)
            supabaseClient
                .channel('rocky_samdex_media_watch')
                .on(
                    'postgres_changes',
                    { event: '*', schema: 'public', table: 'closings', filter: `id=eq.${SAMDEX_SYNC_DOC_ID}` },
                    (payload) => {
                        console.log('[DeX Display] Sinyal sync slide Bot Telegram:', payload?.new?.data);
                        syncBotDisplayMedia(true);
                    }
                )
                .subscribe((status) => {
                    realtimeChannelsReady.samdexMediaDb = (status === 'SUBSCRIBED');
                });

            // 8. POLLING CADANGAN SETIAP 4 DETIK (ANTI-GAGAL)
            startQrisPollingFallback();
        } catch (err) {
            console.error('[DeX Display] Gagal inisialisasi Supabase realtime:', err);
            setRealtimeBadge('status-error', '🔴 Gagal konek ke Supabase');
            setBotSyncStatus(`📴 Mode Offline (${botMediaItems.length} media Bot siap offline)`, true);
        }
    }

    async function syncBotDisplayMedia(forceFetch = false) {
        if (!supabaseClient) return;
        if (botSyncInFlight) {
            botSyncPendingAgain = true;
            return;
        }
        botSyncInFlight = true;
        try {
            await loadSavedPromise;
            const [syncRes, slidesRes] = await Promise.all([
                supabaseClient
                    .from('closings')
                    .select('id,data')
                    .eq('id', SAMDEX_SYNC_DOC_ID)
                    .maybeSingle(),
                supabaseClient
                    .from('closings')
                    .select('id,data')
                    .like('id', `${SAMDEX_SLIDE_PREFIX}%`)
                    .order('id', { ascending: false })
                    .limit(200)
            ]);

            if (slidesRes.error) {
                setBotSyncStatus(`📴 Bot Telegram: Offline (${botMediaItems.length} media tersimpan)`, true);
                return;
            }

            const remoteRev = syncRes?.data?.data ? Number(syncRes.data.data.rev || 0) : 0;
            const rows = Array.isArray(slidesRes.data) ? slidesRes.data : [];
            const activeRemote = sortBotItemsNewestFirst(
                rows
                    .filter((r) => r?.data && r.data.deleted !== true && r.data.tgFileId)
                    .map((r) => ({
                        botId: String(r.data.itemId || String(r.id).slice(SAMDEX_SLIDE_PREFIX.length)),
                        kind: String(r.data.kind || 'image'),
                        mimeType: String(r.data.mimeType || (r.data.kind === 'video' ? 'video/mp4' : 'image/jpeg')),
                        fileName: String(r.data.fileName || ''),
                        caption: String(r.data.caption || ''),
                        sizeBytes: Number(r.data.sizeBytes || 0),
                        createdAtMs: Number(r.data.createdAtMs || 0)
                    }))
            );

            const activeSet = new Set(activeRemote.map((x) => x.botId));
            let changed = false;

            // Bersihkan dismissedBotIds yang memang sudah dihapus di Bot
            let dismissedChanged = false;
            for (const dId of Array.from(dismissedBotIds)) {
                if (!activeSet.has(dId)) {
                    dismissedBotIds.delete(dId);
                    dismissedChanged = true;
                }
            }
            if (dismissedChanged) {
                saveToDB('dismissedBotIds', Array.from(dismissedBotIds));
            }

            // Hapus slide Bot lokal yang sudah dihapus dari Bot Telegram (tanpa sentuh file Manual)
            const beforeLen = botMediaItems.length;
            const existingMap = new Map();
            const keptBotItems = [];
            for (const item of botMediaItems) {
                if (item && item.botId && activeSet.has(item.botId) && !dismissedBotIds.has(item.botId)) {
                    existingMap.set(item.botId, item);
                    keptBotItems.push(item);
                }
            }
            if (keptBotItems.length !== beforeLen) {
                botMediaItems = keptBotItems;
                changed = true;
            }

            // Unduh item baru dari Bot sekali saja lalu simpan ke IndexedDB HP Samsung
            const missingRemote = activeRemote.filter((x) => !existingMap.has(x.botId) && !dismissedBotIds.has(x.botId));
            let newlyAdded = 0;
            let hadDownloadError = false;

            for (let i = 0; i < missingRemote.length; i++) {
                const meta = missingRemote[i];
                setBotSyncStatus(`⏳ Mengunduh media baru dari Bot Telegram (${i + 1}/${missingRemote.length})...`, false);
                try {
                    const mediaUrl = `${CLEVER_MEDIA_PROXY_BASE}?action=samdex_media&id=${encodeURIComponent(meta.botId)}`;
                    const res = await fetch(mediaUrl, { cache: 'no-store' });
                    if (!res.ok) {
                        hadDownloadError = true;
                        continue;
                    }
                    const blob = await res.blob();
                    if (!blob || blob.size <= 0) {
                        hadDownloadError = true;
                        continue;
                    }
                    const entry = {
                        botId: meta.botId,
                        source: 'bot',
                        kind: meta.kind,
                        name: meta.caption || meta.fileName || `${meta.kind}_${meta.botId}`,
                        caption: meta.caption || '',
                        type: (blob.type && blob.type !== 'application/octet-stream') ? blob.type : meta.mimeType,
                        size: blob.size,
                        blob,
                        createdAtMs: meta.createdAtMs || Date.now()
                    };
                    existingMap.set(meta.botId, entry);
                    newlyAdded++;
                    changed = true;

                    // Update UI bertahap; penyimpanan IndexedDB dilakukan sekali di akhir batch agar hemat tulis disk
                    const orderedNow = activeRemote
                        .map((m) => existingMap.get(m.botId))
                        .filter(Boolean);
                    botMediaItems = orderedNow;
                    renderMediaManagerUI();

                    if (!slideshowArea.classList.contains('hidden')) {
                        prioritySlideQueue.push(resolveItemKey(entry));
                    }
                } catch (dlErr) {
                    hadDownloadError = true;
                    console.warn('[DeX Display] Gagal unduh media Bot:', meta.botId, dlErr);
                }
            }

            // Rapikan urutan agar foto terbaru dari Bot selalu di posisi slide paling awal
            const finalOrdered = activeRemote
                .map((m) => existingMap.get(m.botId))
                .filter(Boolean);
            const prevBotOrder = botMediaItems.map((x) => String(x?.botId || '')).join('|');
            const nextBotOrder = finalOrdered.map((x) => String(x?.botId || '')).join('|');
            if (prevBotOrder !== nextBotOrder) {
                botMediaItems = finalOrdered;
                changed = true;
            }

            if (changed) {
                saveToDB('botMediaItems', botMediaItems);
                renderMediaManagerUI();
            }

            if (newlyAdded > 0) {
                showLiveSyncToast(`🤖 ${newlyAdded} media baru dari Bot masuk slideshow!`);
            }

            if (!hadDownloadError) {
                lastBotSyncRev = remoteRev;
            }

            setBotSyncStatus(
                `🤖 Bot Telegram: ${botMediaItems.length} media aktif (Auto-sync · Aman offline)`,
                false
            );
        } catch (err) {
            console.warn('[DeX Display] Sync media Bot gagal:', err);
            setBotSyncStatus(`📴 Bot Telegram: Mode Offline (${botMediaItems.length} media tersimpan)`, true);
        } finally {
            botSyncInFlight = false;
            if (botSyncPendingAgain) {
                botSyncPendingAgain = false;
                setTimeout(() => syncBotDisplayMedia(false), 300);
            }
        }
    }

    function startQrisPollingFallback() {
        setInterval(async () => {
            if (!supabaseClient) return;
            try {
                const [qrisRes, txRes, ppobRes, noteRes, syncRes] = await Promise.all([
                    supabaseClient
                        .from('qris_payments')
                        .select('*')
                        .order('created_at', { ascending: false })
                        .limit(5),
                    supabaseClient
                        .from('transactions')
                        .select('id,data')
                        .order('id', { ascending: false })
                        .limit(8),
                    supabaseClient
                        .from('ppob_transactions')
                        .select('*')
                        .order('created_at', { ascending: false })
                        .limit(5),
                    supabaseClient
                        .from('closings')
                        .select('id,data')
                        .eq('id', STAFF_DAILY_NOTE_DOC_ID)
                        .maybeSingle(),
                    supabaseClient
                        .from('closings')
                        .select('id,data')
                        .eq('id', SAMDEX_SYNC_DOC_ID)
                        .maybeSingle()
                ]);

                if (!qrisRes.error && Array.isArray(qrisRes.data)) {
                    for (const row of qrisRes.data) {
                        handleQrisRowRecord(row);
                    }
                }

                if (!txRes.error && Array.isArray(txRes.data)) {
                    for (const raw of txRes.data) {
                        handleTransactionRecord(raw, null, false);
                    }
                }

                if (!ppobRes.error && Array.isArray(ppobRes.data)) {
                    for (const row of ppobRes.data) {
                        handlePpobRowRecord(row);
                    }
                }

                if (!noteRes.error && noteRes.data && noteRes.data.data) {
                    handleAdminStatusRecord(noteRes.data.data);
                }

                if (!syncRes.error && syncRes.data && syncRes.data.data) {
                    const remoteRev = Number(syncRes.data.data.rev || 0);
                    if (lastBotSyncRev === null || remoteRev !== lastBotSyncRev) {
                        syncBotDisplayMedia(false);
                    }
                }

                targetPollCycle = (targetPollCycle + 1) % 60;
                if (targetPollCycle % 3 === 0) {
                    refreshDailyTargetProgress(targetPollCycle % 15 === 0);
                }
            } catch (e) {
                // Polling silent error
            }
        }, 4000);
    }

    function handleIncomingPayment(data) {
        const key = resolvePaymentDedupKey(data);
        if (!key) return;

        // Cetak otomatis struk QRIS atau EDC sesuai jenis transaksi
        if (data.methodType === 'qris' && data.orderId) {
            scheduleOrPrintQrisReceipt(data);
        } else if (data.methodType === 'edc' && !data.isDigitalOrder && data.rawTx) {
            tryAutoPrintOnce(`print:tx:${data.txId || data.rawTx.id}`, buildEdcReceiptText(data.rawTx));
        } else if (data.methodType === 'edc' && !data.isDigitalOrder && data.txId) {
            tryAutoPrintOnce(`print:tx:${data.txId}`, buildEdcReceiptText({
                id: data.txId,
                amount: data.amount,
                note: data.note,
                name: data.cashierName,
                paymentLabel: data.methodLabel || 'Transfer via EDC',
                paymentConfirmedAtMs: data.timeMs || Date.now()
            }));
        }

        if (shownPaymentKeys.has(key)) return;
        rememberSetBounded(shownPaymentKeys, key);
        displayQrisSuccessPopup(data);
    }

    // ==========================================
    // GOOGLE VOICE TTS & TERBILANG BAHASA INDONESIA
    // ==========================================
    let currentTtsAudio = null;

    if ('speechSynthesis' in window) {
        try {
            window.speechSynthesis.onvoiceschanged = () => {
                window.speechSynthesis.getVoices();
            };
            window.speechSynthesis.getVoices();
        } catch (e) {}
    }

    function terbilangRupiah(n) {
        n = Math.floor(Math.abs(Number(n) || 0));
        if (n === 0) return 'nol';
        const satuan = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
        
        if (n < 12) {
            return satuan[n];
        } else if (n < 20) {
            return terbilangRupiah(n - 10) + ' belas';
        } else if (n < 100) {
            const sisa = n % 10;
            return terbilangRupiah(Math.floor(n / 10)) + ' puluh' + (sisa ? ' ' + terbilangRupiah(sisa) : '');
        } else if (n < 200) {
            const sisa = n - 100;
            return 'seratus' + (sisa ? ' ' + terbilangRupiah(sisa) : '');
        } else if (n < 1000) {
            const sisa = n % 100;
            return terbilangRupiah(Math.floor(n / 100)) + ' ratus' + (sisa ? ' ' + terbilangRupiah(sisa) : '');
        } else if (n < 2000) {
            const sisa = n - 1000;
            return 'seribu' + (sisa ? ' ' + terbilangRupiah(sisa) : '');
        } else if (n < 1000000) {
            const sisa = n % 1000;
            return terbilangRupiah(Math.floor(n / 1000)) + ' ribu' + (sisa ? ' ' + terbilangRupiah(sisa) : '');
        } else if (n < 1000000000) {
            const sisa = n % 1000000;
            return terbilangRupiah(Math.floor(n / 1000000)) + ' juta' + (sisa ? ' ' + terbilangRupiah(sisa) : '');
        } else if (n < 1000000000000) {
            const sisa = n % 1000000000;
            return terbilangRupiah(Math.floor(n / 1000000000)) + ' miliar' + (sisa ? ' ' + terbilangRupiah(sisa) : '');
        }
        return n.toString();
    }

    function speakNativeAndroidTts(text) {
        try {
            const bridge = getAndroidBridge();
            if (bridge && typeof bridge.speakTts === 'function') {
                return Boolean(bridge.speakTts(text));
            }
        } catch (e) {}
        return false;
    }

    function stopNativeAndroidTts() {
        try {
            const bridge = getAndroidBridge();
            if (bridge && typeof bridge.stopTts === 'function') {
                bridge.stopTts();
            }
        } catch (e) {}
    }

    function speakGoogleVoice(text) {
        if (!text) return;

        // Hentikan suara TTS sebelumnya jika masih aktif
        try {
            if (currentTtsAudio) {
                currentTtsAudio.pause();
                currentTtsAudio.currentTime = 0;
                currentTtsAudio = null;
            }
        } catch (e) {}

        stopNativeAndroidTts();
        try {
            if ('speechSynthesis' in window) {
                window.speechSynthesis.cancel();
            }
        } catch (e) {}

        // 1. Coba Google Translate TTS Online Stream (Suara Asli Google)
        let playedOnline = false;
        const triggerFallback = () => {
            if (playedOnline) return;
            if (!speakNativeAndroidTts(text)) {
                fallbackWebSpeechSynthesis(text);
            }
        };

        try {
            const googleTtsUrl = 'https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=id&q=' + encodeURIComponent(text);
            const audio = new Audio(googleTtsUrl);
            try { audio.referrerPolicy = 'no-referrer'; } catch (_) {}
            currentTtsAudio = audio;

            audio.onerror = () => {
                console.warn('[DeX TTS] Google TTS stream error, fallback ke Android/Web Speech.');
                triggerFallback();
            };

            const playPromise = audio.play();
            if (playPromise !== undefined) {
                playPromise.then(() => {
                    playedOnline = true;
                    console.log('[DeX TTS] Berhasil memutar Suara Google:', text);
                }).catch(err => {
                    console.warn('[DeX TTS] Play promise error, fallback ke Android/Web Speech:', err);
                    triggerFallback();
                });
            }
        } catch (err) {
            console.warn('[DeX TTS] Inisiasi Google Audio error:', err);
            triggerFallback();
        }
    }

    function fallbackWebSpeechSynthesis(text) {
        if (!('speechSynthesis' in window)) return;
        try {
            window.speechSynthesis.cancel();
            const utterance = new SpeechSynthesisUtterance(text);
            utterance.lang = 'id-ID';
            utterance.rate = 0.95;
            utterance.pitch = 1.0;

            const voices = window.speechSynthesis.getVoices();
            if (voices && voices.length > 0) {
                const idVoice = voices.find(v => (v.lang === 'id-ID' || v.lang.startsWith('id')) && v.name.toLowerCase().includes('google'))
                             || voices.find(v => v.lang === 'id-ID' || v.lang.startsWith('id'));
                if (idVoice) utterance.voice = idVoice;
            }

            window.speechSynthesis.speak(utterance);
            console.log('[DeX TTS] Berhasil memutar SpeechSynthesis:', text);
        } catch (e) {
            console.warn('[DeX TTS] Web Speech API gagal:', e);
        }
    }

    function displayQrisSuccessPopup(data) {
        const overlay = document.getElementById('qrisSuccessOverlay');
        const tagEl = document.getElementById('qrisDexTag');
        const amountEl = document.getElementById('qrisDexAmount');
        const statusEl = document.getElementById('qrisDexStatus');
        const methodEl = document.getElementById('qrisDexMethod');
        const kasirEl = document.getElementById('qrisDexKasir');
        const noteRow = document.getElementById('qrisDexNoteRow');
        const noteEl = document.getElementById('qrisDexNote');
        const timeEl = document.getElementById('qrisDexTime');
        const orderLabelEl = document.getElementById('qrisDexOrderLabel');
        const orderIdEl = document.getElementById('qrisDexOrderId');
        const progressBar = document.getElementById('qrisDexProgress');

        if (!overlay) return;

        const mType = String(data.methodType || '').toLowerCase();
        const isRamadhan = mType === 'ramadhan';
        const isEdc = mType === 'edc';
        overlay.classList.toggle('is-edc', isEdc);
        overlay.classList.toggle('is-ramadhan', isRamadhan);

        if (tagEl) {
            tagEl.textContent = isRamadhan
                ? 'SETORAN MODE RAMADHAN BERHASIL'
                : (isEdc ? 'PEMBAYARAN EDC / TRANSFER BERHASIL' : 'PEMBAYARAN QRIS BERHASIL');
        }
        if (statusEl) {
            statusEl.textContent = isRamadhan
                ? 'SAH · DITERIMA DEX'
                : (isEdc ? 'LUNAS (EDC)' : 'Payment successful');
        }
        if (methodEl) {
            methodEl.textContent = data.methodLabel || (isRamadhan ? 'Setoran Ramadhan' : (isEdc ? 'Transfer via EDC' : 'QRIS Barcode'));
        }
        if (orderLabelEl) {
            orderLabelEl.textContent = isRamadhan ? 'ID Setoran' : (isEdc ? 'ID Transaksi' : 'Order ID');
        }

        // Simpan status pause slideshow sebelum popup
        wasPausedBeforePopup = isPaused;
        if (!isPaused && !slideshowArea.classList.contains('hidden')) {
            if (timer) clearTimeout(timer);
        }

        const amountNum = Number(data.amount || 0);
        const amountFormatted = amountNum.toLocaleString('id-ID');
        const cleanNote = String(data.note || '').trim();
        const refCode = String(data.orderId || data.txId || '-').trim() || '-';

        if (amountEl) amountEl.textContent = `Rp ${amountFormatted}`;
        if (kasirEl) kasirEl.textContent = data.cashierName || 'Kasir';
        if (timeEl) timeEl.textContent = data.timeStr || formatWibTime(Date.now());
        if (orderIdEl) orderIdEl.textContent = refCode;

        if (noteRow && noteEl) {
            if (cleanNote && cleanNote !== '-') {
                noteEl.textContent = cleanNote;
                noteRow.classList.remove('hidden');
            } else {
                noteRow.classList.add('hidden');
            }
        }
        updateStoreThanksText(currentStoreName);

        // 1. Putar Sound Effect Notifikasi Sukses (qris_success.mp3)
        playQrisSuccessSfx();

        // 2. Ucapkan Suara Google: "Pembayaran diterima, [terbilang] rupiah"
        const spokenText = amountNum > 0
            ? (isRamadhan
                ? `Setoran Ramadhan dari ${data.cashierName || 'Kasir'}, ${terbilangRupiah(amountNum)} rupiah`
                : (isEdc
                    ? `Pembayaran transfer EDC diterima, ${terbilangRupiah(amountNum)} rupiah`
                    : `Pembayaran diterima, ${terbilangRupiah(amountNum)} rupiah`))
            : (isRamadhan
                ? 'Setoran Ramadhan berhasil diterima'
                : (isEdc ? 'Pembayaran transfer EDC berhasil diterima' : 'Pembayaran QRIS berhasil diterima'));

        if (qrisVoiceTimer) clearTimeout(qrisVoiceTimer);
        qrisVoiceTimer = setTimeout(() => {
            speakGoogleVoice(spokenText);
        }, 1400);

        overlay.classList.remove('hidden');

        const DURATION_MS = 7500;
        const startTime = Date.now();

        if (qrisOverlayTimer) clearTimeout(qrisOverlayTimer);
        if (qrisProgressInterval) clearInterval(qrisProgressInterval);

        if (progressBar) {
            progressBar.style.width = '100%';
            qrisProgressInterval = setInterval(() => {
                const elapsed = Date.now() - startTime;
                const ratio = Math.max(0, 1 - (elapsed / DURATION_MS));
                progressBar.style.width = `${(ratio * 100).toFixed(1)}%`;
                if (elapsed >= DURATION_MS) {
                    clearInterval(qrisProgressInterval);
                }
            }, 50);
        }

        qrisOverlayTimer = setTimeout(() => {
            closeQrisSuccessPopup();
        }, DURATION_MS);
    }

    function closeQrisSuccessPopup() {
        const overlay = document.getElementById('qrisSuccessOverlay');
        if (overlay) {
            overlay.classList.add('hidden');
        }
        if (qrisOverlayTimer) clearTimeout(qrisOverlayTimer);
        if (qrisProgressInterval) clearInterval(qrisProgressInterval);
        if (qrisVoiceTimer) clearTimeout(qrisVoiceTimer);

        stopQrisSuccessSfx();
        stopNativeAndroidTts();
        if (currentTtsAudio) {
            try {
                currentTtsAudio.pause();
                currentTtsAudio.currentTime = 0;
                currentTtsAudio = null;
            } catch (e) {}
        }
        if ('speechSynthesis' in window) {
            try {
                window.speechSynthesis.cancel();
            } catch (e) {}
        }

        if (!wasPausedBeforePopup && !slideshowArea.classList.contains('hidden')) {
            const playlist = getCombinedPlaylist();
            if (playlist.length > 0) {
                const safeIdx = ((currentIndex % playlist.length) + playlist.length) % playlist.length;
                const item = playlist[safeIdx];
                if (item && !resolveItemMime(item).startsWith('video/')) {
                    const durationSecs = parseInt(durationInput.value) || 5;
                    timer = setTimeout(nextMedia, durationSecs * 1000);
                }
            }
        }
    }

    function playMarkasStatusAudio() {
        stopMarkasStatusAudio();
        const maxSecs = ADMIN_STATUS_SOUND_MS / 1000;
        const scheduleHardStop = () => {
            if (adminStatusSoundTimer) clearTimeout(adminStatusSoundTimer);
            adminStatusSoundTimer = setTimeout(() => {
                stopMarkasStatusAudio();
            }, ADMIN_STATUS_SOUND_MS);
        };
        const bindTimeCap = (audioEl) => {
            if (!audioEl || audioEl.dataset?.capped === '1') return;
            try {
                if (audioEl.dataset) audioEl.dataset.capped = '1';
                audioEl.addEventListener('timeupdate', () => {
                    if (audioEl.currentTime >= maxSecs) {
                        stopMarkasStatusAudio();
                    }
                });
            } catch (e) {}
        };
        const playEl = (audioEl, allowFallback) => {
            if (!audioEl) return false;
            try {
                audioEl.loop = false;
                audioEl.currentTime = 0;
                bindTimeCap(audioEl);
                const p = audioEl.play();
                scheduleHardStop();
                if (p !== undefined) {
                    p.catch((err) => {
                        console.warn('[DeX Display] Gagal putar markas_status.mp3:', err);
                        if (allowFallback) {
                            if (!markasAudioFallbackEl) {
                                markasAudioFallbackEl = new Audio('markas_status.mp3');
                            }
                            if (!playEl(markasAudioFallbackEl, false)) {
                                playCashierChime();
                            }
                        } else {
                            playCashierChime();
                        }
                    });
                }
                return true;
            } catch (e) {
                return false;
            }
        };

        const el = document.getElementById('markasStatusAudio');
        if (!playEl(el, true)) {
            if (!markasAudioFallbackEl) {
                markasAudioFallbackEl = new Audio('markas_status.mp3');
            }
            if (!playEl(markasAudioFallbackEl, false)) {
                playCashierChime();
            }
        }
    }

    function stopMarkasStatusAudio() {
        if (adminStatusSoundTimer) {
            clearTimeout(adminStatusSoundTimer);
            adminStatusSoundTimer = null;
        }
        try {
            const el = document.getElementById('markasStatusAudio');
            if (el) {
                el.pause();
                el.currentTime = 0;
            }
        } catch (e) {}
        try {
            if (markasAudioFallbackEl) {
                markasAudioFallbackEl.pause();
                markasAudioFallbackEl.currentTime = 0;
            }
        } catch (e) {}
    }

    function displayAdminStatusPopup(data) {
        const overlay = document.getElementById('adminStatusOverlay');
        const msgEl = document.getElementById('adminStatusMessage');
        const metaEl = document.getElementById('adminStatusMeta');
        const progressEl = document.getElementById('adminStatusProgress');
        if (!overlay) return;

        const noteText = String(data?.note || '').trim();
        if (!noteText) return;

        const updater = String(data?.updatedByName || 'Admin').trim() || 'Admin';
        const timeStr = formatWibTime(data?.updatedAtMs || Date.now());
        if (msgEl) msgEl.textContent = noteText;
        if (metaEl) metaEl.textContent = `Dari ${updater} • ${timeStr}`;

        playMarkasStatusAudio();
        overlay.classList.remove('hidden');

        if (adminStatusOverlayTimer) clearTimeout(adminStatusOverlayTimer);
        if (adminStatusProgressInterval) clearInterval(adminStatusProgressInterval);

        const startTime = Date.now();
        if (progressEl) {
            progressEl.style.width = '100%';
            adminStatusProgressInterval = setInterval(() => {
                const elapsed = Date.now() - startTime;
                const ratio = Math.max(0, 1 - (elapsed / ADMIN_STATUS_DURATION_MS));
                progressEl.style.width = `${(ratio * 100).toFixed(1)}%`;
                if (elapsed >= ADMIN_STATUS_DURATION_MS) {
                    clearInterval(adminStatusProgressInterval);
                    adminStatusProgressInterval = null;
                }
            }, 50);
        }

        adminStatusOverlayTimer = setTimeout(() => {
            closeAdminStatusPopup();
        }, ADMIN_STATUS_DURATION_MS);
    }

    function closeAdminStatusPopup() {
        const overlay = document.getElementById('adminStatusOverlay');
        if (overlay) {
            overlay.classList.add('hidden');
        }
        if (adminStatusOverlayTimer) {
            clearTimeout(adminStatusOverlayTimer);
            adminStatusOverlayTimer = null;
        }
        if (adminStatusProgressInterval) {
            clearInterval(adminStatusProgressInterval);
            adminStatusProgressInterval = null;
        }
        stopMarkasStatusAudio();
    }

    function buildWeatherAlertSpeechText(alert) {
        const title = String(alert?.title || 'Peringatan Cuaca Ekstrem').replace(/[⚠•·]/g, ' ').replace(/\s+/g, ' ').trim();
        const detail = String(alert?.detail || 'Waspada cuaca ekstrem di area toko.')
            .replace(/km\/j/gi, 'kilometer per jam')
            .replace(/mm\b/gi, 'milimeter')
            .replace(/°\s*C/gi, 'derajat')
            .replace(/[⚠•·]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
        const full = `Peringatan cuaca ekstrem. ${title}. ${detail}`;
        return full.length > 185 ? full.slice(0, 182).replace(/\s+\S*$/, '') : full;
    }

    function readLastShownWeatherAlert() {
        try {
            const raw = localStorage.getItem(WEATHER_ALERT_STORAGE_KEY);
            return raw ? JSON.parse(raw) : null;
        } catch (_) {
            return null;
        }
    }

    function writeLastShownWeatherAlert(rec) {
        try {
            localStorage.setItem(WEATHER_ALERT_STORAGE_KEY, JSON.stringify(rec));
        } catch (_) {}
    }

    function displayWeatherAlertPopup(alert, opts = {}) {
        const overlay = document.getElementById('weatherAlertOverlay');
        const modalEl = document.getElementById('weatherAlertModal');
        const timingEl = document.getElementById('weatherAlertTiming');
        const titleEl = document.getElementById('weatherAlertTitle');
        const detailEl = document.getElementById('weatherAlertDetail');
        const metaEl = document.getElementById('weatherAlertMeta');
        const progressEl = document.getElementById('weatherAlertProgress');
        if (!overlay || !alert) return;

        const severity = String(alert.severity || 'medium').toLowerCase() === 'high' ? 'high' : 'medium';
        const titleText = String(alert.title || 'Peringatan Cuaca Ekstrem').trim();
        const timingText = String(alert.timing || 'Waspada').trim();
        const detailText = String(alert.detail || 'Waspada cuaca ekstrem di area toko.').trim();
        const sourceText = String(alert.source || 'BMKG / Open-Meteo').trim();
        const timeStr = formatWibTime(Date.now());

        if (modalEl) {
            modalEl.classList.toggle('is-high', severity === 'high');
            modalEl.classList.toggle('is-medium', severity !== 'high');
        }
        if (timingEl) timingEl.textContent = timingText;
        if (titleEl) titleEl.textContent = titleText;
        if (detailEl) detailEl.textContent = detailText;
        if (metaEl) metaEl.textContent = `${sourceText} • ${timeStr} • Menutup otomatis dalam 60 dtk`;

        overlay.classList.remove('hidden');

        if (weatherAlertOverlayTimer) clearTimeout(weatherAlertOverlayTimer);
        if (weatherAlertProgressInterval) clearInterval(weatherAlertProgressInterval);

        const startTime = Date.now();
        if (progressEl) {
            progressEl.style.width = '100%';
            weatherAlertProgressInterval = setInterval(() => {
                const elapsed = Date.now() - startTime;
                const remainingSec = Math.max(0, Math.ceil((WEATHER_ALERT_DURATION_MS - elapsed) / 1000));
                const ratio = Math.max(0, 1 - (elapsed / WEATHER_ALERT_DURATION_MS));
                progressEl.style.width = `${(ratio * 100).toFixed(1)}%`;
                if (metaEl) metaEl.textContent = `${sourceText} • ${timeStr} • Menutup otomatis dalam ${remainingSec} dtk`;
                if (elapsed >= WEATHER_ALERT_DURATION_MS) {
                    clearInterval(weatherAlertProgressInterval);
                    weatherAlertProgressInterval = null;
                }
            }, 100);
        }

        // Kecilkan musik background sementara supaya Google Voice terdengar jelas di DeX
        try {
            if (typeof bgAudio !== 'undefined' && bgAudio && weatherAlertPrevBgVolume === null) {
                weatherAlertPrevBgVolume = bgAudio.volume;
                bgAudio.volume = Math.min(bgAudio.volume, 0.15);
            }
        } catch (_) {}

        if (opts.playVoice !== false) {
            const spokenText = buildWeatherAlertSpeechText(alert);
            weatherAlertVoiceActive = true;
            speakGoogleVoice(spokenText);
        }

        weatherAlertOverlayTimer = setTimeout(() => {
            closeWeatherAlertPopup();
        }, WEATHER_ALERT_DURATION_MS);
    }

    function closeWeatherAlertPopup() {
        const overlay = document.getElementById('weatherAlertOverlay');
        if (overlay) overlay.classList.add('hidden');
        if (weatherAlertOverlayTimer) {
            clearTimeout(weatherAlertOverlayTimer);
            weatherAlertOverlayTimer = null;
        }
        if (weatherAlertProgressInterval) {
            clearInterval(weatherAlertProgressInterval);
            weatherAlertProgressInterval = null;
        }
        if (weatherAlertVoiceActive) {
            weatherAlertVoiceActive = false;
            try {
                if (currentTtsAudio) {
                    currentTtsAudio.pause();
                    currentTtsAudio.currentTime = 0;
                    currentTtsAudio = null;
                }
            } catch (_) {}
            stopNativeAndroidTts();
            try {
                if ('speechSynthesis' in window) window.speechSynthesis.cancel();
            } catch (_) {}
        }
        try {
            if (typeof bgAudio !== 'undefined' && bgAudio && weatherAlertPrevBgVolume !== null) {
                bgAudio.volume = weatherAlertPrevBgVolume;
                weatherAlertPrevBgVolume = null;
            }
        } catch (_) {}
    }

    async function pollSamdexWeatherAlert() {
        if (weatherAlertPollInFlight) return;
        weatherAlertPollInFlight = true;
        try {
            const res = await fetch(`${ROCKY_EDGE_FUNCTION_BASE}/store-info`, { method: 'GET' });
            if (!res.ok) return;
            const data = await res.json().catch(() => null);
            const alert = data?.storeInfo?.weatherAlert;
            if (!alert || !alert.active || !alert.id) return;

            const todayKey = String(data?.todayKey || '').trim() || new Date().toISOString().slice(0, 10);
            const cooldownKey = `${todayKey}|${alert.severity || 'medium'}|${alert.title || ''}`;
            const prev = readLastShownWeatherAlert();
            const now = Date.now();
            if (prev && prev.id === alert.id) return;
            if (prev && prev.cooldownKey === cooldownKey && (now - Number(prev.shownAtMs || 0)) < WEATHER_ALERT_COOLDOWN_MS) return;

            writeLastShownWeatherAlert({ id: alert.id, cooldownKey, shownAtMs: now });
            displayWeatherAlertPopup(alert, { playVoice: true });
        } catch (_) {
            // Silent error agar display slideshow tidak terganggu saat offline sesaat
        } finally {
            weatherAlertPollInFlight = false;
        }
    }

    function playQrisSuccessSfx() {
        try {
            const sfxEl = document.getElementById('qrisSfxAudio');
            if (sfxEl) {
                sfxEl.currentTime = 0;
                const p = sfxEl.play();
                if (p !== undefined) {
                    p.catch(err => {
                        console.warn("[DeX Display] Gagal memutar sfx element, fallback:", err);
                        playAudioFallback();
                    });
                }
                return;
            }
        } catch (e) {
            console.warn("[DeX Display] Error sfx element:", e);
        }
        playAudioFallback();
    }

    function playAudioFallback() {
        try {
            if (!qrisSfxAudioElement) {
                qrisSfxAudioElement = new Audio('qris_success.mp3');
            }
            qrisSfxAudioElement.currentTime = 0;
            qrisSfxAudioElement.play().catch(e => {
                console.warn("[DeX Display] Fallback audio gagal, gunakan chime oscillator:", e);
                playCashierChime();
            });
        } catch (e) {
            playCashierChime();
        }
    }

    function stopQrisSuccessSfx() {
        try {
            const sfxEl = document.getElementById('qrisSfxAudio');
            if (sfxEl) {
                sfxEl.pause();
                sfxEl.currentTime = 0;
            }
        } catch (e) {}
        try {
            if (qrisSfxAudioElement) {
                qrisSfxAudioElement.pause();
                qrisSfxAudioElement.currentTime = 0;
            }
        } catch (e) {}
    }

    function playCashierChime() {
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return;
            const ctx = new AudioCtx();
            if (ctx.state === 'suspended') {
                ctx.resume();
            }
            const now = ctx.currentTime;

            // Nada 1: E5 (659.25 Hz)
            const osc1 = ctx.createOscillator();
            const gain1 = ctx.createGain();
            osc1.type = 'sine';
            osc1.frequency.setValueAtTime(659.25, now);
            gain1.gain.setValueAtTime(0, now);
            gain1.gain.linearRampToValueAtTime(0.35, now + 0.03);
            gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
            osc1.connect(gain1);
            gain1.connect(ctx.destination);
            osc1.start(now);
            osc1.stop(now + 0.65);

            // Nada 2: A5 (880.00 Hz) - Harmoni Major
            const osc2 = ctx.createOscillator();
            const gain2 = ctx.createGain();
            osc2.type = 'sine';
            osc2.frequency.setValueAtTime(880.00, now + 0.14);
            gain2.gain.setValueAtTime(0, now + 0.14);
            gain2.gain.linearRampToValueAtTime(0.45, now + 0.17);
            gain2.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
            osc2.connect(gain2);
            gain2.connect(ctx.destination);
            osc2.start(now + 0.14);
            osc2.stop(now + 1.25);
        } catch (e) {
            console.warn("[DeX Display] Gagal memutar audio chime:", e);
        }
    }

    // ==========================================
    // MOUSE & KEYBOARD RECEIVER STATUS (WI-FI LOKAL + BLUETOOTH)
    // ==========================================
    const remoteHostStatusEl = document.getElementById('remoteHostStatus');
    const remoteAccessStatusEl = document.getElementById('remoteAccessStatus');
    const openDevDebugBtn = document.getElementById('openDevDebugBtn');

    function refreshRemoteHostCard() {
        const bridge = getAndroidBridge();
        if (!bridge || typeof bridge.getScreenRemoteStatusJson !== 'function') {
            if (remoteHostStatusEl) remoteHostStatusEl.textContent = '⚪ Mouse & Keyboard Remote hanya tersedia di aplikasi Android';
            if (remoteAccessStatusEl) remoteAccessStatusEl.classList.add('hidden');
            return;
        }
        try {
            const st = JSON.parse(bridge.getScreenRemoteStatusJson() || '{}');
            const isRun = Boolean(st.running);
            const accOn = Boolean(st.accessibilityOn);
            const adbWifiOn = Boolean(st.adbWifiOn);
            const canAutoDebug = Boolean(st.canAutoDebug);
            const wifiText = st.localIp ? `Wi-Fi ${st.localIp}:${st.port || 8899}` : 'Wi-Fi belum tersambung';
            const btText = st.btReady
                ? `Bluetooth: ${st.btName || 'Aktif'}`
                : 'Bluetooth nonaktif';

            if (remoteHostStatusEl) {
                remoteHostStatusEl.className = `remote-host-status ${isRun ? 'is-ok' : ''}`;
                remoteHostStatusEl.textContent = isRun
                    ? `🟢 Mouse & Keyboard Aktif (${wifiText} | ${btText})`
                    : `⚪ Mouse & Keyboard Nonaktif (${wifiText} | ${btText})`;
            }
            if (remoteAccessStatusEl) {
                remoteAccessStatusEl.classList.remove('hidden');
                if (adbWifiOn) {
                    remoteAccessStatusEl.className = 'remote-host-status is-ok';
                    remoteAccessStatusEl.textContent = canAutoDebug
                        ? '🟢 Debug Nirkabel Aktif · Auto-ON setelah restart'
                        : '🟢 Debug Nirkabel Aktif (Reset saat restart — izinkan Auto-ON via USB 1x)';
                } else {
                    remoteAccessStatusEl.className = 'remote-host-status is-warn';
                    remoteAccessStatusEl.textContent = accOn
                        ? '🟠 Debug Nirkabel Mati (Fallback Sentuh Aktif — klik ⚡ Debug Nirkabel)'
                        : '🟠 Debug Nirkabel Mati — Klik ⚡ Debug Nirkabel lalu aktifkan';
                }
            }
        } catch (_) {}
    }

    if (openDevDebugBtn) {
        openDevDebugBtn.addEventListener('click', () => {
            const bridge = getAndroidBridge();
            if (bridge && typeof bridge.openDeveloperSettings === 'function') {
                bridge.openDeveloperSettings();
            }
        });
    }

    window.onSamdexRemoteStatusChanged = () => {
        refreshRemoteHostCard();
    };

    // ==========================================
    // MODE RAMADHAN: SCANNER USB + STRUK SETORAN
    // ==========================================
    const ramadhanScanInFlight = new Set();
    const RAMADHAN_SCANNER_READY_TEXT = '🟢 Siap terima scan USB kapan saja (termasuk saat Slideshow jalan)';
    let ramadhanBannerTimer = null;

    function showRamadhanScanBanner(message, isWarn = false, durationMs = 4500) {
        const el = document.getElementById('ramadhanScanBanner');
        const statusEl = document.getElementById('ramadhanScannerStatus');
        if (statusEl) {
            statusEl.textContent = isWarn ? `🔴 ${message}` : `🟢 ${message}`;
            statusEl.classList.toggle('is-offline', isWarn);
        }
        if (!el) return;
        el.textContent = message;
        el.classList.toggle('is-warn', Boolean(isWarn));
        el.classList.remove('hidden');
        if (ramadhanBannerTimer) clearTimeout(ramadhanBannerTimer);
        if (durationMs > 0) {
            ramadhanBannerTimer = setTimeout(() => {
                el.classList.add('hidden');
                if (statusEl) {
                    statusEl.textContent = RAMADHAN_SCANNER_READY_TEXT;
                    statusEl.classList.remove('is-offline');
                }
            }, durationMs);
        }
    }

    function normalizeScannedRamadhanQr(rawText) {
        const cleaned = String(rawText || '')
            .replace(/[\x00-\x1f\x7f\s]+/g, '')
            .replace(/;/g, ':')
            .trim();
        const m = cleaned.match(/(?:^|[^a-zA-Z0-9])rmd1:([a-zA-Z0-9_-]{6,64}):([a-fA-F0-9]{8,64})$/i);
        if (!m) return '';
        return `RMD1:${m[1].toLowerCase()}:${m[2].toLowerCase()}`;
    }

    function buildRamadhanReceiptText(dep) {
        const s = receiptSettingsState;
        const ts = Number(dep?.settledAtMs || Date.now());
        const tanggal = `${formatDateId(dep?.dateKey || ts)} ${formatWibTime(ts)}`;
        const kasir = dep?.staffName || dep?.username || '-';
        const sep = receiptLine();
        const items = Array.isArray(dep?.items) ? dep.items : [];
        const maxLines = 25;
        const itemLines = items.slice(0, maxLines).map((it, idx) => {
            const label = it.method === 'edc' ? 'EDC' : 'Tunai';
            return receiptSummaryLine(`${idx + 1}. ${label}`, `Rp ${formatRpNumber(it.amount || 0)}`);
        });
        if (items.length > maxLines) {
            itemLines.push(`... +${items.length - maxLines} transaksi lainnya`);
        }

        const cashTotal = Number(dep?.cashTotal || 0);
        const edcTotal = Number(dep?.edcTotal || 0);
        const grandTotal = Number(dep?.grandTotal || (cashTotal + edcTotal));

        return `${receiptHeaderLines(s)}
${sep}
     SETORAN MODE RAMADHAN
${sep}
${receiptLabel(s.dateLabel)} ${tanggal}
${receiptLabel(s.cashierLabel)} ${kasir}
${receiptSummaryLine('ID Setor', String(dep?.depositId || '-').slice(-20))}
${receiptSummaryLine('Jumlah', `${items.length || Number(dep?.itemCount || 0)} trx`)}
${sep}
${itemLines.length ? itemLines.join('\n') : `> ${cleanReceiptLine(dep?.noteSummary || 'Setoran Ramadhan', 'Setoran Ramadhan', 30)}`}
${sep}
${cashTotal > 0 ? `${receiptSummaryLine('Tunai', `Rp ${formatRpNumber(cashTotal)}`)}\n` : ''}${edcTotal > 0 ? `${receiptSummaryLine('EDC', `Rp ${formatRpNumber(edcTotal)}`)}\n` : ''}${receiptSummaryLine('TOTAL', `Rp ${formatRpNumber(grandTotal)}`)}
${sep}
${receiptSummaryLine('Status', 'SAH / DITERIMA DEX')}
${receiptFooterLines(s)}${receiptBottomFeed(s)}
`;
    }

    async function handleScannedRamadhanQr(rawCode) {
        const trimmedRaw = String(rawCode || '').trim();
        if (!trimmedRaw) {
            showRamadhanScanBanner('Scan atau tempel kode QR RMD1 dulu', false, 2800);
            return;
        }
        const qrCode = normalizeScannedRamadhanQr(trimmedRaw);
        if (!qrCode) {
            showRamadhanScanBanner('QR bukan kode Setoran Ramadhan (RMD1)', true, 4000);
            return;
        }
        if (ramadhanScanInFlight.has(qrCode)) return;
        ramadhanScanInFlight.add(qrCode);
        showRamadhanScanBanner('Memproses QR Setoran Ramadhan...', false, 8000);

        try {
            const res = await fetch(`${ROCKY_EDGE_FUNCTION_BASE}/ramadhan-deposit-claim`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    qrCode,
                    deviceName: 'Samdex Display USB',
                }),
            });
            const data = await res.json().catch(() => null);
            if (!res.ok || !data?.ok || !data.deposit) {
                const msg = data?.error || 'QR Setoran gagal diverifikasi';
                showRamadhanScanBanner(msg, true, 5500);
                if (data?.alreadySettled) {
                    speakGoogleVoice('Peringatan, QR setoran sudah pernah di-scan');
                }
                return;
            }

            const dep = data.deposit;
            const settledMs = Number(dep.settledAtMs || Date.now());
            const splitParts = [];
            if (Number(dep.cashTotal || 0) > 0) splitParts.push(`Tunai Rp ${formatRpNumber(dep.cashTotal)}`);
            if (Number(dep.edcTotal || 0) > 0) splitParts.push(`EDC Rp ${formatRpNumber(dep.edcTotal)}`);
            const methodLabel = splitParts.length ? splitParts.join(' + ') : 'Setoran Ramadhan';

            if (isAutoPrintEnabled()) {
                tryAutoPrintOnce(`print:rmd:${dep.depositId}`, buildRamadhanReceiptText(dep));
            }
            showRamadhanScanBanner(`Setoran ${dep.staffName} Rp ${formatRpNumber(dep.grandTotal)} berhasil!`, false, 3500);
            displayQrisSuccessPopup({
                methodType: 'ramadhan',
                methodLabel,
                orderId: dep.depositId,
                txId: dep.depositId,
                amount: dep.grandTotal,
                cashierName: dep.staffName || dep.username || 'Kasir',
                note: dep.noteSummary || `${dep.itemCount} transaksi`,
                timeMs: settledMs,
                timeStr: formatWibTime(settledMs),
            });
            scheduleTargetRefresh(300);
        } catch (err) {
            showRamadhanScanBanner(`Koneksi gagal: ${err?.message || err}`, true, 5000);
        } finally {
            ramadhanScanInFlight.delete(qrCode);
        }
    }

    const ramadhanScannerInput = document.getElementById('ramadhanScannerInput');
    const ramadhanScannerBtn = document.getElementById('ramadhanScannerBtn');
    let ramadhanInputAutoTimer = null;
    if (ramadhanScannerBtn && ramadhanScannerInput) {
        ramadhanScannerBtn.addEventListener('click', () => {
            if (ramadhanInputAutoTimer) clearTimeout(ramadhanInputAutoTimer);
            const val = ramadhanScannerInput.value;
            ramadhanScannerInput.value = '';
            handleScannedRamadhanQr(val);
        });
        ramadhanScannerInput.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' || e.code === 'Enter' || e.code === 'NumpadEnter' || e.keyCode === 13) {
                e.preventDefault();
                if (ramadhanInputAutoTimer) clearTimeout(ramadhanInputAutoTimer);
                const val = ramadhanScannerInput.value;
                ramadhanScannerInput.value = '';
                handleScannedRamadhanQr(val);
            }
        });
        ramadhanScannerInput.addEventListener('input', () => {
            if (ramadhanInputAutoTimer) clearTimeout(ramadhanInputAutoTimer);
            const rawVal = String(ramadhanScannerInput.value || '').trim();
            if (/^rmd1[:;][a-zA-Z0-9_-]{6,64}[:;][a-fA-F0-9]{16,64}$/i.test(rawVal)) {
                ramadhanInputAutoTimer = setTimeout(() => {
                    const latest = String(ramadhanScannerInput.value || '').trim();
                    const qr = normalizeScannedRamadhanQr(latest);
                    if (qr) {
                        ramadhanScannerInput.value = '';
                        handleScannedRamadhanQr(qr);
                    }
                }, 420);
            }
        });
    }

    // Pastikan layar selalu terjaga menyala selama Samdex Display terbuka
    setAndroidKeepScreenOn(true);
    requestWakeLock();
    refreshRemoteHostCard();
    setInterval(refreshRemoteHostCard, 5000);

    // Mulai dengarkan Realtime Supabase
    initQrisRealtimeListener();

    // Peringatan cuaca ekstrem + Google Voice khusus di Samdex Display (tampil 1 menit)
    setTimeout(pollSamdexWeatherAlert, 8000);
    setInterval(pollSamdexWeatherAlert, WEATHER_ALERT_POLL_MS);

    // Service Worker network-first: auto-update dari GitHub saat online & tetap bisa dibuka offline
    try {
        if ('serviceWorker' in navigator && location.protocol === 'https:') {
            navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
                .then((reg) => {
                    const tryUpdate = () => {
                        if (navigator.onLine) reg.update().catch(() => {});
                    };
                    setInterval(tryUpdate, 30 * 60 * 1000);
                    window.addEventListener('online', tryUpdate);
                })
                .catch((err) => console.warn('[DeX SW] Registrasi gagal:', err));
        }
    } catch (_) {}
});

