<?php
require_once __DIR__ . '/../includes/auth.php';
require_once __DIR__ . '/../config/database.php';
requireLoginAPI();

header('Content-Type: application/json');

$db = Database::getInstance()->getConnection();
$userId = getCurrentUserId();
$input = json_decode(file_get_contents('php://input'), true);
$action = $input['action'] ?? '';

// Helper: verify semester belongs to user
function verifySemesterOwnership($db, $semesterId, $userId) {
    $stmt = $db->prepare('SELECT id FROM semesters WHERE id = ? AND user_id = ?');
    $stmt->execute([$semesterId, $userId]);
    return $stmt->fetch() !== false;
}

// Helper: verify course belongs to user (via semester)
function verifyCourseOwnership($db, $courseId, $userId) {
    $stmt = $db->prepare(
        'SELECT c.id FROM courses c JOIN semesters s ON c.semester_id = s.id WHERE c.id = ? AND s.user_id = ?'
    );
    $stmt->execute([$courseId, $userId]);
    return $stmt->fetch() !== false;
}

try {
    switch ($action) {
        case 'list':
            $semesterId = (int)($input['semester_id'] ?? 0);
            if (!$semesterId || !verifySemesterOwnership($db, $semesterId, $userId)) {
                echo json_encode(['success' => false, 'error' => 'Invalid semester']);
                exit;
            }
            $stmt = $db->prepare('SELECT id, course_name, credits, grade, is_non_gpa FROM courses WHERE semester_id = ? ORDER BY id ASC');
            $stmt->execute([$semesterId]);
            $courses = $stmt->fetchAll();
            foreach ($courses as &$c) {
                $c['credits'] = (int)$c['credits'];
                $c['is_non_gpa'] = (int)($c['is_non_gpa'] ?? 0);
            }
            unset($c);
            echo json_encode(['success' => true, 'courses' => $courses]);
            break;

        case 'add':
            $semesterId = (int)($input['semester_id'] ?? 0);
            if (!$semesterId || !verifySemesterOwnership($db, $semesterId, $userId)) {
                echo json_encode(['success' => false, 'error' => 'Invalid semester']);
                exit;
            }
            $stmt = $db->prepare('INSERT INTO courses (semester_id, course_name, credits, is_non_gpa) VALUES (?, ?, 3, 0)');
            $stmt->execute([$semesterId, '']);
            $courseId = $db->lastInsertId();
            echo json_encode([
                'success' => true,
                'course' => ['id' => (int)$courseId, 'course_name' => '', 'credits' => 3, 'grade' => null, 'is_non_gpa' => 0]
            ]);
            break;

        case 'update':
            $courseId = (int)($input['id'] ?? 0);
            $field = $input['field'] ?? '';
            $value = $input['value'] ?? '';

            if (!$courseId || !verifyCourseOwnership($db, $courseId, $userId)) {
                echo json_encode(['success' => false, 'error' => 'Invalid course']);
                exit;
            }

            // Only allow updating specific fields
            $allowedFields = ['course_name', 'credits', 'grade', 'is_non_gpa'];
            if (!in_array($field, $allowedFields)) {
                echo json_encode(['success' => false, 'error' => 'Invalid field']);
                exit;
            }

            if ($field === 'credits') {
                $value = max(1, min(12, (int)$value));
            } elseif ($field === 'is_non_gpa') {
                $value = $value ? 1 : 0;
            } elseif ($field === 'grade' && $value === '') {
                $value = null;
            }

            $stmt = $db->prepare("UPDATE courses SET $field = ? WHERE id = ?");
            $stmt->execute([$value, $courseId]);
            echo json_encode(['success' => true]);
            break;

        case 'delete':
            $courseId = (int)($input['id'] ?? 0);
            if (!$courseId || !verifyCourseOwnership($db, $courseId, $userId)) {
                echo json_encode(['success' => false, 'error' => 'Invalid course']);
                exit;
            }

            // Get semester to check if this is the last course
            $stmt = $db->prepare('SELECT semester_id FROM courses WHERE id = ?');
            $stmt->execute([$courseId]);
            $course = $stmt->fetch();

            $countStmt = $db->prepare('SELECT COUNT(*) as cnt FROM courses WHERE semester_id = ?');
            $countStmt->execute([$course['semester_id']]);
            $count = $countStmt->fetch()['cnt'];

            if ($count <= 1) {
                echo json_encode(['success' => false, 'error' => 'Cannot delete the last course']);
                exit;
            }

            $stmt = $db->prepare('DELETE FROM courses WHERE id = ?');
            $stmt->execute([$courseId]);
            echo json_encode(['success' => true]);
            break;

        default:
            echo json_encode(['success' => false, 'error' => 'Unknown action']);
    }
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['success' => false, 'error' => 'Database error: ' . $e->getMessage()]);
}
