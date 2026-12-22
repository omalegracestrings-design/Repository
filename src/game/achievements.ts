export interface Achievement {
  id: string;
  name: string;
  desc: string;
  icon: string;
}

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first-blast', name: 'First Blast', desc: 'Defeat your first enemy', icon: 'bomb' },
  { id: 'pest-controller', name: 'Pest Controller', desc: 'Defeat 25 enemies', icon: 'crosshair' },
  { id: 'exterminator', name: 'Exterminator', desc: 'Defeat 100 enemies', icon: 'skull' },
  { id: 'legend-grove', name: 'Legend of the Grove', desc: 'Defeat 250 enemies', icon: 'crown' },
  { id: 'spark-seeker', name: 'Spark Seeker', desc: 'Collect 1,000 Sparks', icon: 'coin' },
  { id: 'spark-collector', name: 'Spark Collector', desc: 'Collect 5,000 Sparks', icon: 'coins' },
  { id: 'spark-tycoon', name: 'Spark Tycoon', desc: 'Collect 20,000 Sparks', icon: 'gem' },
  { id: 'wrecker', name: 'Wrecker', desc: 'Break 100 blocks', icon: 'hammer' },
  { id: 'demolition', name: 'Demolition Crew', desc: 'Break 500 blocks', icon: 'wreck' },
  { id: 'chain-3', name: 'Chain Reaction', desc: 'Set off a 3-bomb chain', icon: 'link' },
  { id: 'chain-5', name: 'Master Detonator', desc: 'Set off a 5-bomb chain', icon: 'network' },
  { id: 'flawless', name: 'Flawless Victory', desc: 'Clear a level without losing a heart', icon: 'shield' },
  { id: 'pathfinder', name: 'Pathfinder', desc: 'Reach Highland Falls', icon: 'map' },
  { id: 'ruin-runner', name: 'Ruin Runner', desc: 'Reach Sunlit Ruins', icon: 'ruins' },
  { id: 'grandmaster', name: 'Grandmaster Blaster', desc: 'Clear 10 levels', icon: 'star' },
];

export const ACHIEVEMENT_IDS = new Set(ACHIEVEMENTS.map((a) => a.id));
