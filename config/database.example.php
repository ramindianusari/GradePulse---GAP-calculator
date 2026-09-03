<?php
class Database {
    private static $instance = null;
    private $pdo;

    private function __construct() {
        // Replace with your database credentials
        $host = 'YOUR_DB_HOST';       // e.g. localhost or sqlXXX.infinityfree.com
        $dbname = 'YOUR_DB_NAME';     // e.g. gradepulse or if0_XXXXX_gradepulse
        $username = 'YOUR_DB_USER';   // e.g. root or if0_XXXXX
        $password = 'YOUR_DB_PASS';   // e.g. empty or your hosting password

        try {
            $this->pdo = new PDO(
                "mysql:host=$host;dbname=$dbname;charset=utf8mb4",
                $username,
                $password,
                [
                    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                    PDO::ATTR_EMULATE_PREPARES => false
                ]
            );
        } catch (PDOException $e) {
            if (php_sapi_name() !== 'cli' && isset($_SERVER['HTTP_X_REQUESTED_WITH'])) {
                header('Content-Type: application/json');
                http_response_code(500);
                echo json_encode(['success' => false, 'error' => 'Database connection failed']);
            } else {
                echo '<div style="text-align:center;padding:60px;font-family:Inter,sans-serif;"><h2>Database Error</h2><p>Could not connect to MySQL. Please check your database credentials in <code>config/database.php</code>.</p></div>';
            }
            exit;
        }
    }

    public static function getInstance() {
        if (self::$instance === null) {
            self::$instance = new self();
        }
        return self::$instance;
    }

    public function getConnection() {
        return $this->pdo;
    }
}
