<?php
namespace Server;

/**
 * Ambient world director, v1. No currency, loot, combat or player progression changes.
 * The UTC epoch makes each tide reproducible after restart; population is aggregated.
 */
final class WorldDirector
{
    private const PHASE_SECONDS = 900;
    private const PHASES = [
        ['id' => 'reef_dawn', 'name' => 'Aube du récif', 'hue' => 165],
        ['id' => 'blue_current', 'name' => 'Grand courant bleu', 'hue' => 205],
        ['id' => 'plankton_bloom', 'name' => 'Floraison du plancton', 'hue' => 125],
        ['id' => 'violet_abyss', 'name' => 'Lueurs des abysses', 'hue' => 260],
        ['id' => 'golden_lagoon', 'name' => 'Lagon doré', 'hue' => 42],
        ['id' => 'midnight_tide', 'name' => 'Marée de minuit', 'hue' => 235],
    ];

    public static function state(int $now, int $population): array
    {
        $now = max(0, $now);
        $population = max(0, $population);
        $slot = intdiv($now, self::PHASE_SECONDS);
        $phase = self::PHASES[$slot % count(self::PHASES)];
        $activity = $population < 2 ? 'Eaux tranquilles' :
            ($population < 8 ? 'Vie émergente' : ($population < 20 ? 'Récif animé' : 'Grande migration'));
        return array_merge($phase, [
            'type' => 'world_phase',
            'sequence' => $slot,
            'activity' => $activity,
            'startsAt' => $slot * self::PHASE_SECONDS,
            'endsAt' => ($slot + 1) * self::PHASE_SECONDS,
        ]);
    }
}
