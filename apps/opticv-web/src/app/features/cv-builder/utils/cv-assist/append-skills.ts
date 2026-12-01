function parseSkills(skillsText: string): string[] {
  return skillsText
    .split(',')
    .map((skill) => skill.trim())
    .filter((skill) => skill.length > 0);
}

export function appendSkills(skillsText: string, toAdd: string[]): string {
  const skills = parseSkills(skillsText);
  const seen = new Set(skills.map((skill) => skill.toLowerCase()));
  for (const raw of toAdd) {
    const skill = raw.trim();
    const key = skill.toLowerCase();
    if (skill.length === 0 || seen.has(key)) continue;
    seen.add(key);
    skills.push(skill);
  }
  return skills.join(', ');
}
