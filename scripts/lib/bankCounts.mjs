import { practiceTopicOf } from '../../src/data/lectureNotes/banks.js';

// Shared by the generator and the validator, so the two cannot count
// differently.
export async function computeBankCounts(bankLoaders) {
  const quiz = {};
  for (const key of Object.keys(bankLoaders.quiz).sort()) {
    quiz[key] = (await bankLoaders.quiz[key]()).length;
  }
  const examPrep = {};
  for (const key of Object.keys(bankLoaders.examPrep).sort()) {
    const bank = await bankLoaders.examPrep[key]();
    const byTopic = {};
    for (const q of bank) {
      const t = practiceTopicOf(q.source);
      if (t) byTopic[t] = (byTopic[t] || 0) + 1;
    }
    const sorted = Object.fromEntries(Object.entries(byTopic).sort((a, b) => Number(a[0]) - Number(b[0])));
    examPrep[key] = { total: bank.length, byTopic: sorted };
  }
  return { quiz, examPrep };
}
