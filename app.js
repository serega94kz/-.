
'use strict';

const $ = id => document.getElementById(id);

const MONTHS = ['Январь','Февраль','Март','Апрель','Май','Июнь','Июль','Август','Сентябрь','Октябрь','Ноябрь','Декабрь'];
const WEEK = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
const VACATION = 'vacation', SICK = 'sick';

const WAREHOUSE = ['Сергей','Жанат','Басужан'];
const SERGEY_LOADERS = ['Диас','Максим','Никита','Рустам'];
const ZHANAT_LOADERS = ['Айдын','Еламан','Жумахмет','Куандык'];
const LOADERS = [...SERGEY_LOADERS,...ZHANAT_LOADERS];
const ALL = [...WAREHOUSE,...LOADERS];

const DEFAULTS = {
  'Координатор':{position:'Координатор по логистике',fullName:'Тайкешев Аскар',employeeNumber:''},
  'Жанат':{position:'Кладовщик',fullName:'Ералина Жанат',employeeNumber:''},
  'Сергей':{position:'Кладовщик',fullName:'Шарафисламов Сергей',employeeNumber:''},
  'Басужан':{position:'Кладовщик',fullName:'Уахит Басужан',employeeNumber:''},
  'Диас':{position:'Грузчик • 1 смена',fullName:'Амангос Диас',employeeNumber:''},
  'Максим':{position:'Грузчик • 1 смена',fullName:'Булыгин Максим',employeeNumber:''},
  'Никита':{position:'Грузчик • 1 смена',fullName:'Булыгин Никита',employeeNumber:''},
  'Рустам':{position:'Грузчик • 1 смена',fullName:'Кабдулов Рустам',employeeNumber:''},
  'Айдын':{position:'Грузчик • 2 смена',fullName:'Сариев Айдын',employeeNumber:''},
  'Еламан':{position:'Грузчик • 2 смена',fullName:'Неталиев Еламан',employeeNumber:''},
  'Жумахмет':{position:'Грузчик • 2 смена',fullName:'Рзагазиев Жумахмет',employeeNumber:''},
  'Куандык':{position:'Грузчик • 2 смена',fullName:'Жармуханов Куандык',employeeNumber:''}
};

const HOLIDAYS = {
  '01-01':'Новый год',
  '01-02':'Новый год',
  '01-07':'Рождество Христово',
  '03-08':'Международный женский день',
  '03-21':'Наурыз мейрамы',
  '03-22':'Наурыз мейрамы',
  '03-23':'Наурыз мейрамы',
  '05-01':'Праздник единства народа Казахстана',
  '05-07':'День защитника Отечества',
  '05-09':'День Победы',
  '07-06':'День столицы',
  '08-30':'День Конституции Республики Казахстан',
  '10-25':'День Республики',
  '12-16':'День Независимости Республики Казахстан'
};

const HOLIDAY_DESCRIPTIONS = {
  'Новый год':'Праздник начала нового календарного года.',
  'Рождество Христово':'Христианский праздник, посвящённый рождению Иисуса Христа.',
  'Международный женский день':'Праздник уважения и признательности женщинам.',
  'Наурыз мейрамы':'Праздник весеннего обновления и начала нового года по восточной традиции.',
  'Праздник единства народа Казахстана':'Государственный праздник дружбы, согласия и единства народа Казахстана.',
  'День защитника Отечества':'Праздник защитников страны и военнослужащих.',
  'День Победы':'День памяти о победе в Великой Отечественной войне.',
  'День столицы':'Государственный праздник, посвящённый столице Казахстана — Астане.',
  'День Конституции Республики Казахстан':'Праздник в честь принятия Конституции Республики Казахстан.',
  'День Республики':'Национальный праздник Республики Казахстан.',
  'День Независимости Республики Казахстан':'Государственный праздник независимости Казахстана.'
};

const today = new Date();

let state = loadState();
let viewYear = today.getFullYear();
let viewMonth = today.getMonth();
let selectedDay = today.getDate();
let statsYear = today.getFullYear();
let currentPage = 'calendar';
let yearMode = false;
let dialogAction = null;

// =====================================================
// FIREBASE AUTHENTICATION
// =====================================================

let settingsUnlocked = false;
let settingsLockResolver = null;

// =====================================================
// FIRESTORE СИНХРОНИЗАЦИЯ
// =====================================================

const CLOUD_COLLECTION = 'shared';
const CLOUD_DOCUMENT = 'main';

let cloudUnsubscribe = null;
let cloudReady = false;
let cloudApplying = false;
let cloudPending = false;
let cloudWriteTimer = null;
let lastCloudJson = '';
let cloudStartedForUid = null;

function cloudStatus(message) {
  const el = $('saveStatus');
  if (el) el.textContent = message;
}

function getCloudDocument() {
  if (!window.firebaseDb) {
    throw new Error('Firestore не подключён. Проверьте index.html');
  }

  return window.firebaseDb
    .collection(CLOUD_COLLECTION)
    .doc(CLOUD_DOCUMENT);
}

function normalizeState(data) {
  const base = blankState();

  if (!data || typeof data !== 'object') {
    return base;
  }

  const result = {
    ...base,
    ...data
  };

  result.profiles = {
    ...DEFAULTS,
    ...(data.profiles || {})
  };

  result.overrides =
    data.overrides && typeof data.overrides === 'object'
      ? data.overrides
      : {};

  result.loaderOverrides =
    data.loaderOverrides && typeof data.loaderOverrides === 'object'
      ? data.loaderOverrides
      : {};

  result.absences =
    data.absences && typeof data.absences === 'object'
      ? data.absences
      : {};

  return result;
}

function saveLocalState() {
  localStorage.setItem(
    'grafikSmenPwaData',
    JSON.stringify(state)
  );
}

function renderAfterCloudLoad() {
  applyTheme();
  renderCalendar();
  renderSelectedDay();

  if (currentPage === 'employees') {
    renderEmployees();
  }

  if (currentPage === 'stats') {
    renderStats();
  }
}

function stopCloudSync() {
  if (cloudUnsubscribe) {
    cloudUnsubscribe();
    cloudUnsubscribe = null;
  }

  cloudReady = false;
  cloudPending = false;
  lastCloudJson = '';
  cloudStartedForUid = null;

  if (cloudWriteTimer) {
    clearTimeout(cloudWriteTimer);
    cloudWriteTimer = null;
  }
}

async function writeCloudState() {
  if (!cloudReady || cloudApplying) return;

  const user = window.firebaseAuth?.currentUser;

  if (!user) return;

  if (!navigator.onLine) {
    cloudPending = true;
    cloudStatus('Сохранено локально • ожидание сети');
    return;
  }

  const currentJson = JSON.stringify(state);

  if (currentJson === lastCloudJson) {
    cloudPending = false;
    return;
  }

  try {
    const doc = getCloudDocument();

    await doc.set({
      state: JSON.parse(currentJson),
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
      updatedBy: user.uid
    });

    lastCloudJson = currentJson;
    cloudPending = false;

    cloudStatus(
      'Синхронизировано ' +
      new Date().toLocaleTimeString('ru-RU',{
        hour:'2-digit',
        minute:'2-digit'
      })
    );

  } catch (error) {
    console.error('Firestore save error:', error);

    cloudPending = true;

    cloudStatus('Локально сохранено • ошибка синхронизации');
  }
}

function scheduleCloudSave() {
  if (!cloudReady || cloudApplying) return;

  cloudPending = true;

  if (cloudWriteTimer) {
    clearTimeout(cloudWriteTimer);
  }

  cloudWriteTimer = setTimeout(() => {
    cloudWriteTimer = null;
    writeCloudState();
  }, 700);
}

function startCloudSync(user) {
  if (!user) return;

  if (cloudStartedForUid === user.uid && cloudUnsubscribe) {
    return;
  }

  stopCloudSync();

  cloudStartedForUid = user.uid;

  cloudStatus('Подключение к облаку...');

  let firstSnapshot = true;

  try {
    const doc = getCloudDocument();

    cloudUnsubscribe = doc.onSnapshot(async snapshot => {
      try {
        if (firstSnapshot) {
          firstSnapshot = false;

          if (snapshot.exists) {
            const remoteData = snapshot.data();
            const remoteState = normalizeState(remoteData.state);
            const remoteJson = JSON.stringify(remoteState);

            cloudApplying = true;

            state = remoteState;
            saveLocalState();

            lastCloudJson = remoteJson;
            cloudPending = false;

            cloudApplying = false;

            renderAfterCloudLoad();

            cloudReady = true;

            cloudStatus('Загружено из облака');

            showToast('График загружен из облака');

          } else {
            // Документ ещё не существует.
            // Первое устройство загружает в облако свои локальные данные.
            cloudReady = true;
            cloudPending = true;

            await writeCloudState();

            showToast('График сохранён в облаке');
          }

          return;
        }

        if (!snapshot.exists) {
          if (cloudPending) {
            await writeCloudState();
          }

          return;
        }

        const remoteData = snapshot.data();
        const remoteState = normalizeState(remoteData.state);
        const remoteJson = JSON.stringify(remoteState);

        // Если пришла наша собственная запись, ничего не перерисовываем.
        if (remoteJson === JSON.stringify(state)) {
          lastCloudJson = remoteJson;
          cloudPending = false;
          cloudReady = true;
          cloudStatus('Синхронизировано');
          return;
        }

        // Если на этом устройстве есть ещё не отправленные изменения,
        // отправляем их, а не заменяем локальную версию.
        if (cloudPending) {
          await writeCloudState();
          return;
        }

        cloudApplying = true;

        state = remoteState;
        saveLocalState();

        lastCloudJson = remoteJson;

        cloudApplying = false;
        cloudReady = true;

        renderAfterCloudLoad();

        cloudStatus(
          'Обновлено из облака ' +
          new Date().toLocaleTimeString('ru-RU',{
            hour:'2-digit',
            minute:'2-digit'
          })
        );

        showToast('Получены изменения с другого устройства');

      } catch (error) {
        cloudApplying = false;
        console.error('Firestore snapshot error:', error);
        cloudStatus('Ошибка получения данных');
      }

    }, error => {
      console.error('Firestore listener error:', error);

      cloudStatus('Нет связи с облаком');
    });

  } catch (error) {
    console.error('Firestore initialization error:', error);
    cloudStatus('Ошибка подключения к облаку');
  }
}

function setupCloudAuthentication() {
  if (!window.firebaseAuth) {
    console.error('Firebase Auth не подключён');
    return;
  }

  window.firebaseAuth.onAuthStateChanged(user => {
    if (user) {
      startCloudSync(user);
    } else {
      stopCloudSync();
      cloudStatus('Локальное сохранение');
    }
  });
}

window.addEventListener('online', () => {
  if (cloudPending && cloudReady) {
    writeCloudState();
  }
});

// =====================================================
// ВХОД В НАСТРОЙКИ
// =====================================================

function requestSettingsAccess() {
  return new Promise(resolve => {
    settingsLockResolver = resolve;

    let dialog = $('settingsPasswordDialog');

    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.id = 'settingsPasswordDialog';

      dialog.style.cssText = `
        width:min(90%,360px);
        border:0;
        border-radius:18px;
        padding:24px;
        color:var(--text,#222);
        background:var(--card,#fff);
        box-shadow:0 15px 50px #0005;
      `;

      dialog.innerHTML = `
        <form id="settingsPasswordForm">
          <h2 style="margin:0 0 12px">
            Вход в настройки
          </h2>

          <p>
            Введите данные пользователя Firebase.
          </p>

          <input
            id="settingsEmailInput"
            type="email"
            autocomplete="username"
            placeholder="Электронная почта"
            required
            style="
              box-sizing:border-box;
              width:100%;
              padding:13px;
              border-radius:10px;
              margin-bottom:10px;
            "
          >

          <input
            id="settingsPasswordInput"
            type="password"
            autocomplete="current-password"
            placeholder="Пароль"
            required
            style="
              box-sizing:border-box;
              width:100%;
              padding:13px;
              border-radius:10px;
              margin-bottom:10px;
            "
          >

          <p
            id="settingsPasswordError"
            style="
              color:#e05252;
              min-height:20px;
              font-size:13px;
            "
          ></p>

          <div style="display:flex;gap:10px">
            <button
              type="button"
              id="settingsPasswordCancel"
              style="flex:1;padding:12px"
            >
              Отмена
            </button>

            <button
              type="submit"
              id="settingsPasswordSubmit"
              style="flex:1;padding:12px"
            >
              Войти
            </button>
          </div>
        </form>
      `;

      document.body.append(dialog);

      dialog.addEventListener('close', () => {
        if (settingsLockResolver) {
          const resolver = settingsLockResolver;
          settingsLockResolver = null;
          resolver(false);
        }
      });

      $('settingsPasswordCancel').addEventListener('click', () => {
        dialog.close();
      });

      $('settingsPasswordForm').addEventListener('submit', async e => {
        e.preventDefault();

        const email = $('settingsEmailInput').value.trim();
        const password = $('settingsPasswordInput').value;
        const error = $('settingsPasswordError');
        const submit = $('settingsPasswordSubmit');

        error.textContent = '';
        submit.disabled = true;
        submit.textContent = 'Проверка...';

        try {
          if (!window.firebaseReady || !window.firebaseLogin) {
            throw new Error('Firebase не подключён');
          }

          await window.firebaseReady;
          await window.firebaseLogin(email, password);

          const resolver = settingsLockResolver;
          settingsLockResolver = null;

          if (resolver) resolver(true);

          $('settingsPasswordInput').value = '';
          dialog.close();

        } catch (err) {
          console.error('Firebase login error:', err);

          const code = err.code || '';

          if (
            code === 'auth/invalid-credential' ||
            code === 'auth/wrong-password' ||
            code === 'auth/user-not-found'
          ) {
            error.textContent = 'Неверная почта или пароль';
          } else if (code === 'auth/too-many-requests') {
            error.textContent = 'Слишком много попыток. Попробуйте позже';
          } else if (code === 'auth/network-request-failed') {
            error.textContent = 'Нет подключения к интернету';
          } else {
            error.textContent = 'Ошибка входа. Проверьте Firebase';
          }

        } finally {
          submit.disabled = false;
          submit.textContent = 'Войти';
        }
      });
    }

    $('settingsEmailInput').value = '';
    $('settingsPasswordInput').value = '';
    $('settingsPasswordError').textContent = '';

    dialog.showModal();
    $('settingsEmailInput').focus();
  });
}

// =====================================================
// ОСНОВНЫЕ ДАННЫЕ
// =====================================================

function blankState() {
  return {
    dark:false,
    manualEditing:false,
    mainLabelTop:'ГРАФИК',
    mainLabelBottom:'СМЕННОСТИ',
    profiles:structuredClone(DEFAULTS),
    overrides:{},
    loaderOverrides:{},
    absences:{}
  };
}

function loadState() {
  try {
    const saved = JSON.parse(
      localStorage.getItem('grafikSmenPwaData') || 'null'
    );

    if (!saved) return blankState();

    return normalizeState(saved);

  } catch(e) {
    return blankState();
  }
}

function saveState() {
  saveLocalState();

  $('saveStatus').textContent =
    'Сохранено ' +
    new Date().toLocaleTimeString('ru-RU',{
      hour:'2-digit',
      minute:'2-digit'
    });

  scheduleCloudSave();
}

function dateKey(y,m,d) {
  return `${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`;
}

function parseKey(key) {
  const [y,m,d] = key.split('-').map(Number);
  return new Date(y,m-1,d);
}

function cycle(date) {
  const anchor = Date.UTC(2026,11,1);
  const current = Date.UTC(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  );

  return ((Math.floor((current-anchor)/86400000)%4)+4)%4;
}

function defaultWorkers(date) {
  const c = cycle(date), a = [];

  if (c===0||c===3) a.push('Сергей');
  if (c===1||c===2) a.push('Жанат');
  if (c===0||c===1) a.push('Басужан');

  return a;
}

function scheduledLoaders(date) {
  return (cycle(date)===0||cycle(date)===3)
    ? SERGEY_LOADERS
    : ZHANAT_LOADERS;
}

function isSergeyWorkday(date) {
  return cycle(date)===0||cycle(date)===3;
}

function replacementWorker(absent) {
  return absent==='Сергей'||absent==='Жанат'
    ? 'Басужан'
    : absent==='Басужан'
      ? 'Сергей'
      : null;
}

function actualWorkers(date) {
  const key = dateKey(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  );

  const absent = WAREHOUSE.filter(
    n => state.absences[`${key}|${n}`]
  );

  if (Object.prototype.hasOwnProperty.call(state.overrides,key)) {
    return (state.overrides[key]||[])
      .filter(n => !state.absences[`${key}|${n}`]);
  }

  let scheduled = defaultWorkers(date)
    .filter(n => !state.absences[`${key}|${n}`]);

  if (!absent.length||absent.length>1) return scheduled;

  const substitute = replacementWorker(absent[0]);

  if (!substitute||state.absences[`${key}|${substitute}`]) {
    return scheduled;
  }

  if (substitute==='Басужан') {
    const base = scheduled.filter(n => n!=='Басужан');

    return isSergeyWorkday(date)
      ? [...base,'Басужан']
      : base;
  }

  if (substitute==='Сергей') {
    return isSergeyWorkday(date)
      ? [...new Set([...scheduled,'Сергей'])]
      : scheduled;
  }

  return scheduled;
}

function actualLoaders(date) {
  const key = dateKey(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  );

  const scheduled =
    state.loaderOverrides[key] || scheduledLoaders(date);

  return scheduled.filter(
    n => !state.absences[`${key}|${n}`]
  );
}

function statusFor(date,id) {
  const key = dateKey(
    date.getFullYear(),
    date.getMonth(),
    date.getDate()
  );

  const absence = state.absences[`${key}|${id}`];

  if (absence===VACATION) return 'Отпуск';
  if (absence===SICK) return 'Больничный';

  const working = WAREHOUSE.includes(id)
    ? actualWorkers(date).includes(id)
    : actualLoaders(date).includes(id);

  return working ? 'На смене' : 'Выходной';
}

function shortName(id) {
  return (state.profiles[id]?.fullName||id)
    .trim()
    .split(/\s+/)
    .at(-1)||id;
}

function holiday(date) {
  return HOLIDAYS[
    `${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')}`
  ]||'';
}

function escapeHtml(s) {
  return String(s??'').replace(/[&<>"']/g,c=>({
    '&':'&amp;',
    '<':'&lt;',
    '>':'&gt;',
    '"':'&quot;',
    "'":'&#39;'
  }[c]));
}

function applyTheme() {
  document.body.classList.toggle('dark',!!state.dark);

  $('darkToggle').checked = !!state.dark;
  $('brandTop').textContent = state.mainLabelTop;
  $('brandBottom').textContent = state.mainLabelBottom;
  $('labelTop').value = state.mainLabelTop;
  $('labelBottom').value = state.mainLabelBottom;
  $('manualToggle').checked = !!state.manualEditing;
}

function showToast(message) {
  const t = $('toast');

  t.textContent = message;
  t.classList.add('show');

  clearTimeout(showToast.timer);

  showToast.timer = setTimeout(
    () => t.classList.remove('show'),
    2200
  );
}

// =====================================================
// КАЛЕНДАРЬ
// =====================================================

function renderCalendar() {
  const first = new Date(viewYear,viewMonth,1);
  const offset = (first.getDay()+6)%7;
  const count = new Date(viewYear,viewMonth+1,0).getDate();

  $('monthTitle').textContent =
    `${MONTHS[viewMonth]} ${viewYear}`;

  $('calendarGrid').innerHTML = '';

  for (let i=0;i<offset;i++) {
    const b = document.createElement('div');
    b.className = 'day-cell outside';
    $('calendarGrid').append(b);
  }

  for (let day=1;day<=count;day++) {
    const date = new Date(viewYear,viewMonth,day);
    const key = dateKey(viewYear,viewMonth,day);
    const workers = actualWorkers(date);

    const absences = ALL.filter(
      id => state.absences[`${key}|${id}`]
    );

    const cell = document.createElement('button');

    cell.className =
      'day-cell' +
      (day===selectedDay?' selected':'') +
      (date.toDateString()===today.toDateString()?' today':'') +
      (absences.some(id=>state.absences[`${key}|${id}`]===SICK)
        ? ' has-sick'
        : '');

    const hol = holiday(date);

    cell.innerHTML = `
      ${hol?'<i class="holiday-mark"></i>':''}
      <span class="day-number">${day}</span>
      ${absences.length
        ? `<span class="day-absence">${
            absences.some(id=>state.absences[`${key}|${id}`]===SICK)
              ? 'Б'
              : 'О'
          }</span>`
        : ''}
      <div class="day-names">
        ${workers.map(n=>`
          <span class="day-name ${n.toLowerCase()}">
            ${escapeHtml(shortName(n))}
          </span>
        `).join('')}
      </div>
    `;

    cell.addEventListener('click',()=>{
      selectedDay = day;
      renderCalendar();
      renderSelectedDay();
    });

    $('calendarGrid').append(cell);
  }

  while ($('calendarGrid').children.length%7!==0) {
    const b = document.createElement('div');
    b.className = 'day-cell outside';
    $('calendarGrid').append(b);
  }

  $('monthView').classList.toggle('hidden',yearMode);
  $('yearView').classList.toggle('hidden',!yearMode);

  if (yearMode) renderYear();
}

function renderSelectedDay() {
  const date = new Date(viewYear,viewMonth,selectedDay);
  const key = dateKey(viewYear,viewMonth,selectedDay);
  const hol = holiday(date);

  $('selectedDateTitle').textContent =
    date.toLocaleDateString('ru-RU',{
      weekday:'long',
      day:'numeric',
      month:'long',
      year:'numeric'
    });

  $('holidayBadge').classList.toggle('hidden',!hol);

  $('holidayName').textContent = hol
    ? (HOLIDAY_DESCRIPTIONS[hol]||
       'Государственный праздник Республики Казахстан.')
    : '';

  const wh = actualWorkers(date);

  $('warehouseList').innerHTML =
    WAREHOUSE.map(id=>workerRow(id,date,wh.includes(id))).join('');

  const loaders = actualLoaders(date);

  $('loaderList').innerHTML =
    LOADERS.map(id=>workerRow(id,date,loaders.includes(id))).join('');

  document.querySelectorAll('[data-absence-worker]')
    .forEach(el=>el.addEventListener('click',()=>{
      openAbsenceDialog(el.dataset.absenceWorker);
    }));

  $('editWarehouseDay').disabled = !state.manualEditing;
  $('editLoaderDay').disabled = !state.manualEditing;

  $('editWarehouseDay').style.opacity =
    state.manualEditing?'1':'.45';

  $('editLoaderDay').style.opacity =
    state.manualEditing?'1':'.45';
}

function workerRow(id,date,working) {
  const status = statusFor(date,id);

  const type =
    status==='Отпуск'?'vacation':
    status==='Больничный'?'sick':
    working?'':'off';

  const profile = state.profiles[id]||{};

  return `
    <div class="worker-row">
      <div class="worker-main">
        <b>${escapeHtml(shortName(id))}</b>
        <small>${escapeHtml(profile.position||'')}</small>
      </div>
      <span class="status ${type}">${status}</span>
      <button class="text-btn"
              data-absence-worker="${escapeHtml(id)}">
        Отметить
      </button>
    </div>
  `;
}

function renderYear() {
  const root = $('yearView');
  root.innerHTML = '';

  for (let m=0;m<12;m++) {
    const box = document.createElement('div');

    box.className = 'card mini-month';

    const ym = new Date(viewYear,m,1);
    const offset = (ym.getDay()+6)%7;
    const n = new Date(viewYear,m+1,0).getDate();

    box.innerHTML = `
      <h3>${MONTHS[m]}</h3>
      <div class="mini-days">
        ${WEEK.map(w=>`<span>${w[0]}</span>`).join('')}
        ${Array(offset).fill('<span></span>').join('')}
        ${Array.from({length:n},(_,i)=>`
          <button
            data-mini-day="${i+1}"
            data-mini-month="${m}"
            class="${viewMonth===m&&selectedDay===i+1?'selected':''}"
          >${i+1}</button>
        `).join('')}
      </div>
    `;

    box.querySelector('h3').addEventListener('click',()=>{
      viewMonth = m;
      selectedDay = 1;
      yearMode = false;
      renderCalendar();
      renderSelectedDay();
    });

    box.querySelectorAll('button').forEach(b=>{
      b.addEventListener('click',()=>{
        viewMonth = m;
        selectedDay = Number(b.dataset.miniDay);
        yearMode = false;
        renderCalendar();
        renderSelectedDay();
      });
    });

    root.append(box);
  }
}

function goMonth(delta) {
  const d = new Date(viewYear,viewMonth+delta,1);

  viewYear = d.getFullYear();
  viewMonth = d.getMonth();
  selectedDay = 1;

  renderCalendar();
  renderSelectedDay();
}

// =====================================================
// НАВИГАЦИЯ
// =====================================================

function navigate(page) {
  currentPage = page;

  document.querySelectorAll('.page').forEach(p=>{
    p.classList.toggle('active',p.id===`page-${page}`);
  });

  document.querySelectorAll('.nav-btn').forEach(b=>{
    b.classList.toggle('active',b.dataset.page===page);
  });

  $('pageTitle').textContent = ({
    calendar:'Календарь смен',
    employees:'Сотрудники',
    stats:'Статистика',
    settings:'Настройки'
  })[page];

  if (page==='employees') renderEmployees();
  if (page==='stats') renderStats();
}

// =====================================================
// СОТРУДНИКИ
// =====================================================

function renderEmployees() {
  const groups = [
    ['Координатор',['Координатор']],
    ['Кладовщики',WAREHOUSE],
    ['Грузчики — 1 смена',SERGEY_LOADERS],
    ['Грузчики — 2 смена',ZHANAT_LOADERS]
  ];

  $('employeeGroups').innerHTML = groups.map(([title,ids])=>`
    <div class="card employee-group">
      <h3>${title}</h3>
      ${ids.map(id=>{
        const p = state.profiles[id]||{};

        return `
          <div class="employee-item">
            <div>
              <b>${escapeHtml(p.fullName||id)}</b>
              <small>
                ${escapeHtml(p.position||'')}
                ${p.employeeNumber
                  ? ` · № ${escapeHtml(p.employeeNumber)}`
                  : ''}
              </small>
            </div>
            <button class="btn soft"
                    data-edit-employee="${escapeHtml(id)}">
              Изменить
            </button>
          </div>
        `;
      }).join('')}
    </div>
  `).join('');

  document.querySelectorAll('[data-edit-employee]')
    .forEach(b=>b.addEventListener('click',()=>{
      openEmployeeDialog(b.dataset.editEmployee);
    }));
}

function openDialog(title,body,saveText,handler,eyebrow='РЕДАКТИРОВАНИЕ') {
  $('dialogTitle').textContent = title;
  $('dialogEyebrow').textContent = eyebrow;
  $('dialogBody').innerHTML = body;
  $('dialogSave').textContent = saveText;

  dialogAction = handler;
}

$('editForm').addEventListener('submit',e=>{
  if (e.submitter?.value==='cancel') return;

  e.preventDefault();

  if (dialogAction) {
    const ok = dialogAction();

    if (ok!==false) {
      $('editDialog').close();
      dialogAction = null;
    }
  }
});

function openEmployeeDialog(id) {
  const p = state.profiles[id]||{
    position:'',
    fullName:'',
    employeeNumber:''
  };

  openDialog(
    'Карточка сотрудника',
    `
      <label class="form-label">
        ФИО
        <input id="editFullName"
               class="field"
               value="${escapeHtml(p.fullName)}">
      </label>

      <label class="form-label">
        Должность
        <input id="editPosition"
               class="field"
               value="${escapeHtml(p.position)}">
      </label>

      <label class="form-label">
        Номер сотрудника
        <input id="editNumber"
               class="field"
               value="${escapeHtml(p.employeeNumber||'')}">
      </label>
    `,
    'Сохранить',
    ()=>{
      const fullName = $('editFullName').value.trim();
      const position = $('editPosition').value.trim();

      if (!fullName||!position) {
        showToast('Заполните ФИО и должность');
        return false;
      }

      state.profiles[id] = {
        fullName,
        position,
        employeeNumber:$('editNumber').value.trim()
      };

      saveState();
      renderEmployees();
      renderSelectedDay();

      showToast('Данные сотрудника сохранены');
    },
    id.toUpperCase()
  );
}

// =====================================================
// ОТПУСК И БОЛЬНИЧНЫЙ
// =====================================================

function openAbsenceDialog(preselected='') {
  const date = dateKey(viewYear,viewMonth,selectedDay);

  const opts = ALL.map(id=>`
    <option value="${id}" ${id===preselected?'selected':''}>
      ${escapeHtml(shortName(id))} — ${escapeHtml(state.profiles[id]?.position||'')}
    </option>
  `).join('');

  openDialog(
    'Отпуск или больничный',
    `
      <label class="form-label">
        Сотрудник
        <select id="absenceEmployee" class="field">
          ${opts}
        </select>
      </label>

      <div class="date-pair">
        <label class="form-label">
          С даты
          <input id="absenceStart"
                 type="date"
                 class="field"
                 value="${date}">
        </label>

        <label class="form-label">
          По дату
          <input id="absenceEnd"
                 type="date"
                 class="field"
                 value="${date}">
        </label>
      </div>

      <div class="setting-note">
        Период включительный: первая и последняя даты тоже отмечаются.
      </div>

      <button type="button"
              id="removeAbsence"
              class="btn danger-outline">
        Снять отметку за выбранную дату
      </button>
    `,
    'Применить',
    ()=>{
      const id = $('absenceEmployee').value;
      const start = $('absenceStart').value;
      const end = $('absenceEnd').value;

      if (!start||!end||start>end) {
        showToast('Проверьте даты периода');
        return false;
      }

      const status =
        document.querySelector('input[name="absenceType"]:checked')?.value
        || VACATION;

      let d = new Date(`${start}T12:00:00`);
      const last = new Date(`${end}T12:00:00`);
      let guard = 0;

      while (d<=last&&guard++<400) {
        const key = dateKey(
          d.getFullYear(),
          d.getMonth(),
          d.getDate()
        );

        state.absences[`${key}|${id}`] = status;
        d.setDate(d.getDate()+1);
      }

      saveState();
      renderCalendar();
      renderSelectedDay();

      showToast(
        status===VACATION
          ? 'Отпуск отмечен'
          : 'Больничный отмечен'
      );
    },
    'УПРАВЛЕНИЕ ОТСУТСТВИЕМ'
  );

  $('dialogBody').insertAdjacentHTML(
    'beforeend',
    `
      <div class="check-list">
        <label class="check-item">
          <input type="radio"
                 name="absenceType"
                 value="vacation"
                 checked>
          Отпуск
        </label>

        <label class="check-item">
          <input type="radio"
                 name="absenceType"
                 value="sick">
          Больничный
        </label>
      </div>
    `
  );

  $('removeAbsence').addEventListener('click',()=>{
    const id = $('absenceEmployee').value;

    delete state.absences[`${date}|${id}`];

    saveState();
    $('editDialog').close();

    renderCalendar();
    renderSelectedDay();

    showToast('Отметка за выбранную дату снята');
  });
}

// =====================================================
// РЕДАКТИРОВАНИЕ СОСТАВА СМЕН
// =====================================================

function openShiftDialog(type) {
  if (!state.manualEditing) {
    showToast('Сначала включите ручное редактирование в настройках');
    return;
  }

  const date = new Date(viewYear,viewMonth,selectedDay);
  const key = dateKey(viewYear,viewMonth,selectedDay);

  const isWh = type==='warehouse';
  const ids = isWh?WAREHOUSE:LOADERS;

  const current = isWh
    ? (state.overrides[key]??defaultWorkers(date))
    : (state.loaderOverrides[key]??scheduledLoaders(date));

  const body = `
    <div class="setting-note">
      Изменение применяется только к ${date.toLocaleDateString('ru-RU')}.
    </div>

    <div class="check-list">
      ${ids.map(id=>`
        <label class="check-item">
          <input type="checkbox"
                 name="shiftMember"
                 value="${id}"
                 ${current.includes(id)?'checked':''}>
          ${escapeHtml(shortName(id))}
        </label>
      `).join('')}
    </div>
  `;

  openDialog(
    isWh
      ? 'Состав смены кладовщиков'
      : 'Состав смены грузчиков',
    body,
    'Сохранить',
    ()=>{
      const selected = [
        ...document.querySelectorAll('input[name="shiftMember"]:checked')
      ].map(x=>x.value);

      if (isWh) state.overrides[key] = selected;
      else state.loaderOverrides[key] = selected;

      saveState();
      renderCalendar();
      renderSelectedDay();

      showToast('Состав смены обновлён');
    },
    'РУЧНОЕ РЕДАКТИРОВАНИЕ'
  );
}

function resetDay() {
  const key = dateKey(viewYear,viewMonth,selectedDay);

  delete state.overrides[key];
  delete state.loaderOverrides[key];

  ALL.forEach(id=>{
    delete state.absences[`${key}|${id}`];
  });

  saveState();
  renderCalendar();
  renderSelectedDay();

  showToast('День возвращён к графику 2/2');
}

// =====================================================
// СТАТИСТИКА
// =====================================================

function renderStats() {
  $('statsYear').textContent = statsYear;
  $('statsTitle').textContent = `Статистика за ${statsYear} год`;

  const people = [...WAREHOUSE,...LOADERS];

  const rows = people.map(id=>{
    let work = 0, vac = 0, sick = 0;

    for (let m=0;m<12;m++) {
      const n = new Date(statsYear,m+1,0).getDate();

      for (let d=1;d<=n;d++) {
        const date = new Date(statsYear,m,d);
        const key = dateKey(statsYear,m,d);
        const absence = state.absences[`${key}|${id}`];

        if (absence===VACATION) vac++;
        else if (absence===SICK) sick++;
        else if (
          WAREHOUSE.includes(id)
            ? defaultWorkers(date).includes(id)
            : scheduledLoaders(date).includes(id)
        ) {
          work++;
        }
      }
    }

    const total =
      new Date(statsYear,11,31)-new Date(statsYear,0,1);

    const days = Math.round(total/86400000)+1;

    return `
      <tr>
        <td>
          <b>${escapeHtml(shortName(id))}</b>
          <small>${escapeHtml(state.profiles[id]?.position||'')}</small>
        </td>
        <td class="stat-work">${work}</td>
        <td>${Math.max(0,days-work-vac-sick)}</td>
        <td class="stat-vac">${vac}</td>
        <td class="stat-sick">${sick}</td>
      </tr>
    `;
  }).join('');

  $('statsContent').innerHTML = `
    <table class="stats-table">
      <thead>
        <tr>
          <th>Сотрудник</th>
          <th>Работа</th>
          <th>Выходные</th>
          <th>Отпуск</th>
          <th>Больничный</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

// =====================================================
// ЭКСПОРТ И РЕЗЕРВНОЕ КОПИРОВАНИЕ
// =====================================================

function exportBackup() {
  const blob = new Blob(
    [JSON.stringify(state,null,2)],
    {type:'application/json'}
  );

  downloadBlob(
    blob,
    `grafik-smen-backup-${new Date().toISOString().slice(0,10)}.json`
  );
}

function downloadBlob(blob,name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');

  a.href = url;
  a.download = name;
  a.click();

  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

function exportCsv() {
  const days = new Date(viewYear,viewMonth+1,0).getDate();

  const lines = [[
    'Сотрудник',
    ...Array.from({length:days},(_,i)=>i+1)
  ].join(';')];

  for (const id of WAREHOUSE) {
    const cells = [state.profiles[id]?.fullName||id];

    for (let d=1;d<=days;d++) {
      const date = new Date(viewYear,viewMonth,d);

      cells.push(
        actualWorkers(date).includes(id)?'11':''
      );
    }

    lines.push(
      cells.map(v=>`"${String(v).replaceAll('"','""')}"`).join(';')
    );
  }

  const blob = new Blob(
    ['\ufeff'+lines.join('\r\n')],
    {type:'text/csv;charset=utf-8'}
  );

  downloadBlob(
    blob,
    `График_кладовщиков_${viewYear}-${String(viewMonth+1).padStart(2,'0')}.csv`
  );
}

function restoreBackup(file) {
  const reader = new FileReader();

  reader.onload = ()=>{
    try {
      const parsed = JSON.parse(reader.result);

      if (!parsed||typeof parsed!=='object') {
        throw new Error('bad');
      }

      state = normalizeState(parsed);

      saveState();
      applyTheme();
      renderCalendar();
      renderSelectedDay();
      renderEmployees();
      renderStats();

      showToast('Резервная копия восстановлена');

    } catch(e) {
      showToast('Не удалось прочитать резервную копию');
    }
  };

  reader.readAsText(file);
}

// =====================================================
// ЗАПУСК ПРИЛОЖЕНИЯ
// =====================================================

function init() {
  applyTheme();
  renderCalendar();
  renderSelectedDay();

  // Слушаем вход и выход пользователя Firebase.
  setupCloudAuthentication();

  // Настройки открываются только после проверки Firebase.
  document.querySelectorAll('.nav-btn').forEach(b=>{
    b.addEventListener('click',async ()=>{
      const page = b.dataset.page;

      if (page==='settings'&&!settingsUnlocked) {
        const allowed = await requestSettingsAccess();

        if (!allowed) return;

        settingsUnlocked = true;
      }

      navigate(page);
    });
  });

  $('prevMonth').addEventListener('click',()=>goMonth(-1));
  $('nextMonth').addEventListener('click',()=>goMonth(1));

  $('monthTitle').addEventListener('click',()=>{
    yearMode = !yearMode;
    renderCalendar();
  });

  $('yearToggle').addEventListener('click',()=>{
    yearMode = !yearMode;
    renderCalendar();
  });

  $('todayBtn').addEventListener('click',()=>{
    viewYear = today.getFullYear();
    viewMonth = today.getMonth();
    selectedDay = today.getDate();
    yearMode = false;

    renderCalendar();
    renderSelectedDay();
  });

  $('themeBtn').addEventListener('click',()=>{
    state.dark = !state.dark;
    saveState();
    applyTheme();
  });

  $('absenceBtn').addEventListener('click',()=>{
    openAbsenceDialog();
  });

  $('editWarehouseDay').addEventListener('click',()=>{
    openShiftDialog('warehouse');
  });

  $('editLoaderDay').addEventListener('click',()=>{
    openShiftDialog('loaders');
  });

  $('resetDayBtn').addEventListener('click',resetDay);

  $('statsPrev').addEventListener('click',()=>{
    statsYear--;
    renderStats();
  });

  $('statsNext').addEventListener('click',()=>{
    statsYear++;
    renderStats();
  });

  $('darkToggle').addEventListener('change',e=>{
    state.dark = e.target.checked;
    saveState();
    applyTheme();
  });

  $('manualToggle').addEventListener('change',e=>{
    state.manualEditing = e.target.checked;

    saveState();
    renderSelectedDay();

    showToast(
      state.manualEditing
        ? 'Ручное редактирование включено'
        : 'Ручное редактирование выключено'
    );
  });

  $('saveLabels').addEventListener('click',()=>{
    state.mainLabelTop =
      $('labelTop').value.trim()||'ГРАФИК';

    state.mainLabelBottom =
      $('labelBottom').value.trim()||'СМЕННОСТИ';

    saveState();
    applyTheme();

    showToast('Надписи сохранены');
  });

  $('backupExport').addEventListener('click',exportBackup);

  $('backupImport').addEventListener('change',e=>{
    if (e.target.files[0]) {
      restoreBackup(e.target.files[0]);
    }

    e.target.value = '';
  });

  $('csvExport').addEventListener('click',exportCsv);

  $('clearData').addEventListener('click',()=>{
    if (
      confirm(
        'Удалить все сохранённые настройки, изменения смен и отметки отпусков/больничных?'
      )
    ) {
      state = blankState();

      saveState();
      applyTheme();
      renderCalendar();
      renderSelectedDay();
      renderEmployees();
      renderStats();

      showToast('Данные сброшены');
    }
  });

  if (
    'serviceWorker' in navigator &&
    /^https?:$/.test(location.protocol)
  ) {
    navigator.serviceWorker
      .register('./service-worker.js')
      .catch(()=>{});
  }
}

// Ждём Firebase перед запуском приложения.
window.addEventListener('load', async () => {
  try {
    if (!window.firebaseReady) {
      throw new Error('Firebase не подключён в index.html');
    }

    await window.firebaseReady;

    if (!window.firebaseAuth || !window.firebaseDb) {
      throw new Error(
        'Не найдены Firebase Auth или Firestore. Проверьте index.html'
      );
    }

    init();

  } catch (error) {
    console.error('Firebase initialization error:', error);
    alert('Не удалось подключить Firebase. Проверьте интернет и настройки Firebase.');
  }
});
