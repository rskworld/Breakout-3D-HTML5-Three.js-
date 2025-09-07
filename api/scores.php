<?php
header('Content-Type: application/json');

$storageDir = __DIR__ . '/../data';
$file = $storageDir . '/scores.json';

if (!is_dir($storageDir)) {
	@mkdir($storageDir, 0777, true);
}

function read_scores($file) {
	if (!file_exists($file)) return [];
	$raw = @file_get_contents($file);
	$data = json_decode($raw, true);
	return is_array($data) ? $data : [];
}

function write_scores($file, $data) {
	$fp = @fopen($file, 'c+');
	if ($fp) {
		flock($fp, LOCK_EX);
		ftruncate($fp, 0);
		fwrite($fp, json_encode($data));
		fflush($fp);
		flock($fp, LOCK_UN);
		fclose($fp);
		return true;
	}
	return (bool)@file_put_contents($file, json_encode($data));
}

if ($_SERVER['REQUEST_METHOD'] === 'GET') {
	$limit = isset($_GET['limit']) ? max(1, min(100, intval($_GET['limit']))) : 10;
	$filterDiff = isset($_GET['difficulty']) ? preg_replace('/[^a-z]/', '', $_GET['difficulty']) : '';
	$data = read_scores($file);
	if ($filterDiff) { $data = array_values(array_filter($data, function($e) use ($filterDiff) { return ($e['difficulty'] ?? '') === $filterDiff; })); }
	usort($data, function($a, $b) {
		if (($b['score'] ?? 0) !== ($a['score'] ?? 0)) return ($b['score'] ?? 0) - ($a['score'] ?? 0);
		return ($a['timeMs'] ?? 0) - ($b['timeMs'] ?? 0);
	});
	echo json_encode(array_slice($data, 0, $limit));
	exit;
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
	$input = json_decode(file_get_contents('php://input'), true);
	$name = trim($input['name'] ?? 'Player');
	if ($name === '') $name = 'Player';
	if (function_exists('mb_substr')) $name = mb_substr($name, 0, 32); else $name = substr($name, 0, 32);
	$score = intval($input['score'] ?? 0);
	$timeMs = intval($input['timeMs'] ?? 0);
	$difficulty = preg_replace('/[^a-z]/', '', $input['difficulty'] ?? 'normal');
	$clientId = trim($input['clientId'] ?? '');

	$data = read_scores($file);

	// Determine desired display name; if another client already uses it, append a number
	$desired = $name;
	$existingLower = array_map(function($e) { return strtolower($e['name'] ?? ''); }, $data);
	$base = preg_replace('/\d+$/', '', $desired);
	$baseLower = strtolower($base);
	$desiredLower = strtolower($desired);
	$sameNameSameClient = false;
	$existingIndexByClientAndDiff = -1;
	if ($clientId !== '') {
		foreach ($data as $i => $e) {
			if (($e['clientId'] ?? '') === $clientId && ($e['difficulty'] ?? '') === $difficulty) { $existingIndexByClientAndDiff = $i; }
			if (strtolower($e['name'] ?? '') === $desiredLower && ($e['clientId'] ?? '') === $clientId) { $sameNameSameClient = true; }
		}
	}
	if (!$sameNameSameClient && in_array($desiredLower, $existingLower, true)) {
		$used = [];
		$pattern = '/^' . preg_quote($baseLower, '/') . '(\d+)?$/i';
		foreach ($data as $e) {
			$n = strtolower($e['name'] ?? '');
			if (preg_match($pattern, $n, $m)) {
				if (!isset($m[1]) || $m[1] === '') $used[] = 1; else $used[] = intval($m[1]);
			}
		}
		$next = empty($used) ? 2 : (max($used) + 1);
		$digitsLen = strlen((string)$next);
		$maxBaseLen = 32 - $digitsLen;
		if ($maxBaseLen < 1) { $maxBaseLen = 1; }
		if (function_exists('mb_substr')) $base = mb_substr($base, 0, $maxBaseLen); else $base = substr($base, 0, $maxBaseLen);
		$desired = $base . $next;
	}

	$newEntry = [
		'name' => $desired,
		'score' => $score,
		'timeMs' => $timeMs,
		'difficulty' => $difficulty,
		'clientId' => $clientId,
		'ts' => time(),
	];

	// Update existing entry for this clientId + difficulty; keep one best per difficulty per client
	$updated = false;
	if ($existingIndexByClientAndDiff >= 0) {
		$old = $data[$existingIndexByClientAndDiff];
		$better = ($score > ($old['score'] ?? 0)) || ($score === ($old['score'] ?? 0) && $timeMs > 0 && $timeMs < ($old['timeMs'] ?? PHP_INT_MAX));
		if ($better) {
			$data[$existingIndexByClientAndDiff] = $newEntry;
			$updated = true;
		} else {
			// Keep existing score/time; update display name/clientId if needed
			$data[$existingIndexByClientAndDiff]['name'] = $desired;
			$data[$existingIndexByClientAndDiff]['clientId'] = $clientId;
		}
		// Remove other duplicates for this clientId + same difficulty only
		$data = array_values(array_filter($data, function($e, $i) use ($existingIndexByClientAndDiff, $clientId, $difficulty) {
			if (($e['clientId'] ?? '') !== $clientId) return true;
			if (($e['difficulty'] ?? '') !== $difficulty) return true;
			return $i === $existingIndexByClientAndDiff;
		}, ARRAY_FILTER_USE_BOTH));
	} else {
		// No clientId match for this difficulty; fallback to exact name+diff match if no clientId
		$idxByName = -1; $dl = strtolower($desired);
		foreach ($data as $i => $e) { if (strtolower($e['name'] ?? '') === $dl && ($e['clientId'] ?? '') === '' && ($e['difficulty'] ?? '') === $difficulty) { $idxByName = $i; break; } }
		if ($idxByName >= 0) {
			$old = $data[$idxByName];
			$better = ($score > ($old['score'] ?? 0)) || ($score === ($old['score'] ?? 0) && $timeMs > 0 && $timeMs < ($old['timeMs'] ?? PHP_INT_MAX));
			if ($better) { $data[$idxByName] = $newEntry; $updated = true; }
			else { $data[$idxByName]['clientId'] = $clientId; }
		} else {
			$data[] = $newEntry;
		}
	}

	usort($data, function($a, $b) {
		if (($b['score'] ?? 0) !== ($a['score'] ?? 0)) return ($b['score'] ?? 0) - ($a['score'] ?? 0);
		return ($a['timeMs'] ?? 0) - ($b['timeMs'] ?? 0);
	});
	$data = array_slice($data, 0, 100);
	write_scores($file, $data);
	echo json_encode(['ok' => true, 'name' => $desired, 'updated' => $updated]);
	exit;
}

http_response_code(405);
echo json_encode(['error' => 'Method not allowed']);
