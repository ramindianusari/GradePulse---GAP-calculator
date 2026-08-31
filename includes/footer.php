    <div class="modal-overlay" id="howItWorksModal">
        <div class="modal">
            <div class="modal-header">
                <h2>How GPA Calculation Works</h2>
                <button class="modal-close" id="modalClose">&times;</button>
            </div>
            <div class="modal-body">
                <div class="modal-step">
                    <div class="step-number">1</div>
                    <div>
                        <h4>Add Your Courses</h4>
                        <p>Enter each course name, the number of credit hours, and the letter grade you received.</p>
                    </div>
                </div>
                <div class="modal-step">
                    <div class="step-number">2</div>
                    <div>
                        <h4>Quality Points</h4>
                        <p>Each grade is converted to points (e.g., A = 4.00), then multiplied by the course credits.</p>
                    </div>
                </div>
                <div class="modal-step">
                    <div class="step-number">3</div>
                    <div>
                        <h4>Calculate GPA</h4>
                        <p>Your GPA = Total Quality Points ÷ Total Credits. The result updates in real-time!</p>
                    </div>
                </div>
            </div>
        </div>
    </div>

    <div class="export-dropdown" id="exportDropdown">
        <button class="export-option" id="exportCSV">
            <i class="fas fa-file-csv"></i> Download CSV
        </button>
        <button class="export-option" id="exportPrint">
            <i class="fas fa-print"></i> Print Report
        </button>
    </div>

    <script src="js/app.js"></script>
</body>
</html>
