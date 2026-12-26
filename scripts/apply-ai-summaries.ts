import fs from 'node:fs';
import path from 'node:path';
import type { TenderAiInsight, TendersDataset } from '../src/types/tender.ts';

const DATA_DIR = path.join(process.cwd(), 'public', 'data');
const TENDERS_PATH = path.join(DATA_DIR, 'tenders.json');
const AI_SUMMARIES_PATH = path.join(DATA_DIR, 'ai-summaries.json');

/**
 * Merges agent-authored Gemini summaries from a JSON file or stdin into
 * public/data/ai-summaries.json and public/data/tenders.json while preserving
 * strict sourceContentHash alignment.
 */
function main(): void {
  const inputFile = process.argv[2];
  if (!inputFile || !fs.existsSync(inputFile)) {
    console.error('Usage: tsx scripts/apply-ai-summaries.ts <summaries-patch.json>');
    process.exit(1);
  }

  const patch = JSON.parse(fs.readFileSync(inputFile, 'utf8')) as Record<
    string,
    Partial<TenderAiInsight>
  >;
  const dataset = JSON.parse(fs.readFileSync(TENDERS_PATH, 'utf8')) as TendersDataset;
  const cache = fs.existsSync(AI_SUMMARIES_PATH)
    ? (JSON.parse(fs.readFileSync(AI_SUMMARIES_PATH, 'utf8')) as Record<string, TenderAiInsight>)
    : {};

  let applied = 0;
  const nowIso = new Date().toISOString();

  for (const tender of dataset.tenders) {
    const update = patch[tender.id];
    if (!update) continue;
    const base = tender.ai;
    const merged: TenderAiInsight = {
      plainEnglishSummary: update.plainEnglishSummary || base?.plainEnglishSummary || tender.title,
      executiveSummary: update.executiveSummary || base?.executiveSummary || tender.description.slice(0, 300),
      keyCommercialRequirements: update.keyCommercialRequirements || base?.keyCommercialRequirements || [],
      potentialRisks: update.potentialRisks || base?.potentialRisks || [],
      documentChecklist: update.documentChecklist || base?.documentChecklist || [],
      clarificationQuestions: update.clarificationQuestions || base?.clarificationQuestions || [],
      citations: update.citations || base?.citations || [`${tender.sourceLabel} (${tender.sourceUrl})`],
      generatedAt: nowIso,
      generatedBy: update.generatedBy || 'Antigravity Gemini Procurement Analyst',
      sourceContentHash: tender.contentHash,
    };
    tender.ai = merged;
    cache[tender.id] = merged;
    applied++;
  }

  fs.writeFileSync(TENDERS_PATH, JSON.stringify(dataset, null, 2) + '\n');
  fs.writeFileSync(AI_SUMMARIES_PATH, JSON.stringify(cache, null, 2) + '\n');
  console.log(`[AI Summaries] Applied ${applied} Gemini-authored tender insight(s).`);
}

main();
