const API_URL = "https://script.google.com/macros/s/AKfycbzrBsPjNgsLou3Aw1pgkQ639-6tcuG3AQmXm_sRqyHMCB_3BrfNstUoHl2_TKd8BL5T/exec";

// Format currency
const formatRM = (amount) => {
    return new Intl.NumberFormat('ms-MY', { style: 'currency', currency: 'MYR' }).format(amount);
};

// Format number
const formatNum = (num) => {
    return new Intl.NumberFormat('en-US').format(num);
};

// Format Date
const formatDate = (dateString) => {
    if (!dateString) return "-";
    const d = new Date(dateString);
    return d.toLocaleDateString('ms-MY', { day: '2-digit', month: 'short', year: 'numeric' });
};

async function fetchData() {
    try {
        const response = await fetch(API_URL);
        const json = await response.json();
        
        if (json.data && Array.isArray(json.data)) {
            processDashboard(json.data);
        } else {
            console.error("Format data tidak sah", json);
            alert("Ralat: Format data dari API tidak sah.");
        }
    } catch (error) {
        console.error("Error fetching data:", error);
        alert("Gagal memuat turun data rekod cetakan.");
    }
}

function processDashboard(data) {
    let totalRevenue = 0;
    let totalQuantity = 0;
    
    const clientRevenue = {};
    const categoryCount = {};
    const monthlyRevenue = {};

    // Sort data by date (newest first)
    const sortedData = [...data].sort((a, b) => new Date(b["TARIKH CREATE"]) - new Date(a["TARIKH CREATE"]));

    sortedData.forEach(row => {
        // Safe parsing
        const revenue = parseFloat(row["JUMLAH"]) || 0;
        const quantity = parseInt(row["KUANTITI"]) || 0;
        const client = row["CLIENT"] || "Tidak Diketahui";
        const category = row["KATEGORI BUKU"] || "Lain-lain";
        const month = row["BULAN"];
        const year = row["TAHUN"];

        // Accumulate totals
        totalRevenue += revenue;
        totalQuantity += quantity;

        // Group by Client
        clientRevenue[client] = (clientRevenue[client] || 0) + revenue;

        // Group by Category
        categoryCount[category] = (categoryCount[category] || 0) + 1;

        // Group by Month (using Bulan/Tahun)
        if (month && year) {
            const monthKey = `${month}/${year}`;
            monthlyRevenue[monthKey] = (monthlyRevenue[monthKey] || 0) + revenue;
        }
    });

    // Update KPIs
    document.getElementById('total-revenue').textContent = formatRM(totalRevenue);
    document.getElementById('total-quantity').textContent = formatNum(totalQuantity);
    
    // Find Top Client
    const topClient = Object.keys(clientRevenue).reduce((a, b) => clientRevenue[a] > clientRevenue[b] ? a : b, "-");
    document.getElementById('top-client').textContent = topClient;

    // Find Top Category
    const topCategory = Object.keys(categoryCount).reduce((a, b) => categoryCount[a] > categoryCount[b] ? a : b, "-");
    document.getElementById('top-category').textContent = topCategory;

    // Remove loading classes
    document.querySelectorAll('.kpi-value').forEach(el => el.classList.remove('loading'));

    // Populate Table (Top 10)
    populateTable(sortedData.slice(0, 10));

    // Render Charts
    renderMonthlyChart(monthlyRevenue);
    renderCategoryChart(categoryCount);
    renderClientChart(clientRevenue);
}

function populateTable(rows) {
    const tbody = document.querySelector('#dataTable tbody');
    tbody.innerHTML = '';

    rows.forEach(row => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
            <td>${formatDate(row["TARIKH CREATE"])}</td>
            <td><strong>${row["CLIENT"] || '-'}</strong></td>
            <td>${row["DETAIL"] || '-'}</td>
            <td><span style="background: #E0E7FF; color: #3730A3; padding: 2px 8px; border-radius: 12px; font-size: 0.75rem;">${row["KATEGORI BUKU"] || '-'}</span></td>
            <td>${formatNum(parseInt(row["KUANTITI"]) || 0)}</td>
            <td style="font-weight: 600; color: #059669;">${formatRM(parseFloat(row["JUMLAH"]) || 0)}</td>
        `;
        tbody.appendChild(tr);
    });
}

// Global chart instances to destroy before re-render if needed
let charts = {};

function renderMonthlyChart(data) {
    const ctx = document.getElementById('monthlyChart').getContext('2d');
    
    // Sort keys logically (assuming format M/YYYY)
    const labels = Object.keys(data).sort((a, b) => {
        const [mA, yA] = a.split('/').map(Number);
        const [mB, yB] = b.split('/').map(Number);
        return yA !== yB ? yA - yB : mA - mB;
    });
    const values = labels.map(label => data[label]);

    if(charts.monthly) charts.monthly.destroy();
    
    charts.monthly = new Chart(ctx, {
        type: 'line',
        data: {
            labels: labels,
            datasets: [{
                label: 'Jualan (RM)',
                data: values,
                borderColor: '#4F46E5',
                backgroundColor: 'rgba(79, 70, 229, 0.1)',
                borderWidth: 2,
                fill: true,
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } }
        }
    });
}

function renderCategoryChart(data) {
    const ctx = document.getElementById('categoryChart').getContext('2d');
    
    const labels = Object.keys(data);
    const values = Object.values(data);
    const colors = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899'];

    if(charts.category) charts.category.destroy();

    charts.category = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: values,
                backgroundColor: colors.slice(0, labels.length),
                borderWidth: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '70%',
            plugins: {
                legend: { position: 'right' }
            }
        }
    });
}

function renderClientChart(data) {
    const ctx = document.getElementById('clientChart').getContext('2d');
    
    // Sort by revenue descending
    const sortedClients = Object.entries(data)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 10); // Top 10 only for clarity
        
    const labels = sortedClients.map(item => item[0].length > 20 ? item[0].substring(0, 20) + '...' : item[0]);
    const values = sortedClients.map(item => item[1]);

    if(charts.client) charts.client.destroy();

    charts.client = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Pendapatan (RM)',
                data: values,
                backgroundColor: '#6366F1',
                borderRadius: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                y: { beginAtZero: true }
            }
        }
    });
}

// Init
document.addEventListener('DOMContentLoaded', fetchData);
