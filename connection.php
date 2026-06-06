<?php
require 'vendor/autoload.php';

$requestUri = $_SERVER['HTTP_HOST'] ?? '';

switch (true) {
    case (strpos($requestUri, 'localhost') !== false):
        $envFile = '.env.local';
        // Set error reporting for local development
        error_reporting(E_ALL);
        ini_set('display_errors', 1);
        break;
    case (strpos($requestUri, '10.0.137.223') !== false):
        $envFile = '.env.dev';
        error_reporting(E_ALL);
        ini_set('display_errors', 1);
        break;
    // ✅ PROD (51.77.159.47 = app.smoft.io) : variables injectées via K8s ConfigMap + Secret
    case (strpos($requestUri, '51.77.159.47') !== false): 
        break;
    // ✅ PRE-PROD : variables injectées via K8s ConfigMap (smoft-env) + Secret (smoft-secrets)
    case (strpos($requestUri, '10.0.137.224') !== false): 
        break;
    // ✅ APP (app.smoft.io) : variables injectées via K8s ConfigMap (smoft-env) + Secret (smoft-secret)
    case (strpos($requestUri, 'app') !== false): 
        break;
    // ✅ TRY (try.smoft.io) : variables injectées via K8s ConfigMap + Secret
    case (strpos($requestUri, 'try') !== false): 
        break;
    // ✅ TRYY (135.125.107.110) : variables injectées via K8s ConfigMap + Secret
    case (strpos($requestUri, '51.38.178.113') !== false):
        break;
    case (strpos($requestUri, '13.49.130.254') !== false):
        break;
}

// Ne charger le .env que si $envFile est défini (pas pour les envs K8s)
if (isset($envFile)) {
    if (file_exists(__DIR__ . '/' . $envFile)) {
        $dotenv = Dotenv\Dotenv::createImmutable(__DIR__, $envFile);
        $dotenv->safeLoad();
    } else {
        die("Environment file not found: " . $envFile);
    }
}

// ✅ getenv() fallback pour K8s : Apache ne peuple pas $_ENV par défaut (variables_order sans E)
$databaseHost     = $_ENV['DATABASE_HOST']     ?: getenv('DATABASE_HOST')     ?: 'localhost';
$databaseUser     = $_ENV['DATABASE_USER']     ?: getenv('DATABASE_USER')     ?: 'root';
$databasePassword = $_ENV['DATABASE_PASSWORD'] ?: getenv('DATABASE_PASSWORD') ?: '';
$databaseName     = $_ENV['DATABASE_NAME']     ?: getenv('DATABASE_NAME')     ?: '';

$con = mysqli_connect($databaseHost, $databaseUser, $databasePassword, $databaseName, 3306);

if (!$con) {
    die("Database connection failed: " . mysqli_connect_error());
}

$hostUrl = $_ENV['HOST_URL'] ?: getenv('HOST_URL') ?: '';

// 51.77.159.47 est le serveur de app.smoft.io — même logique multi-DB
if ($hostUrl == 'https://app.smoft.io' || $hostUrl == '10.0.137.224' || $hostUrl == '10.0.137.223' || $hostUrl == 'localhost') {

    if (isset($_SESSION['login_user1']) && $_SESSION["login_user1"] == true && isset($_SESSION['multiple_db']) && $_SESSION['multiple_db'] === true) {

        $societeId = $_SESSION['id_societe_ancienne'];
        $tempDb = 'smoft_' . $societeId;

        $con = mysqli_connect($databaseHost, $databaseUser, $databasePassword, $tempDb, 3306);
        if (!$con) {
            die("Erreur de connexion à la base de données spécifique.");
        }
    }
}

if ($hostUrl == 'https://try.smoft.io' || $hostUrl == '51.38.178.113') {
    if (isset($_SESSION['id_societe_ancienne']) && $_SESSION['id_societe_ancienne'] != 1149) {
        if (isset($_SESSION['login_user1']) && $_SESSION["login_user1"] == true) {
            $con = mysqli_connect($databaseHost, $databaseUser, $databasePassword, 'smoft_demo_' . $_SESSION['id_societe_ancienne'], 3306);
            if (!$con) {
                die("Erreur de connexion à la base de données spécifique.");
            }
        }
    }
}

date_default_timezone_set("Africa/Tunis");
mysqli_set_charset($con, 'utf8mb4');

require_once 'allogs_page.php';
require_once 'allogs_view.php';
require_once 'api/common/_helpers.php';
require_once 'api/common/_helpers_finance.php';
