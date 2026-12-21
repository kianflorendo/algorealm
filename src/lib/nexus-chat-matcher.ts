import knowledgeJson from '../data/nexus-chat.json';

type Suggestion = { label: string; query: string };

type GameKnowledge = {
  id: string;
  name: string;
  route: string;
  aliases: string[];
  suggestions: Suggestion[];
};

type PreparedAnswer = {
  id: string;
  gameId: string;
  topic: string;
  keywords: string[];
  aliases?: string[];
  questions: string[];
  answer: string;
};

type KnowledgeBase = {
  version: number;
  globalSuggestions: Suggestion[];
  games: GameKnowledge[];
  answers: PreparedAnswer[];
};

export type NexusChatAnswer = {
  id: string;
  gameId: string;
  gameName: string;
  topic: string;
  answer: string;
  href: string;
};

const knowledge = knowledgeJson as KnowledgeBase;
const gamesById = new Map(knowledge.games.map((game) => [game.id, game]));

const STOP_WORDS = new Set([
  'a', 'about', 'all', 'an', 'and', 'are', 'as', 'at', 'be', 'can', 'could', 'did', 'do',
  'does', 'for', 'from', 'game', 'how', 'i', 'in', 'is', 'it', 'me', 'my', 'of', 'on',
  'or', 'please', 'should', 'tell', 'that', 'the', 'their', 'then', 'there', 'this', 'to',
  'up', 'what', 'when', 'where', 'which', 'who', 'why', 'with', 'work', 'works', 'would',
  'you', 'your',
]);

const MIN_CONFIDENCE = 0.59;
const MIN_WIN_MARGIN = 0.045;

function normalizeText(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function expandToken(token: string): string[] {
  const expanded = [token];

  if (token.length > 5 && token.endsWith('ies')) {
    expanded.push(`${token.slice(0, -3)}y`);
  }
  if (token.length > 5 && token.endsWith('ing')) {
    const stem = token.slice(0, -3);
    expanded.push(stem);
    if (stem.endsWith('v') || stem.endsWith('t')) expanded.push(`${stem}e`);
  }
  if (token.length > 4 && token.endsWith('ed')) {
    const stem = token.slice(0, -2);
    expanded.push(stem);
    if (stem.endsWith('v') || stem.endsWith('t')) expanded.push(`${stem}e`);
  }
  if (token.length > 4 && token.endsWith('s') && !token.endsWith('ss')) {
    expanded.push(token.slice(0, -1));
  }

  return expanded;
}

function contentTokens(value: string): Set<string> {
  const tokens = new Set<string>();
  for (const token of normalizeText(value).split(' ')) {
    if (!token || STOP_WORDS.has(token)) continue;
    for (const expanded of expandToken(token)) tokens.add(expanded);
  }
  return tokens;
}

function routeForPath(currentPath?: string): GameKnowledge | undefined {
  if (!currentPath) return undefined;
  const pathname = normalizeText(currentPath.split(/[?#]/, 1)[0] ?? '').replace(/ /g, '/');
  if (!pathname) return undefined;

  return knowledge.games.find((game) => {
    const route = normalizeText(game.route).replace(/ /g, '/');
    return pathname === route || pathname.startsWith(`${route}/`);
  });
}

function hasPhrase(haystack: string, phrase: string): boolean {
  const normalizedPhrase = normalizeText(phrase);
  return normalizedPhrase.length > 0
    && (` ${haystack} `).includes(` ${normalizedPhrase} `);
}

function overlap(left: Set<string>, right: Set<string>): number {
  let count = 0;
  for (const token of left) if (right.has(token)) count += 1;
  return count;
}

function f1(left: Set<string>, right: Set<string>): number {
  if (left.size === 0 || right.size === 0) return 0;
  const shared = overlap(left, right);
  const precision = shared / left.size;
  const recall = shared / right.size;
  return precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);
}

function scoreAnswer(
  prepared: PreparedAnswer,
  query: string,
  queryTokens: Set<string>,
  currentGame?: GameKnowledge,
): number {
  const game = gamesById.get(prepared.gameId);
  if (!game) return 0;

  const normalizedQuery = normalizeText(query);
  const questionScore = prepared.questions.reduce((best, question) => {
    const normalizedQuestion = normalizeText(question);
    if (normalizedQuestion === normalizedQuery) return 1;
    return Math.max(best, f1(queryTokens, contentTokens(question)));
  }, 0);

  const keywordTokens = contentTokens(`${prepared.topic} ${prepared.keywords.join(' ')} ${(prepared.aliases ?? []).join(' ')}`);
  const keywordCoverage = queryTokens.size === 0 ? 0 : overlap(queryTokens, keywordTokens) / queryTokens.size;
  const exactKeywordPhrase = prepared.keywords.some((keyword) => hasPhrase(normalizedQuery, keyword));
  const exactAnswerAlias = (prepared.aliases ?? []).some((alias) => hasPhrase(normalizedQuery, alias));

  let score = Math.max(questionScore, keywordCoverage * 0.82 + questionScore * 0.18);
  if (exactKeywordPhrase || exactAnswerAlias) score = Math.max(score, queryTokens.size <= 2 ? 0.91 : 0.86);

  const gameAliases = [game.name, ...game.aliases];
  const mentionedGame = gameAliases.some((alias) => hasPhrase(normalizedQuery, alias));
  if (mentionedGame && score >= 0.34) score += 0.045;
  if (currentGame?.id === game.id && score >= 0.34) score += 0.045;

  return Math.min(score, 1);
}

/**
 * Match a user question to one exact, prepared JSON answer.
 * Queries that are too vague or have similarly strong competing matches return null.
 */
export function findNexusAnswer(query: string, currentPath?: string): NexusChatAnswer | null {
  const normalizedQuery = normalizeText(query);
  if (!normalizedQuery) return null;

  const queryTokens = contentTokens(query);
  if (queryTokens.size === 0) return null;

  const currentGame = routeForPath(currentPath);
  const ranked = knowledge.answers
    .map((prepared) => ({
      prepared,
      score: scoreAnswer(prepared, query, queryTokens, currentGame),
    }))
    .sort((left, right) => right.score - left.score);

  const best = ranked[0];
  const runnerUp = ranked[1];
  if (!best || best.score < MIN_CONFIDENCE) return null;

  const isExactQuestion = best.prepared.questions.some(
    (question) => normalizeText(question) === normalizedQuery,
  );
  const isExactKeyword = best.prepared.keywords.some(
    (keyword) => normalizeText(keyword) === normalizedQuery,
  );
  if (!isExactQuestion && !isExactKeyword && runnerUp && best.score - runnerUp.score < MIN_WIN_MARGIN) {
    return null;
  }

  const game = gamesById.get(best.prepared.gameId);
  if (!game) return null;

  return {
    id: best.prepared.id,
    gameId: best.prepared.gameId,
    gameName: game.name,
    topic: best.prepared.topic,
    answer: best.prepared.answer,
    href: game.route,
  };
}

/** Return curated question chips for the game route, or general prompts elsewhere. */
export function getNexusSuggestions(currentPath?: string): Suggestion[] {
  return routeForPath(currentPath)?.suggestions ?? knowledge.globalSuggestions;
}
