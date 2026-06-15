/************************************************************
 * PAYROLL SYSTEM - SINGLE APP ENGINE (MODULAR STYLE)
 ************************************************************/

/* =========================
   GLOBAL STATE (ROOT VAR)
========================= */
const ROOT = {
    employees: [],
    theme: "dark",
    db: null
};

const STORAGE_KEY = "payroll_system_v2";

/* =========================
   INIT STORAGE (Local + IndexedDB)
========================= */
const Storage = {

    initDB() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open("PayrollDB", 1);

            request.onupgradeneeded = (e) => {
                const db = e.target.result;
                db.createObjectStore("employees", { keyPath: "id" });
            };

            request.onsuccess = (e) => {
                ROOT.db = e.target.result;
                resolve(ROOT.db);
            };

            request.onerror = reject;
        });
    },

    saveLocal(data) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    },

    loadLocal() {
        return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    },

    saveIndexed(employee) {
        const tx = ROOT.db.transaction("employees", "readwrite");
        tx.objectStore("employees").put(employee);
    },

    deleteIndexed(id) {
        const tx = ROOT.db.transaction("employees", "readwrite");
        tx.objectStore("employees").delete(id);
    }
};

/* =========================
   PAYROLL ENGINE
========================= */
const Payroll = {

    calculate(emp) {
        const gross = Number(emp.salary) + Number(emp.bonus || 0);
        const net = gross - Number(emp.deduction || 0);

        return {
            gross,
            net
        };
    }
};

/* =========================
   UI ENGINE
========================= */
const UI = {

    els: {},

    init() {
        this.els.table = document.getElementById("employeeTable");
        this.els.total = document.getElementById("totalEmployees");
        this.els.cost = document.getElementById("payrollCost");
        this.els.dept = document.getElementById("departments");
    },

    render() {

        let totalCost = 0;

        this.els.table.innerHTML = "";

        ROOT.employees.forEach(emp => {

            const calc = Payroll.calculate(emp);
            totalCost += calc.net;

            this.els.table.innerHTML += `
                <tr>
                    <td>${emp.name}</td>
                    <td>${emp.department}</td>
                    <td>${emp.position}</td>
                    <td>${emp.salary}</td>
                    <td>${emp.bonus}</td>
                    <td>${emp.deduction}</td>
                    <td>${calc.net}</td>
                    <td>
                        <button onclick="APP.deleteEmployee('${emp.id}')">Delete</button>
                    </td>
                </tr>
            `;
        });

        this.els.total.textContent = ROOT.employees.length;
        this.els.cost.textContent = "$" + totalCost.toLocaleString();
        this.els.dept.textContent = new Set(ROOT.employees.map(e => e.department)).size;

        this.animateRows();
        this.updateChart();
    },

    animateRows() {
        gsap.from("tbody tr", {
            opacity: 0,
            y: 20,
            duration: 0.5,
            stagger: 0.05
        });
    },

    updateChart() {

        const ctx = document.getElementById("chart");

        if (!ctx) return;

        const departments = {};

        ROOT.employees.forEach(e => {
            departments[e.department] = (departments[e.department] || 0) + 1;
        });

        if (window.payrollChart) window.payrollChart.destroy();

        window.payrollChart = new Chart(ctx, {
            type: "bar",
            data: {
                labels: Object.keys(departments),
                datasets: [{
                    label: "Employees",
                    data: Object.values(departments),
                    backgroundColor: "#4f8cff"
                }]
            }
        });
    }
};

/* =========================
   MAIN APP CONTROLLER
========================= */
const APP = {

    async init() {

        await Storage.initDB();

        ROOT.employees = Storage.loadLocal();

        UI.init();
        UI.render();

        this.bindEvents();
        this.initAnimations();
        this.initTheme();
        this.initSmoothScroll();
    },

    bindEvents() {

        document.getElementById("saveEmployee")
            .onclick = () => this.addEmployee();

        document.getElementById("addEmployeeBtn")
            .onclick = () => this.openModal();

        document.getElementById("search")
            .oninput = (e) => this.search(e.target.value);

        document.getElementById("exportCSV")
            ?.addEventListener("click", () => this.exportCSV());

        document.getElementById("importCSV")
            ?.addEventListener("change", (e) => this.importCSV(e));
    },

    openModal() {
        document.getElementById("modal").style.display = "flex";
    },

    closeModal() {
        document.getElementById("modal").style.display = "none";
    },

    addEmployee() {

        const emp = {
            id: Date.now().toString(),
            name: name.value,
            department: department.value,
            position: position.value,
            salary: salary.value,
            bonus: bonus.value,
            deduction: deduction.value
        };

        ROOT.employees.push(emp);

        Storage.saveLocal(ROOT.employees);
        Storage.saveIndexed(emp);

        UI.render();
        this.closeModal();
    },

    deleteEmployee(id) {

        ROOT.employees = ROOT.employees.filter(e => e.id !== id);

        Storage.saveLocal(ROOT.employees);
        Storage.deleteIndexed(id);

        UI.render();
    },

    search(value) {

        document.querySelectorAll("#employeeTable tr")
            .forEach(row => {
                row.style.display =
                    row.innerText.toLowerCase().includes(value.toLowerCase())
                        ? ""
                        : "none";
            });
    },

    /* =========================
       CSV EXPORT / IMPORT
    ========================= */
    exportCSV() {

        let csv = "Name,Department,Position,Salary,Bonus,Deduction\n";

        ROOT.employees.forEach(e => {
            csv += `${e.name},${e.department},${e.position},${e.salary},${e.bonus},${e.deduction}\n`;
        });

        const blob = new Blob([csv], { type: "text/csv" });
        const url = URL.createObjectURL(blob);

        const a = document.createElement("a");
        a.href = url;
        a.download = "payroll.csv";
        a.click();
    },

    importCSV(event) {

        const file = event.target.files[0];
        const reader = new FileReader();

        reader.onload = (e) => {

            const lines = e.target.result.split("\n").slice(1);

            lines.forEach(line => {

                const [name, department, position, salary, bonus, deduction] = line.split(",");

                if (name) {
                    ROOT.employees.push({
                        id: Date.now() + Math.random(),
                        name,
                        department,
                        position,
                        salary,
                        bonus,
                        deduction
                    });
                }
            });

            Storage.saveLocal(ROOT.employees);
            UI.render();
        };

        reader.readAsText(file);
    },

    /* =========================
       THEME SYSTEM
    ========================= */
    initTheme() {

        const saved = localStorage.getItem("theme") || "dark";

        document.body.dataset.theme = saved;

        document.getElementById("themeToggle")
            ?.addEventListener("click", () => {

                const current = document.body.dataset.theme;
                const next = current === "dark" ? "light" : "dark";

                document.body.dataset.theme = next;
                localStorage.setItem("theme", next);
            });
    },

    /* =========================
       GSAP + SCROLL ANIMATION
    ========================= */
    initAnimations() {

        gsap.from("header", {
            y: -50,
            opacity: 0,
            duration: 1
        });

        gsap.from(".card", {
            scale: 0.8,
            opacity: 0,
            stagger: 0.1
        });

        gsap.registerPlugin(ScrollTrigger);

        gsap.to(".stats", {
            scrollTrigger: ".stats",
            opacity: 1,
            y: 0,
            duration: 1
        });
    },

    /* =========================
       LENIS SMOOTH SCROLL
    ========================= */
    initSmoothScroll() {

        const lenis = new Lenis();

        function raf(time) {
            lenis.raf(time);
            requestAnimationFrame(raf);
        }

        requestAnimationFrame(raf);
    }
};

/* =========================
   GLOBAL ACCESS FOR BUTTONS
========================= */
window.APP = APP;

/* =========================
   START APP
========================= */
APP.init();