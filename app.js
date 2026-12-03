const STATIONS = [
    'Bilbo - Abando',
    'Donostia',
    'Gasteiz',
    'Iruñea',
    'Madril - Puerta de Atocha',
    'Madril - Chamartín',
    'Bartzelona - Sants',
    'Valentzia - Joaquín Sorolla',
    'Sevilla - Santa Justa',
    'Zaragoza - Delicias'
];

const state = {
    lang: 'eu',
    tripType: 'roundtrip',
    passengers: { adults: 1, children: 0, pets: 0 },
    filterType: 'ALL',
    currentTrains: [],
    selectedBooking: null,
    selectedCoach: 3,
    isSilentCoach: false,
    selectedSeat: '4A',
    promoApplied: false,
    tickets: {
        RENFE26: {
            locator: 'RENFE26',
            origin: 'Bilbo - Abando',
            dest: 'Madril - Puerta de Atocha',
            depTime: '09:30',
            arrTime: '14:10',
            coach: '03',
            seat: '04A'
        }
    }
};

document.addEventListener('DOMContentLoaded', () => {
    populateStations();
    initDates();
    bindEvents();
    applyLanguage('eu');
    initReveal();
});

// Animación: las secciones aparecen suavemente al bajar con el scroll
function initReveal() {
    const items = document.querySelectorAll('.reveal');
    if (!('IntersectionObserver' in window)) {
        items.forEach(el => el.classList.add('visible'));
        return;
    }
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                observer.unobserve(entry.target);
            }
        });
    }, { threshold: 0.12 });
    items.forEach(el => observer.observe(el));
}

function t(key) {
    return (TRANSLATIONS[state.lang] && TRANSLATIONS[state.lang][key]) || key;
}

function applyLanguage(lang) {
    state.lang = lang;
    document.documentElement.lang = lang;

    document.querySelectorAll('.lang-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.lang === lang);
    });

    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.dataset.i18n;
        if (TRANSLATIONS[lang][key]) {
            el.textContent = TRANSLATIONS[lang][key];
        }
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
        const key = el.dataset.i18nPlaceholder;
        if (TRANSLATIONS[lang][key]) el.placeholder = TRANSLATIONS[lang][key];
    });

    document.querySelectorAll('[data-i18n-aria]').forEach(el => {
        const key = el.dataset.i18nAria;
        if (TRANSLATIONS[lang][key]) el.setAttribute('aria-label', TRANSLATIONS[lang][key]);
    });

    document.querySelectorAll('[data-i18n-title]').forEach(el => {
        const key = el.dataset.i18nTitle;
        if (TRANSLATIONS[lang][key]) el.title = TRANSLATIONS[lang][key];
    });

    document.querySelectorAll('[data-i18n-alt]').forEach(el => {
        const key = el.dataset.i18nAlt;
        if (TRANSLATIONS[lang][key]) el.alt = TRANSLATIONS[lang][key];
    });

    updatePassengerSummary();
    if (!document.getElementById('results-section').classList.contains('hidden')) {
        renderTrains();
    }
}

function populateStations() {
    const originSel = document.getElementById('origin-select');
    const destSel = document.getElementById('dest-select');

    STATIONS.forEach(st => {
        originSel.add(new Option(st, st));
        destSel.add(new Option(st, st));
    });

    originSel.value = 'Bilbo - Abando';
    destSel.value = 'Madril - Puerta de Atocha';
}

function initDates() {
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(today.getDate() + 1);
    const back = new Date(today);
    back.setDate(today.getDate() + 4);

    const departInput = document.getElementById('depart-date');
    const returnInput = document.getElementById('return-date');

    departInput.min = today.toISOString().split('T')[0];
    departInput.value = tomorrow.toISOString().split('T')[0];
    returnInput.min = departInput.value;
    returnInput.value = back.toISOString().split('T')[0];
}

function bindEvents() {
    document.querySelectorAll('.lang-btn').forEach(btn => {
        btn.addEventListener('click', () => applyLanguage(btn.dataset.lang));
    });

    document.querySelectorAll('.trip-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            document.querySelectorAll('.trip-tab').forEach(b => b.classList.remove('active'));
            tab.classList.add('active');
            state.tripType = tab.dataset.tab;

            const form = document.getElementById('search-form');
            const abonos = document.getElementById('abonos-panel');
            const returnBox = document.getElementById('return-date-box');

            if (state.tripType === 'abonos') {
                form.classList.add('hidden');
                abonos.classList.remove('hidden');
            } else {
                form.classList.remove('hidden');
                abonos.classList.add('hidden');
                returnBox.style.opacity = state.tripType === 'oneway' ? '0.4' : '1';
                returnBox.style.pointerEvents = state.tripType === 'oneway' ? 'none' : 'auto';
            }
        });
    });

    document.getElementById('btn-swap').addEventListener('click', () => {
        const o = document.getElementById('origin-select');
        const d = document.getElementById('dest-select');
        [o.value, d.value] = [d.value, o.value];
    });

    const paxBtn = document.getElementById('btn-passengers');
    const paxPop = document.getElementById('passenger-popover');
    paxBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        paxPop.classList.toggle('hidden');
    });

    document.addEventListener('click', (e) => {
        if (!paxPop.contains(e.target) && e.target !== paxBtn) {
            paxPop.classList.add('hidden');
        }
    });

    document.querySelectorAll('.counter button').forEach(btn => {
        btn.addEventListener('click', () => {
            const type = btn.dataset.pax;
            const delta = parseInt(btn.dataset.delta, 10);
            const min = type === 'adults' ? 1 : 0;
            state.passengers[type] = Math.max(min, Math.min(8, state.passengers[type] + delta));
            document.getElementById(`count-${type}`).textContent = state.passengers[type];
            updatePassengerSummary();
        });
    });

    document.getElementById('btn-apply-promo').addEventListener('click', () => {
        const code = document.getElementById('promo-code').value.trim().toUpperCase();
        if (code.length < 4) {
            showToast(state.lang === 'eu' ? 'Sartu gutxienez 4 karaktereko kodea' : 'Introduce un código de al menos 4 caracteres');
            return;
        }
        state.promoApplied = true;
        showToast(state.lang === 'eu' ? `"${code}" kodea aplikatu da (-% 10)` : `Código "${code}" aplicado (-10 %)`);
        if (!document.getElementById('results-section').classList.contains('hidden')) {
            runSearch();
        }
    });

    document.querySelectorAll('.quick-chip, .offer-card').forEach(el => {
        el.addEventListener('click', () => {
            document.getElementById('origin-select').value = el.dataset.orig;
            document.getElementById('dest-select').value = el.dataset.dest;
            runSearch();
        });
    });

    document.getElementById('search-form').addEventListener('submit', (e) => {
        e.preventDefault();
        runSearch();
    });

    document.querySelectorAll('.filter-chip').forEach(chip => {
        chip.addEventListener('click', () => {
            document.querySelectorAll('.filter-chip').forEach(c => c.classList.remove('active'));
            chip.classList.add('active');
            state.filterType = chip.dataset.type;
            renderTrains();
        });
    });

    document.getElementById('sort-select').addEventListener('change', renderTrains);

    document.getElementById('close-seat-modal').addEventListener('click', () => {
        document.getElementById('seat-modal').classList.add('hidden');
    });

    document.querySelectorAll('.coach-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            selectCoach(parseInt(btn.dataset.coach, 10), btn.dataset.silent === 'true');
        });
    });

    document.getElementById('btn-confirm-booking').addEventListener('click', completePurchase);

    document.getElementById('btn-my-trips').addEventListener('click', () => openTripsModal('RENFE26'));
    document.getElementById('close-trips-modal').addEventListener('click', () => {
        document.getElementById('trips-modal').classList.add('hidden');
    });

    document.getElementById('btn-banner-lookup').addEventListener('click', () => {
        const val = document.getElementById('banner-locator-input').value.trim().toUpperCase() || 'RENFE26';
        openTripsModal(val);
    });

    document.getElementById('btn-modal-search').addEventListener('click', () => {
        const val = document.getElementById('modal-locator-input').value.trim().toUpperCase();
        loadTicket(val);
    });

    document.getElementById('btn-change-time').addEventListener('click', changeTicketTime);

    document.getElementById('btn-service-status').addEventListener('click', () => {
        showToast(state.lang === 'eu'
            ? 'Linea guztiak zerbitzuan: Bilbo, Donostia, Gasteiz eta Madril.'
            : 'Todas las líneas operativas: Bilbao, Donostia, Vitoria-Gasteiz y Madrid.');
    });

    document.getElementById('btn-loyalty').addEventListener('click', () => {
        showToast('Más Renfe: 420 puntu erabilgarri / puntos disponibles');
    });
}

function updatePassengerSummary() {
    const { adults, children, pets } = state.passengers;
    const parts = [state.lang === 'eu' ? `${adults} Heldu` : `${adults} Adulto${adults > 1 ? 's' : ''}`];
    if (children > 0) parts.push(state.lang === 'eu' ? `${children} Haur` : `${children} Niño${children > 1 ? 's' : ''}`);
    if (pets > 0) parts.push(state.lang === 'eu' ? `${pets} Mask.` : `${pets} Masc.`);
    document.getElementById('passenger-summary').textContent = parts.join(', ');
}

function runSearch() {
    const orig = document.getElementById('origin-select').value;
    const dest = document.getElementById('dest-select').value;

    if (orig === dest) {
        showToast(state.lang === 'eu' ? 'Jatorria eta helmuga desberdinak izan behar dira' : 'Origen y destino deben ser distintos');
        return;
    }

    const disc = document.getElementById('discount-select').value;
    let factor = 1;
    if (disc === 'dorada') factor = 0.6;
    if (disc === 'joven') factor = 0.7;
    if (disc === 'familia') factor = 0.8;
    if (state.promoApplied) factor *= 0.9;

    const baseTrains = [
        { id: 'Alvia 04120', type: 'Alvia', dep: '07:45', arr: '12:25', mins: 280, base: 34 },
        { id: 'AVE 03092', type: 'AVE', dep: '10:15', arr: '13:45', mins: 210, base: 46 },
        { id: 'Avlo 06140', type: 'Avlo', dep: '14:20', arr: '18:05', mins: 225, base: 22 },
        { id: 'Alvia 04185', type: 'Alvia', dep: '18:10', arr: '22:50', mins: 280, base: 38 }
    ];

    state.currentTrains = baseTrains.map(tr => ({
        ...tr,
        origin: orig,
        dest: dest,
        prices: {
            basic: Math.max(9, Math.round(tr.base * factor)),
            choose: Math.round((tr.base + 12) * factor),
            premium: Math.round((tr.base + 32) * factor)
        }
    }));

    document.getElementById('results-title').textContent = `${orig} → ${dest}`;
    document.getElementById('results-meta').textContent = `${document.getElementById('depart-date').value} · ${document.getElementById('passenger-summary').textContent}`;

    const sec = document.getElementById('results-section');
    sec.classList.remove('hidden');
    renderTrains();
    sec.scrollIntoView({ behavior: 'smooth' });
}

function renderTrains() {
    const container = document.getElementById('trains-container');
    const sortBy = document.getElementById('sort-select').value;

    let list = [...state.currentTrains];
    if (state.filterType !== 'ALL') {
        list = list.filter(tr => tr.type === state.filterType);
    }

    if (sortBy === 'price') list.sort((a, b) => a.prices.basic - b.prices.basic);
    else if (sortBy === 'duration') list.sort((a, b) => a.mins - b.mins);
    else list.sort((a, b) => a.dep.localeCompare(b.dep));

    container.innerHTML = list.map(tr => {
        const hrs = `${Math.floor(tr.mins / 60)}h ${String(tr.mins % 60).padStart(2, '0')}m`;
        return `
            <article class="train-row">
                <div>
                    <span class="train-tag ${tr.type.toLowerCase()}">${tr.id}</span>
                    <div class="schedule-line">
                        <div><strong>${tr.dep}</strong><small>${tr.origin.split('-')[0]}</small></div>
                        <div class="line-track">${hrs}</div>
                        <div><strong>${tr.arr}</strong><small>${tr.dest.split('-')[0]}</small></div>
                    </div>
                </div>
                <div class="fares-trio">
                    <button type="button" class="fare-btn" onclick="openSeatModal('${tr.id}', 'basic')">
                        <span>${t('fare_basic')}</span>
                        <p>${t('fare_basic_desc')}</p>
                        <strong>${tr.prices.basic} €</strong>
                    </button>
                    <button type="button" class="fare-btn recommended" onclick="openSeatModal('${tr.id}', 'choose')">
                        <span>${t('fare_choose')}</span>
                        <p>${t('fare_choose_desc')}</p>
                        <strong>${tr.prices.choose} €</strong>
                    </button>
                    <button type="button" class="fare-btn" onclick="openSeatModal('${tr.id}', 'premium')">
                        <span>${t('fare_premium')}</span>
                        <p>${t('fare_premium_desc')}</p>
                        <strong>${tr.prices.premium} €</strong>
                    </button>
                </div>
            </article>
        `;
    }).join('');
}

window.openSeatModal = function (trainId, fareKey) {
    const train = state.currentTrains.find(tr => tr.id === trainId);
    if (!train) return;

    const unitPrice = train.prices[fareKey];
    const { adults, children, pets } = state.passengers;
    const total = (unitPrice * adults) + (Math.round(unitPrice * 0.6) * children) + (10 * pets);

    state.selectedBooking = { train, fareKey, total };

    document.getElementById('modal-train-badge').textContent = `${train.id} · ${t('fare_' + fareKey).toUpperCase()}`;
    document.getElementById('modal-route-title').textContent = `${train.origin} → ${train.dest}`;
    document.getElementById('sum-time').textContent = `${train.dep} → ${train.arr}`;
    document.getElementById('sum-fare').textContent = t('fare_' + fareKey);
    document.getElementById('sum-pax').textContent = document.getElementById('passenger-summary').textContent;
    document.getElementById('sum-price').textContent = `${total} €`;

    document.getElementById('sum-perks').innerHTML = `
        <li>✓ PlayRenfe Wi-Fi</li>
        <li>✓ ${t('fare_' + fareKey + '_desc')}</li>
    `;

    selectCoach(3, false);
    document.getElementById('seat-modal').classList.remove('hidden');
};

function selectCoach(coachNum, isSilent) {
    state.selectedCoach = coachNum;
    state.isSilentCoach = isSilent;

    document.querySelectorAll('.coach-btn').forEach(btn => {
        btn.classList.toggle('active', parseInt(btn.dataset.coach, 10) === coachNum);
    });

    renderSeatGrid();
    updateSeatLabel();
}

function renderSeatGrid() {
    const grid = document.getElementById('seat-map-grid');
    const busySeats = state.isSilentCoach ? ['1A', '2C', '4B', '5D'] : ['1B', '2D', '3A', '5C'];
    const rows = [1, 2, 3, 4, 5];

    grid.innerHTML = rows.map(r => {
        const makeBtn = code => {
            const busy = busySeats.includes(code);
            const sel = state.selectedSeat === code;
            return `<button type="button" class="seat-item ${busy ? 'busy' : ''} ${sel ? 'selected' : ''}"
                ${busy ? 'disabled' : `onclick="pickSeat('${code}')"`}>${code}</button>`;
        };
        return `
            <div class="seat-row">
                <div class="seat-pair">${makeBtn(r + 'A')}${makeBtn(r + 'B')}</div>
                <small style="color:#999">${r}</small>
                <div class="seat-pair">${makeBtn(r + 'C')}${makeBtn(r + 'D')}</div>
            </div>
        `;
    }).join('');
}

window.pickSeat = function (code) {
    state.selectedSeat = code;
    renderSeatGrid();
    updateSeatLabel();
};

function updateSeatLabel() {
    const coachText = state.lang === 'eu' ? `${state.selectedCoach}. Bagoia` : `Coche ${state.selectedCoach}`;
    document.getElementById('sum-seat').textContent = `${coachText} · ${state.selectedSeat}`;
}

function completePurchase() {
    if (!state.selectedBooking) return;
    const loc = 'RNF' + Math.floor(100 + Math.random() * 899);
    const { train } = state.selectedBooking;

    state.tickets[loc] = {
        locator: loc,
        origin: train.origin,
        dest: train.dest,
        depTime: train.dep,
        arrTime: train.arr,
        coach: String(state.selectedCoach).padStart(2, '0'),
        seat: state.selectedSeat
    };

    document.getElementById('seat-modal').classList.add('hidden');
    showToast(state.lang === 'eu' ? `Txartela prest! Lokailua: ${loc}` : `¡Billete emitido! Localizador: ${loc}`);
    openTripsModal(loc);
}

function openTripsModal(locator) {
    document.getElementById('trips-modal').classList.remove('hidden');
    document.getElementById('modal-locator-input').value = locator;
    loadTicket(locator);
}

function loadTicket(locator) {
    const tk = state.tickets[locator];
    if (!tk) {
        showToast(state.lang === 'eu' ? `Ez da "${locator}" lokailua aurkitu` : `No se encontró el localizador "${locator}"`);
        return;
    }
    document.getElementById('bp-locator').textContent = `${state.lang === 'eu' ? 'LOKAILUA' : 'LOCALIZADOR'}: ${tk.locator}`;
    document.getElementById('bp-dep').textContent = tk.depTime;
    document.getElementById('bp-arr').textContent = tk.arrTime;
    document.getElementById('bp-orig').textContent = tk.origin;
    document.getElementById('bp-dest').textContent = tk.dest;
    document.getElementById('bp-coach').textContent = tk.coach;
    document.getElementById('bp-seat').textContent = tk.seat;
}

function changeTicketTime() {
    const loc = document.getElementById('modal-locator-input').value.trim().toUpperCase();
    const tk = state.tickets[loc];
    if (!tk) return;

    tk.depTime = tk.depTime === '09:30' ? '11:15' : '09:30';
    tk.arrTime = tk.arrTime === '14:10' ? '15:55' : '14:10';
    loadTicket(loc);
    showToast(state.lang === 'eu' ? `Ordua eguneratu da (${tk.depTime})` : `Hora actualizada (${tk.depTime})`);
}

function showToast(text) {
    const stack = document.getElementById('toast-container');
    const el = document.createElement('div');
    el.className = 'toast-msg';
    el.textContent = text;
    stack.appendChild(el);
    setTimeout(() => el.remove(), 3200);
}
