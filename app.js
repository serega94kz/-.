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
// ЛОКАЛЬНЫЕ ДАННЫЕ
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

function normalizeState(data) {
  const base = blankState();

  if (!data || typeof data !== 'object') {
    return base;
  }

  return {
    ...base,
    ...data,
    profiles:{
      ...DEFAULTS,
      ...(data.profiles || {})
    },
    overrides:
      data.overrides && typeof data.overrides === 'object'
        ? data.overrides
        : {},
    loaderOverrides:
      data.loaderOverrides && typeof data.loaderOverrides === 'object'
        ? data.loaderOverrides
        : {},
    absences:
      data.absences && typeof data.absences === 'object'
        ? data.absences
        : {}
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
    console.error('Ошибка чтения локальных данных:',e);
    return blankState();
  }
}

function saveState() {
  try {
    localStorage.setItem(
      'grafikSmenPwaData',
      JSON.stringify(state)
    );

    $('saveStatus').textContent =
      'Сохранено ' +
      new Date().toLocaleTimeString('ru-RU',{
        hour:'2-digit',
        minute:'2-digit'
      });
  } catch(error) {
    console.error('Ошибка сохранения:',error);
    showToast('Не удалось сохранить данные');
  }
}

// =====================================================
// ДАТЫ И ГРАФИК 2/2
// =====================================================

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
  if (!$('editDialog').open) $('editDialog').showModal();
}

$('editForm').addEventListener('submit',e=>{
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

// =====================================================
// СТАТИСТИКА
// =====================================================

function renderStats() {
  $('statsYear').textContent = statsYear;
  $('statsTitle').textContent = `Статистика за ${statsYear} год`;

  const groups = [
    {name:'Сергей', type:'warehouse'},
    {name:'Жанат', type:'warehouse'},
    {name:'Басужан', type:'warehouse'},
    {name:'Грузчики — 1 смена', type:'loaders', members:SERGEY_LOADERS},
    {name:'Грузчики — 2 смена', type:'loaders', members:ZHANAT_LOADERS}
  ];

  const header = `
    <tr>
      <th>Сотрудник</th>
      ${MONTHS.map(month=>`<th>${month.slice(0,3)}</th>`).join('')}
    </tr>
  `;

  const rows = groups.map(group=>{
    const monthly = [];

    for (let m=0;m<12;m++) {
      const days = new Date(statsYear,m+1,0).getDate();
      let work = 0;

      for (let d=1;d<=days;d++) {
        const date = new Date(statsYear,m,d);

        if (group.type==='warehouse') {
          if (actualWorkers(date).includes(group.name)) {
            work++;
          }
        } else {
          if (group.members.some(id=>actualLoaders(date).includes(id))) {
            work++;
          }
        }
      }

      const off = days-work;

      monthly.push(`
        <td class="stat-month">
          <span class="stat-work">${work}</span>
          <span class="stat-separator">/</span>
          <span class="stat-off">${off}</span>
        </td>
      `);
    }

    return `
      <tr>
        <td class="stat-person">
          <b>${escapeHtml(group.name)}</b>
        </td>
        ${monthly.join('')}
      </tr>
    `;
  }).join('');

  $('statsContent').innerHTML = `
    <div class="stats-legend">
      <span><b class="stat-work">Рабочие</b></span>
      <span><b class="stat-off">Выходные</b></span>
    </div>

    <div class="stats-table-wrap">
      <table class="stats-table">
        <thead>${header}</thead>
        <tbody>${rows}</tbody>
      </table>
    </div>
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

  $('dialogClose').addEventListener('click',()=>{
    $('editDialog').close();
    dialogAction = null;
  });

  // Настройки открываются без логина и пароля.
  document.querySelectorAll('.nav-btn').forEach(b=>{
    b.addEventListener('click',()=>{
      navigate(b.dataset.page);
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
      .catch(error=>{
        console.error('Service Worker registration error:',error);
      });
  }

  $('saveStatus').textContent = 'Локальное сохранение включено';
}

window.addEventListener('load',init);
