import { OS_MISSIONS } from '../src/subjects/operating-systems/missions/osMissions';
import { OS_LEARNING_GUIDES, OS_NPCS } from '../src/subjects/operating-systems/learning/osLearningContent';
import { ACHIEVEMENTS } from '../src/gameplay/achievements/achievementsData';
import { IMPROVEMENT_ROADMAP } from '../src/data/roadmap/improvements';

let errors = 0;

const checkUnique = (ids: string[], label: string) => {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) {
      console.error(`Duplicate ${label} ID: ${id}`);
      errors++;
    }
    seen.add(id);
  }
};

checkUnique(OS_MISSIONS.map((m) => m.id), 'mission');
checkUnique(OS_LEARNING_GUIDES.map((g) => g.id), 'guide');
checkUnique(OS_NPCS.map((n) => n.id), 'npc');
checkUnique(ACHIEVEMENTS.map((a) => a.id), 'achievement');
checkUnique(IMPROVEMENT_ROADMAP.map((r) => String(r.id)), 'roadmap');

const guideIds = new Set(OS_LEARNING_GUIDES.map((g) => g.id));
for (const npc of OS_NPCS) {
  if (!guideIds.has(npc.guideId)) {
    console.error(`NPC ${npc.id} references missing guide ${npc.guideId}`);
    errors++;
  }
}

for (const g of OS_LEARNING_GUIDES) {
  if (g.hints.length !== 3) {
    console.error(`Guide ${g.id} must have exactly 3 progressive hints`);
    errors++;
  }
}

if (IMPROVEMENT_ROADMAP.length < 25) {
  console.error(`Roadmap must include all 25 documented items; found ${IMPROVEMENT_ROADMAP.length}`);
  errors++;
}

if (errors > 0) {
  process.exit(1);
}
console.log(
  `Content validated: ${OS_MISSIONS.length} missions, ${OS_LEARNING_GUIDES.length} guides, ${OS_NPCS.length} NPCs, ${ACHIEVEMENTS.length} achievements, ${IMPROVEMENT_ROADMAP.length} roadmap entries.`
);
