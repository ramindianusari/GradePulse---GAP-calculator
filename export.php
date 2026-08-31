<?php
header('Content-Type: application/json');

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    http_response_code(405);
    echo json_encode(['error' => 'Method Not Allowed']);
    exit;
}

$input = json_decode(file_get_contents('php://input'), true);

if (!$input || !isset($input['courses']) || !isset($input['gpa'])) {
    http_response_code(400);
    echo json_encode(['error' => 'Invalid request data']);
    exit;
}

$courses = $input['courses'];
$gpa = $input['gpa'];
$totalCredits = $input['totalCredits'] ?? 0;
$qualityPoints = $input['qualityPoints'] ?? 0;
$scale = $input['scale'] ?? '4.0';

// Generate CSV
$filename = 'GradePulse_Report_' . date('Y-m-d') . '.csv';

header('Content-Type: text/csv');
header('Content-Disposition: attachment; filename="' . $filename . '"');
header('Cache-Control: no-cache');

$output = fopen('php://output', 'w');

// Report header
fputcsv($output, ['GradePulse - GPA Report']);
fputcsv($output, ['Generated', date('F j, Y g:i A')]);
fputcsv($output, ['Scale', $scale . ' Scale']);
fputcsv($output, []);

// Summary
fputcsv($output, ['SUMMARY']);
fputcsv($output, ['Semester GPA', number_format($gpa, 2)]);
fputcsv($output, ['Total Credits', $totalCredits]);
fputcsv($output, ['Quality Points', number_format($qualityPoints, 1)]);
fputcsv($output, ['Courses', count($courses)]);
fputcsv($output, []);

// Course details
fputcsv($output, ['COURSE DETAILS']);
fputcsv($output, ['#', 'Course Name', 'Credits', 'Grade', 'Quality Points']);

$i = 1;
foreach ($courses as $course) {
    fputcsv($output, [
        $i++,
        $course['name'] ?? 'Unnamed Course',
        $course['credits'] ?? 0,
        $course['grade'] ?? '-',
        isset($course['qualityPoints']) ? number_format($course['qualityPoints'], 2) : '0.00'
    ]);
}

fclose($output);
exit;
?>
