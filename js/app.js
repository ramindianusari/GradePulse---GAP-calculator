const GRADES = [
    { letter: 'A+', marks: '≥ 90',  points: 4.00, isGpa: true },
    { letter: 'A',  marks: '80-89', points: 4.00, isGpa: true },
    { letter: 'A-', marks: '75-79', points: 3.70, isGpa: true },
    { letter: 'B+', marks: '70-74', points: 3.30, isGpa: true },
    { letter: 'B',  marks: '65-69', points: 3.00, isGpa: true },
    { letter: 'B-', marks: '60-64', points: 2.70, isGpa: true },
    { letter: 'C+', marks: '55-59', points: 2.30, isGpa: true },
    { letter: 'C',  marks: '50-54', points: 2.00, isGpa: true },
    { letter: 'C-', marks: '45-49', points: 1.70, isGpa: true },
    { letter: 'D+', marks: '40-44', points: 1.30, isGpa: true },
    { letter: 'D',  marks: '30-39', points: 1.00, isGpa: true },
    { letter: 'E',  marks: '≤ 29',  points: 0.00, isGpa: true },
    { letter: 'P',  marks: 'Pass',  points: null, isGpa: false, label: 'P (Pass - Non GPA)' },
    { letter: 'NP', marks: 'Fail',  points: null, isGpa: false, label: 'NP (Fail - Non GPA)' }
];

let semesters = [];
let activeSemesterId = null;
let courses = [];
let cumulativeGpa = 0;
let totalAllCredits = 0;
let fgpa = 0;
let debounceTimers = {};

async function api(endpoint, data) {
    try {
        const response = await fetch(`api/${endpoint}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data)
        });
        if (response.status === 401) {
            window.location.href = 'login.php';
            return null;
        }
        return await response.json();
    } catch (err) {
        console.error('API Error:', err);
        return null;
    }
}

async function loadSemesters() {
    const data = await api('semesters.php', { action: 'list' });
    if (!data || !data.success) return;
    
    semesters = data.semesters || [];
    cumulativeGpa = data.cumulative_gpa || 0;
    totalAllCredits = data.total_credits || 0;
    fgpa = Number(data.fgpa || 0);
    const fgpaEl = document.getElementById('fgpaValue');
    if (fgpaEl) fgpaEl.textContent = fgpa.toFixed(2);
    
    renderSemesterTabs();
    renderAllSemestersTable();
    
    if (semesters.length > 0) {
        if (!activeSemesterId || !semesters.find(s => s.id === activeSemesterId)) {
            activeSemesterId = semesters[0].id;
        }
        await loadCourses();
    } else {
        activeSemesterId = null;
        courses = [];
        renderCourses();
        calculateGPA();
        const header = document.getElementById('coursesHeader');
        if (header) header.style.display = 'none';
        const addBtn = document.getElementById('addCourseBtn');
        if (addBtn) addBtn.style.display = 'none';
        const summary = document.getElementById('semesterEndSummary');
        if (summary) summary.style.display = 'none';
    }
}

function renderSemesterTabs() {
    const tabsContainer = document.getElementById('semesterTabs');
    if (!tabsContainer) return;
    tabsContainer.innerHTML = '';
    
    semesters.forEach(semester => {
        const btn = document.createElement('button');
        const isActive = semester.id === activeSemesterId;
        const gpaVal = semester.gpa ? parseFloat(semester.gpa).toFixed(2) : '0.00';
        btn.className = `semester-tab ${isActive ? 'active' : ''}`;
        btn.innerHTML = `
            <span>${escapeHtml(semester.name)}</span>
            <span class="tab-gpa-badge">${gpaVal}</span>
        `;
        btn.onclick = () => switchSemester(semester.id);
        tabsContainer.appendChild(btn);
    });
    
    const elCum = document.getElementById('cumulativeGpa');
    if (elCum) elCum.textContent = cumulativeGpa.toFixed(2);
    const topCum = document.getElementById('topCumulativeGpa');
    if (topCum) topCum.textContent = cumulativeGpa.toFixed(2);
    const elCredits = document.getElementById('allCredits');
    if (elCredits) elCredits.textContent = `${Math.round(totalAllCredits)} Credits`;
}

function renderAllSemestersTable() {
    const tbody = document.getElementById('allSemestersTableBody');
    if (!tbody) return;
    tbody.innerHTML = '';

    if (semesters.length === 0) {
        tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;color:#94a3b8;padding:20px;">No semesters added yet.</td></tr>';
        return;
    }

    semesters.forEach((sem, idx) => {
        const tr = document.createElement('tr');
        const isActive = sem.id === activeSemesterId;
        if (isActive) tr.className = 'active-sem-row';

        const gpaNumber = parseFloat(sem.gpa) || 0;
        const gpaFormatted = gpaNumber.toFixed(2);

        tr.innerHTML = `
            <td><strong>${idx + 1}</strong></td>
            <td>
                <span class="sem-table-name">${escapeHtml(sem.name)}</span>
                ${isActive ? '<span class="active-tag">Active</span>' : ''}
            </td>
            <td>${sem.course_count || 0} Courses</td>
            <td>${Math.round(sem.total_credits || 0)} Credits</td>
            <td>
                <span class="sem-gpa-badge">${gpaFormatted}</span>
            </td>
            <td>
                <button class="btn btn-sm ${isActive ? 'btn-primary' : 'btn-outline'}" onclick="switchSemester(${sem.id})">
                    ${isActive ? '<i class="fas fa-check"></i> Viewing' : 'View / Edit'}
                </button>
            </td>
        `;
        tbody.appendChild(tr);
    });

    const elTableCredits = document.getElementById('tableTotalCredits');
    if (elTableCredits) elTableCredits.innerHTML = `<strong>${Math.round(totalAllCredits)} Credits</strong>`;
    const elTableCum = document.getElementById('tableCumGpa');
    if (elTableCum) elTableCum.textContent = cumulativeGpa.toFixed(2);
}

async function switchSemester(id) {
    if (activeSemesterId === id) return;
    activeSemesterId = id;
    renderSemesterTabs();
    renderAllSemestersTable();
    await loadCourses();
}

async function loadCourses() {
    if (!activeSemesterId) return;
    
    const data = await api('courses.php', { action: 'list', semester_id: activeSemesterId });
    if (!data || !data.success) return;
    
    courses = data.courses || [];
    
    const semester = semesters.find(s => s.id === activeSemesterId);
    if (semester) {
        const yearSelect = document.getElementById('semesterYear');
        if (yearSelect) yearSelect.value = semester.academic_year || 1;
        const titleEl = document.getElementById('activeSemesterTitle');
        if (titleEl) titleEl.textContent = `${semester.name} Courses`;
        const sumName = document.getElementById('summarySemName');
        if (sumName) sumName.textContent = `${semester.name} Result Summary`;
        const header = document.getElementById('coursesHeader');
        if (header) header.style.display = 'flex';
        const addBtn = document.getElementById('addCourseBtn');
        if (addBtn) addBtn.style.display = 'flex';
        const summary = document.getElementById('semesterEndSummary');
        if (summary) summary.style.display = 'flex';
    }
    
    renderCourses();
    calculateGPA();
}

async function addSemester() {
    const defaultName = `Semester ${semesters.length + 1}`;
    const name = prompt('Enter semester name (e.g., "Fall 2024" or "Semester 2"):', defaultName);
    if (!name || !name.trim()) return;
    
    const data = await api('semesters.php', { action: 'create', name: name.trim() });
    if (data && data.success) {
        if (data.semester && data.semester.id) {
            activeSemesterId = data.semester.id;
        }
        await loadSemesters();
    }
}

async function renameSemester() {
    if (!activeSemesterId) return;
    
    const semester = semesters.find(s => s.id === activeSemesterId);
    if (!semester) return;
    const name = prompt('Enter new semester name:', semester.name);
    if (!name || !name.trim() || name === semester.name) return;
    
    const data = await api('semesters.php', { action: 'rename', id: activeSemesterId, name: name.trim() });
    if (data && data.success) {
        await loadSemesters();
    }
}

async function deleteSemester() {
    if (!activeSemesterId) return;
    
    if (semesters.length <= 1) {
        alert('You must have at least one semester.');
        return;
    }
    
    if (!confirm('Are you sure you want to delete this semester and all its courses?')) return;
    
    const data = await api('semesters.php', { action: 'delete', id: activeSemesterId });
    if (data && data.success) {
        activeSemesterId = null;
        await loadSemesters();
    }
}

function renderCourses() {
    const list = document.getElementById('coursesList');
    if (!list) return;

    list.innerHTML = '';

    const standardGradesHTML = GRADES.filter(g => g.isGpa).map(g =>
        `<option value="${g.letter}">${g.letter}</option>`
    ).join('');

    const nonGpaGradesHTML = GRADES.filter(g => !g.isGpa).map(g =>
        `<option value="${g.letter}">${g.label || g.letter}</option>`
    ).join('');

    const fullOptionsHTML = `
        <option value="">-</option>
        <optgroup label="GPA Grades">
            ${standardGradesHTML}
        </optgroup>
        <optgroup label="Non-GPA Grades">
            ${nonGpaGradesHTML}
        </optgroup>
    `;

    courses.forEach((course, index) => {
        const row = document.createElement('div');
        const isNonGpa = Boolean(course.is_non_gpa || course.grade === 'P' || course.grade === 'NP');
        row.className = `course-row ${isNonGpa ? 'is-non-gpa' : ''}`;
        row.dataset.id = course.id;

        const creditVal = parseInt(course.credits, 10) || 3;

        row.innerHTML = `
            <div class="row-number">${index + 1}</div>
            <div class="course-fields">
                <div class="field-group field-name">
                    <div class="label-row">
                        <label class="field-label">COURSE NAME</label>
                        ${isNonGpa ? '<span class="non-gpa-pill"><i class="fas fa-tag"></i> Non-GPA</span>' : ''}
                    </div>
                    <input type="text" class="course-input" value="${escapeHtml(course.course_name || '')}" placeholder="Enter course name" data-field="course_name">
                </div>
                <div class="field-group field-credits">
                    <label class="field-label">CREDITS</label>
                    <input type="number" class="credits-input" value="${creditVal}" min="1" max="12" step="1" data-field="credits">
                </div>
                <div class="field-group field-grade">
                    <label class="field-label">GRADE</label>
                    <select class="grade-select" data-field="grade">
                        ${fullOptionsHTML}
                    </select>
                </div>
                <div class="field-group field-nongpa-toggle" title="Check if this subject is Non-GPA (does not affect GPA)">
                    <label class="field-label">NON-GPA</label>
                    <label class="toggle-switch">
                        <input type="checkbox" class="nongpa-checkbox" data-field="is_non_gpa" ${course.is_non_gpa ? 'checked' : ''}>
                        <span class="slider"></span>
                    </label>
                </div>
                <button class="delete-btn" title="Remove course">
                    <i class="fas fa-trash-alt"></i>
                </button>
            </div>
        `;

        const select = row.querySelector('.grade-select');
        if (course.grade) select.value = course.grade;

        row.addEventListener('focusin', () => {
            document.querySelectorAll('.course-row').forEach(r => r.classList.remove('active'));
            row.classList.add('active');
        });
        row.addEventListener('click', (e) => {
            if (!e.target.closest('.delete-btn')) {
                document.querySelectorAll('.course-row').forEach(r => r.classList.remove('active'));
                row.classList.add('active');
            }
        });

        list.appendChild(row);
    });

    const firstRow = list.querySelector('.course-row');
    if (firstRow) firstRow.classList.add('active');
}

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

async function addCourse() {
    if (!activeSemesterId) return;
    
    const data = await api('courses.php', { action: 'add', semester_id: activeSemesterId });
    if (data && data.success) {
        await loadCourses();
        await loadSemesters();
    }
}

async function deleteCourse(courseId) {
    if (courses.length <= 1) {
        alert('Each semester must have at least one course.');
        return;
    }
    const data = await api('courses.php', { action: 'delete', id: courseId });
    if (data && data.success) {
        await loadCourses();
        await loadSemesters();
    }
}

async function updateCourse(courseId, field, value) {
    const courseIndex = courses.findIndex(c => c.id == courseId);
    if (courseIndex > -1) {
        courses[courseIndex][field] = value;
        
        if (field === 'grade' && (value === 'P' || value === 'NP')) {
            courses[courseIndex].is_non_gpa = 1;
        }
        
        calculateGPA();
    }
    
    const debounceKey = `${courseId}_${field}`;
    if (debounceTimers[debounceKey]) {
        clearTimeout(debounceTimers[debounceKey]);
    }
    
    const delay = field === 'course_name' ? 300 : 0;
    
    debounceTimers[debounceKey] = setTimeout(async () => {
        const data = await api('courses.php', { action: 'update', id: courseId, field, value });
        if (data && data.success) {
            if (field === 'credits' || field === 'grade' || field === 'is_non_gpa') {
                const semData = await api('semesters.php', { action: 'list' });
                if (semData && semData.success) {
                    semesters = semData.semesters || [];
                    cumulativeGpa = semData.cumulative_gpa || 0;
                    const topCum = document.getElementById('topCumulativeGpa');
                    if (topCum) topCum.textContent = Number(cumulativeGpa).toFixed(2);
                    totalAllCredits = semData.total_credits || 0;
                    fgpa = Number(semData.fgpa || 0);
                    const fgpaEl = document.getElementById('fgpaValue');
                    if (fgpaEl) fgpaEl.textContent = fgpa.toFixed(2);
                    renderSemesterTabs();
                    renderAllSemestersTable();
                }
            }
        }
        delete debounceTimers[debounceKey];
    }, delay);
}

async function updateSemesterYear(year) {
    if (!activeSemesterId) return;
    const result = await api('semesters.php', { action: 'set_year', id: activeSemesterId, academic_year: Number(year) });
    if (result && result.success) await loadSemesters();
}

function calculateGPA() {
    let totalPoints = 0;
    let totalCredits = 0;
    let gradedCount = 0;
    let nonGpaCount = 0;

    courses.forEach(course => {
        const isNonGpa = Boolean(course.is_non_gpa || course.grade === 'P' || course.grade === 'NP');
        if (isNonGpa) {
            nonGpaCount++;
            return;
        }

        if (!course.grade) return;
        
        const credits = parseInt(course.credits, 10) || 0;
        const gradeObj = GRADES.find(g => g.letter === course.grade);
        
        if (gradeObj && gradeObj.isGpa && credits > 0) {
            totalPoints += (gradeObj.points * credits);
            totalCredits += credits;
            gradedCount++;
        }
    });

    const gpa = totalCredits > 0 ? (totalPoints / totalCredits) : 0;
    const gpaFormatted = gpa.toFixed(2);
    
    // Update Sidebar
    const gpaVal = document.getElementById('gpaValue');
    if (gpaVal) gpaVal.textContent = gpaFormatted;
    const totCred = document.getElementById('totalCredits');
    if (totCred) totCred.textContent = `${Math.round(totalCredits)} Credits`;
    const gradCourses = document.getElementById('gradedCourses');
    if (gradCourses) gradCourses.textContent = `${gradedCount} Courses`;

    // Update End of Semester Banner
    const sumGpaVal = document.getElementById('summaryGpaVal');
    if (sumGpaVal) sumGpaVal.textContent = gpaFormatted;
    const sumDetails = document.getElementById('summaryDetails');
    if (sumDetails) {
        let det = `${Math.round(totalCredits)} Graded Credits • ${gradedCount} Graded Subjects`;
        if (nonGpaCount > 0) {
            det += ` • ${nonGpaCount} Non-GPA`;
        }
        sumDetails.textContent = det;
    }

    // Update the active tab's badge immediately
    const activeTab = document.querySelector('.semester-tab.active .tab-gpa-badge');
    if (activeTab) activeTab.textContent = gpaFormatted;
}

function renderConversionTable() {
    const tbody = document.getElementById('conversionBody');
    if (!tbody) return;
    
    tbody.innerHTML = '';
    GRADES.forEach(grade => {
        const tr = document.createElement('tr');
        const pointText = grade.points !== null ? grade.points.toFixed(2) : '-';
        tr.innerHTML = `
            <td><strong>${grade.letter}</strong></td>
            <td>${grade.marks}</td>
            <td>${pointText}</td>
        `;
        tbody.appendChild(tr);
    });
}

function setupEventListeners() {
    const addCourseBtn = document.getElementById('addCourseBtn');
    if (addCourseBtn) {
        addCourseBtn.addEventListener('click', (e) => {
            e.preventDefault();
            addCourse();
        });
    }

    const addSemesterBtn = document.getElementById('addSemesterBtn');
    if (addSemesterBtn) {
        addSemesterBtn.addEventListener('click', (e) => {
            e.preventDefault();
            addSemester();
        });
    }

    const renameSemBtn = document.getElementById('renameSemesterBtn');
    if (renameSemBtn) {
        renameSemBtn.addEventListener('click', (e) => {
            e.preventDefault();
            renameSemester();
        });
    }

    const deleteSemBtn = document.getElementById('deleteSemesterBtn');
    if (deleteSemBtn) {
        deleteSemBtn.addEventListener('click', (e) => {
            e.preventDefault();
            deleteSemester();
        });
    }
    
    const coursesList = document.getElementById('coursesList');
    if (coursesList) {
        coursesList.addEventListener('input', (e) => {
            const row = e.target.closest('.course-row');
            if (!row) return;
            const courseId = parseInt(row.dataset.id, 10);
            const field = e.target.dataset.field;
            if (field === 'course_name') {
                updateCourse(courseId, field, e.target.value);
            } else if (field === 'credits') {
                const val = parseInt(e.target.value, 10) || 1;
                updateCourse(courseId, field, val);
            }
        });
        
        coursesList.addEventListener('change', (e) => {
            const row = e.target.closest('.course-row');
            if (!row) return;
            const courseId = parseInt(row.dataset.id, 10);
            const field = e.target.dataset.field;
            
            if (field === 'grade') {
                const gradeVal = e.target.value;
                updateCourse(courseId, 'grade', gradeVal);
                if (gradeVal === 'P' || gradeVal === 'NP') {
                    const cb = row.querySelector('.nongpa-checkbox');
                    if (cb) cb.checked = true;
                    updateCourse(courseId, 'is_non_gpa', 1);
                    row.classList.add('is-non-gpa');
                }
            } else if (field === 'is_non_gpa') {
                const isChecked = e.target.checked ? 1 : 0;
                updateCourse(courseId, 'is_non_gpa', isChecked);
                row.classList.toggle('is-non-gpa', Boolean(isChecked));
                calculateGPA();
            } else if (field === 'credits') {
                const val = parseInt(e.target.value, 10) || 1;
                e.target.value = val;
                updateCourse(courseId, field, val);
            }
        });
        
        coursesList.addEventListener('click', (e) => {
            const deleteBtn = e.target.closest('.delete-btn');
            if (deleteBtn) {
                e.preventDefault();
                const row = deleteBtn.closest('.course-row');
                if (row) {
                    deleteCourse(parseInt(row.dataset.id, 10));
                }
            }
        });
    }
}

document.addEventListener('DOMContentLoaded', () => {
    const yearSelect = document.getElementById('semesterYear');
    if (yearSelect) yearSelect.addEventListener('change', event => updateSemesterYear(event.target.value));
    renderConversionTable();
    loadSemesters();
    setupEventListeners();
});
