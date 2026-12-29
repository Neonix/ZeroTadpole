<?php
require_once __DIR__ . '/../Server/WorldDirector.php';
use Server\WorldDirector;
function verify($value, $message) {
    if (!$value) throw new RuntimeException($message);
}
$a = WorldDirector::state(899, 0);
$b = WorldDirector::state(900, 10);
verify($a['endsAt'] === 900, 'phase boundary');
verify($b['startsAt'] === 900, 'phase starts at boundary');
verify($a['id'] !== $b['id'], 'phase changes');
verify($a['activity'] !== $b['activity'], 'population adaptation');
verify(WorldDirector::state(900, 10) === $b, 'reproducible');
verify($b['type'] === 'world_phase', 'wire protocol');
echo "WorldDirector OK\n";
