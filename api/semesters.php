<?php
require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../config/database.php';
requireLoginAPI();

header('Content-Type: application/json');

$db = Database::getInstance()->getConnection();
$userId = getCurrentUserId();
$input = json_decode(file_get_contents('php://input'), true);
$action = $input['action'] ?? '';

// Grading scale for GPA computation
$gradePoints = [
    'A+' => 4.00, 'A' => 4.00, 'A-' => 3.70,
    'B+' => 3.30, 'B' => 3.00, 'B-' => 2.70,
    'C+' => 2.30, 'C' => 2.00, 'C-' => 1.70,
    'D+' => 1.30, 'D' => 1.00, 'E'  => 0.00
];

try {
    switch ($action) {
        case 'list':
            // Additive migration for older MariaDB versions; existing semesters default to year 1.
            $columnCheck = $db->prepare(
                'SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?'
            );
            $columnCheck->execute(['semesters', 'academic_year']);
            if ((int)$columnCheck->fetchColumn() === 0) {
                $db->exec('ALTER TABLE semesters ADD COLUMN academic_year TINYINT UNSIGNED NOT NULL DEFAULT 1');
            }
            $stmt = $db->prepare('SELECT id, name, academic_year, created_at FROM semesters WHERE user_id = ? ORDER BY id ASC');
            $stmt->execute([$userId]);
            $semesters = $stmt->fetchAll();

            $totalAllCredits = 0;
            $totalAllQP = 0;
            $yearTotals = array_fill(1, 4, ['credits' => 0, 'quality_points' => 0]);

            foreach ($semesters as &$sem) {
                $cStmt = $db->prepare('SELECT credits, grade, is_non_gpa FROM courses WHERE semester_id = ?');
                $cStmt->execute([$sem['id']]);
                $courses = $cStmt->fetchAll();

                $sem['course_count'] = count($courses);
                $semCredits = 0;
                $semQP = 0;
                $gradedCount = 0;
                foreach ($courses as $c) {
                    $isNonGpa = (int)($c['is_non_gpa'] ?? 0);
                    $grade = $c['grade'];
                    // If marked as Non-GPA or non-gpa grade, skip from GPA calculation
                    if ($isNonGpa || $grade === 'P' || $grade === 'NP' || $grade === 'NG') {
                        continue;
                    }
                    if ($grade && isset($gradePoints[$grade])) {
                        $cr = (int)$c['credits'];
                        $semCredits += $cr;
                        $semQP += $cr * $gradePoints[$grade];
                        $gradedCount++;
                    }
                }
                $sem['gpa'] = $semCredits > 0 ? round($semQP / $semCredits, 2) : 0;
                $sem['total_credits'] = $semCredits;
                $year = max(1, min(4, (int)$sem['academic_year']));
                $yearTotals[$year]['credits'] += $semCredits;
                $yearTotals[$year]['quality_points'] += $semQP;
                $sem['graded_courses'] = $gradedCount;
                $totalAllCredits += $semCredits;
                $totalAllQP += $semQP;
            }
            unset($sem);

            $cumulativeGPA = $totalAllCredits > 0 ? round($totalAllQP / $totalAllCredits, 2) : 0;
            $weights = [1 => 0.2, 2 => 0.2, 3 => 0.3, 4 => 0.3];
            $fgpa = 0;
            foreach ($yearTotals as $year => $totals) {
                if ($totals['credits'] > 0) $fgpa += ($totals['quality_points'] / $totals['credits']) * $weights[$year];
            }

            echo json_encode([
                'success' => true,
                'semesters' => $semesters,
                'cumulative_gpa' => $cumulativeGPA,
                'total_credits' => $totalAllCredits
                , 'fgpa' => round($fgpa, 2)
                , 'year_totals' => $yearTotals
            ]);
            break;

        case 'create':
            $name = trim($input['name'] ?? '');
            if (empty($name)) {
                echo json_encode(['success' => false, 'error' => 'Semester name is required']);
                exit;
            }
            $year = max(1, min(4, (int)($input['academic_year'] ?? 1)));
            $stmt = $db->prepare('INSERT INTO semesters (user_id, name, academic_year) VALUES (?, ?, ?)');
            $stmt->execute([$userId, $name, $year]);
            $semesterId = $db->lastInsertId();

            // Add one default empty course row
            $stmt = $db->prepare('INSERT INTO courses (semester_id, course_name, credits, is_non_gpa) VALUES (?, ?, 3, 0)');
            $stmt->execute([$semesterId, '']);

            echo json_encode([
                'success' => true,
                'semester' => ['id' => (int)$semesterId, 'name' => $name]
            ]);
            break;

        case 'rename':
            $id = (int)($input['id'] ?? 0);
            $name = trim($input['name'] ?? '');
            if (!$id || empty($name)) {
                echo json_encode(['success' => false, 'error' => 'ID and name required']);
                exit;
            }
            $stmt = $db->prepare('UPDATE semesters SET name = ? WHERE id = ? AND user_id = ?');
            $stmt->execute([$name, $id, $userId]);
            echo json_encode(['success' => true]);
            break;

        case 'set_year':
            $id = (int)($input['id'] ?? 0);
            $year = (int)($input['academic_year'] ?? 0);
            if (!$id || $year < 1 || $year > 4) {
                echo json_encode(['success' => false, 'error' => 'Valid semester and year required']);
                exit;
            }
            $stmt = $db->prepare('UPDATE semesters SET academic_year = ? WHERE id = ? AND user_id = ?');
            $stmt->execute([$year, $id, $userId]);
            echo json_encode(['success' => true]);
            break;

        case 'delete':
            $id = (int)($input['id'] ?? 0);
            if (!$id) {
                echo json_encode(['success' => false, 'error' => 'ID required']);
                exit;
            }
            $stmt = $db->prepare('DELETE FROM semesters WHERE id = ? AND user_id = ?');
            $stmt->execute([$id, $userId]);
            echo json_encode(['success' => true]);
            break;

        default:
            echo json_encode(['success' => false, 'error' => 'Unknown action']);
    }
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'error' => 'Database error: ' . $e->getMessage()]);
}
