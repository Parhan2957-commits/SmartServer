// --- State Management ---
let state = JSON.parse(localStorage.getItem('smartSaverState')) || {
    goalName: '',
    targetAmount: 0,
    currentAmount: 0,
    currency: 'IDR',
    language: 'id',
    transactions: []
};

let historyChart; // Chart instance

// --- Kamus Bahasa ---
const dictionary = {
    id: {
        app_title: " SmartSaver",
        goal_title: "Tujuan Tabungan",
        goal_placeholder: "Contoh: Beli Laptop Baru",
        target_placeholder: "Target Dana",
        progress_title: "Progres Saat Ini",
        action_title: "Tambah / Tarik Dana",
        amount_placeholder: "Jumlah",
        note_placeholder: "Catatan (Opsional)",
        btn_deposit: "Tambah",
        btn_withdraw: "Tarik",
        tools_title: "Alat Tambahan",
        calc_title: " Kalkulator Mini",
        btn_calculate: "Hitung",
        conv_title: " Kurs Real-time",
        btn_convert: "Cek Kurs",
        history_title: "Riwayat & Grafik"
    },
    en: {
        app_title: " SmartSaver",
        goal_title: "Savings Goal",
        goal_placeholder: "E.g: Buy a New Laptop",
        target_placeholder: "Target Amount",
        progress_title: "Current Progress",
        action_title: "Deposit / Withdraw",
        amount_placeholder: "Amount",
        note_placeholder: "Note (Optional)",
        btn_deposit: "Deposit",
        btn_withdraw: "Withdraw",
        tools_title: "Additional Tools",
        calc_title: " Mini Calculator",
        btn_calculate: "Calculate",
        conv_title: " Real-time Converter",
        btn_convert: "Check Rate",
        history_title: "History & Chart"
    }
};

// --- Inisialisasi ---
document.addEventListener('DOMContentLoaded', () => {
    initUI();
    initChart();
    updateUI();
    applyLanguage();
});

function initUI() {
    // Set values from state
    document.getElementById('goalName').value = state.goalName;
    document.getElementById('targetAmount').value = state.targetAmount || '';
    document.getElementById('currencySelect').value = state.currency;
    document.getElementById('languageSelect').value = state.language;

    // Event Listeners
    document.getElementById('goalName').addEventListener('input', (e) => updateState('goalName', e.target.value));
    document.getElementById('targetAmount').addEventListener('input', (e) => {
        updateState('targetAmount', Number(e.target.value));
        updateUI();
    });
    
    document.getElementById('currencySelect').addEventListener('change', (e) => {
        updateState('currency', e.target.value);
        updateUI();
    });

    document.getElementById('languageSelect').addEventListener('change', (e) => {
        updateState('language', e.target.value);
        applyLanguage();
    });

    document.getElementById('btnDeposit').addEventListener('click', () => handleTransaction('plus'));
    document.getElementById('btnWithdraw').addEventListener('click', () => handleTransaction('minus'));
    
    document.getElementById('btnCalc').addEventListener('click', handleCalculator);
    document.getElementById('btnConvert').addEventListener('click', handleConvert);
}

// --- Core Logic ---
function updateState(key, value) {
    state[key] = value;
    saveState();
}

function saveState() {
    localStorage.setItem('smartSaverState', JSON.stringify(state));
}

function formatMoney(amount) {
    return new Intl.NumberFormat(state.language === 'id' ? 'id-ID' : 'en-US', {
        style: 'currency',
        currency: state.currency,
        minimumFractionDigits: 0
    }).format(amount);
}

function updateUI() {
    // Update Amount Texts
    document.getElementById('currentAmountDisplay').innerText = formatMoney(state.currentAmount);
    document.getElementById('targetAmountDisplay').innerText = formatMoney(state.targetAmount);

    // Update Progress Bar
    let percentage = 0;
    if (state.targetAmount > 0) {
        percentage = (state.currentAmount / state.targetAmount) * 100;
    }
    if (percentage > 100) percentage = 100;
    if (percentage < 0) percentage = 0;

    document.getElementById('progressBar').style.width = `${percentage}%`;
    document.getElementById('percentageDisplay').innerText = `${percentage.toFixed(1)}%`;

    renderHistory();
    updateChartData();
}

// --- Transactions ---
function handleTransaction(type) {
    const amountInput = document.getElementById('transactionAmount');
    const noteInput = document.getElementById('transactionNote');
    const amount = Number(amountInput.value);
    const note = noteInput.value || (state.language === 'id' ? 'Tanpa Catatan' : 'No Note');

    if (!amount || amount <= 0) return alert(state.language === 'id' ? "Masukkan jumlah yang valid!" : "Enter a valid amount!");

    if (type === 'plus') {
        state.currentAmount += amount;
    } else {
        if (state.currentAmount < amount) return alert(state.language === 'id' ? "Saldo tidak cukup!" : "Insufficient funds!");
        state.currentAmount -= amount;
    }

    // Save history
    const date = new Date().toLocaleDateString(state.language === 'id' ? 'id-ID' : 'en-US');
    state.transactions.unshift({ type, amount, note, date, balanceAfter: state.currentAmount });
    
    // Keep only last 50 transactions to save localstorage space
    if(state.transactions.length > 50) state.transactions.pop();

    saveState();
    updateUI();

    // Reset inputs
    amountInput.value = '';
    noteInput.value = '';
}

function renderHistory() {
    const list = document.getElementById('historyList');
    list.innerHTML = '';
    state.transactions.slice(0, 10).forEach(trx => { // Tampilkan 10 terbaru
        const li = document.createElement('li');
        li.className = `history-item ${trx.type}`;
        li.innerHTML = `
            <div class="history-info">
                <strong>${trx.note}</strong>
                <small>${trx.date}</small>
            </div>
            <div class="history-amount" style="color: ${trx.type === 'plus' ? 'var(--success)' : 'var(--danger)'}">
                ${trx.type === 'plus' ? '+' : '-'} ${formatMoney(trx.amount)}
            </div>
        `;
        list.appendChild(li);
    });
}

// --- Chart.js ---
function initChart() {
    const ctx = document.getElementById('historyChart').getContext('2d');
    historyChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: [],
            datasets: [{
                label: 'Saldo',
                data: [],
                borderColor: '#4F46E5',
                backgroundColor: 'rgba(79, 70, 229, 0.2)',
                borderWidth: 2,
                fill: true,
                tension: 0.3
            }]
        },
        options: {
            responsive: true,
            scales: { y: { beginAtZero: true } },
            plugins: { legend: { display: false } }
        }
    });
}

function updateChartData() {
    // Reverse agar yang terlama di kiri, terbaru di kanan
    const recentTrx = [...state.transactions].reverse().slice(-10); 
    
    // Jika kosong, beri nilai default
    if(recentTrx.length === 0) {
        historyChart.data.labels = ['Start'];
        historyChart.data.datasets[0].data = [0];
    } else {
        historyChart.data.labels = recentTrx.map(t => t.date);
        historyChart.data.datasets[0].data = recentTrx.map(t => t.balanceAfter);
    }
    historyChart.update();
}

// --- Fitur Tambahan ---

// 1. Kalkulator
function handleCalculator() {
    const input = document.getElementById('calcInput').value;
    try {
        // Menggunakan Function untuk evaluasi matematika yang aman tanpa eval()
        const result = new Function('return ' + input)();
        document.getElementById('calcResult').innerText = `= ${result}`;
        document.getElementById('calcResult').style.color = 'var(--primary)';
    } catch (e) {
        document.getElementById('calcResult').innerText = state.language === 'id' ? "Format Salah!" : "Invalid Format!";
        document.getElementById('calcResult').style.color = 'var(--danger)';
    }
}

// 2. Konversi Mata Uang
async function handleConvert() {
    const from = document.getElementById('convFrom').value;
    const to = document.getElementById('convTo').value;
    const resEl = document.getElementById('convResult');
    
    resEl.innerText = state.language === 'id' ? "Memuat..." : "Loading...";
    
    try {
        const response = await fetch(`https://api.exchangerate-api.com/v4/latest/${from}`);
        const data = await response.json();
        const rate = data.rates[to];
        resEl.innerText = `1 ${from} = ${rate} ${to}`;
        resEl.style.color = 'var(--success)';
    } catch (error) {
        resEl.innerText = state.language === 'id' ? "Gagal memuat kurs!" : "Failed to load rate!";
        resEl.style.color = 'var(--danger)';
    }
}

// 3. Multi Bahasa
function applyLanguage() {
    const lang = state.language;
    const dict = dictionary[lang];

    // Ganti Text Label
    document.querySelectorAll('[data-lang]').forEach(el => {
        const key = el.getAttribute('data-lang');
        if(key === 'app_title' || key === 'calc_title' || key === 'conv_title') {
            el.innerHTML = el.innerHTML.split(' ')[0] + dict[key]; // Keep icons
        } else {
            el.innerText = dict[key];
        }
    });

    // Ganti Placeholder
    document.querySelectorAll('[data-lang-ph]').forEach(el => {
        const key = el.getAttribute('data-lang-ph');
        el.placeholder = dict[key];
    });

    updateUI(); // Refresh uang dan info
}