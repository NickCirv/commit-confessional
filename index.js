#!/usr/bin/env node

import { execFileSync } from 'child_process';

// ANSI colors
const c = {
  reset: '\x1b[0m',
  dim: '\x1b[2m',
  italic: '\x1b[3m',
  bold: '\x1b[1m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  green: '\x1b[32m',
  cyan: '\x1b[36m',
  white: '\x1b[97m',
  bgRed: '\x1b[41m',
};

function git(...args) {
  try {
    return execFileSync('git', args, { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim();
  } catch {
    return '';
  }
}

function isGitAvailable() {
  try {
    execFileSync('git', ['--version'], { stdio: 'pipe' });
    return true;
  } catch {
    return false;
  }
}

function isGitRepo() {
  try {
    execFileSync('git', ['rev-parse', '--is-inside-work-tree'], { stdio: 'pipe' });
    return true;
  } catch {
    return false;
  }
}

function hasCommits() {
  try {
    execFileSync('git', ['log', '-1'], { stdio: 'pipe' });
    return true;
  } catch {
    return false;
  }
}

// ─── SIN DETECTORS ────────────────────────────────────────────────────────────

function detectForcePushes() {
  const reflog = git('reflog', '--all');
  const lines = reflog.split('\n').filter(l => l.includes('force'));
  return {
    name: 'Force Pushes',
    icon: '💥',
    severity: 'mortal',
    count: lines.length,
    evidence: lines.slice(0, 3).map(l => l.trim()),
    quip: lines.length > 0 ? `You overwrote ${lines.length} piece(s) of history. Very Thanos of you.` : null,
  };
}

function detectFixChains() {
  const log = git('log', '--oneline', '-200');
  if (!log) return { name: 'Fix Chains', icon: '🔗', severity: 'venial', count: 0, evidence: [], quip: null };

  const lines = log.split('\n').map(l => l.trim()).filter(Boolean);
  let maxChain = 0;
  let currentChain = 0;
  let chainEvidence = [];
  let tempChain = [];

  for (const line of lines) {
    const msg = line.replace(/^[a-f0-9]+ /, '').toLowerCase();
    if (/^fix[\s:b]/.test(msg)) {
      currentChain++;
      tempChain.push(line);
      if (currentChain > maxChain) {
        maxChain = currentChain;
        chainEvidence = [...tempChain];
      }
    } else {
      currentChain = 0;
      tempChain = [];
    }
  }

  const count = maxChain >= 3 ? maxChain : 0;
  return {
    name: 'Fix Chains (fix fix fix...)',
    icon: '🔗',
    severity: 'venial',
    count,
    evidence: chainEvidence.slice(0, 3),
    quip: count >= 3 ? `${count} consecutive "fix" commits. Write it right the first time, brother.` : null,
  };
}

function detectWipCommits() {
  const log = git('log', '--oneline', '-200');
  if (!log) return { name: 'WIP / Garbage Commits', icon: '🗑️', severity: 'venial', count: 0, evidence: [], quip: null };

  const wipPatterns = /\b(wip|temp|tmp|test123|asdf|aaa+|lol|lmao|todo|dunno|blah|bleh|stuff|things|idk|wtf|hm+|ok|yolo|bruh)\b/i;
  const lines = log.split('\n').filter(l => wipPatterns.test(l));

  return {
    name: 'WIP / Garbage Commits',
    icon: '🗑️',
    severity: 'venial',
    count: lines.length,
    evidence: lines.slice(0, 3),
    quip: lines.length > 0 ? `"${lines[0].replace(/^[a-f0-9]+ /, '')}" — truly inspired work.` : null,
  };
}

function detectMergeMadness() {
  const merges = git('log', '--oneline', '--merges', '-100');
  if (!merges) return { name: "Merge 'main' Into 'main'", icon: '🔄', severity: 'mortal', count: 0, evidence: [], quip: null };

  const silly = merges.split('\n').filter(l =>
    /merge branch '(main|master)' into (main|master)/i.test(l) ||
    /merge '(main|master)' into '(main|master)'/i.test(l)
  );

  return {
    name: "Merge 'main' Into 'main'",
    icon: '🔄',
    severity: 'mortal',
    count: silly.length,
    evidence: silly.slice(0, 3),
    quip: silly.length > 0 ? 'You merged main into main. The snake has eaten itself.' : null,
  };
}

function detectSundayDeploys() {
  const log = git('log', '--format=%H %cd %s', '--date=format:%w', '-200');
  if (!log) return { name: 'Sunday Commits', icon: '☀️', severity: 'mortal', count: 0, evidence: [], quip: null };

  const sundayCommits = [];
  for (const line of log.split('\n').filter(Boolean)) {
    const [, day, ...rest] = line.trim().split(' ');
    if (day === '0') sundayCommits.push(rest.join(' '));
  }

  return {
    name: 'Sunday Deploys / Commits',
    icon: '☀️',
    severity: 'mortal',
    count: sundayCommits.length,
    evidence: sundayCommits.slice(0, 3),
    quip: sundayCommits.length > 0
      ? `${sundayCommits.length} commits on a Sunday. The Lord rested. You did not.`
      : null,
  };
}

function detectNightOwlCommits() {
  const log = git('log', '--format=%H %cd %s', '--date=format:%H', '-200');
  if (!log) return { name: '2am Commits', icon: '🌙', severity: 'venial', count: 0, evidence: [], quip: null };

  const nightCommits = [];
  for (const line of log.split('\n').filter(Boolean)) {
    const parts = line.trim().split(' ');
    const hour = parseInt(parts[1], 10);
    if (hour >= 0 && hour < 4) {
      nightCommits.push(`[${parts[1]}:xx] ${parts.slice(2).join(' ')}`);
    }
  }

  return {
    name: 'Witching Hour Commits (midnight–4am)',
    icon: '🌙',
    severity: 'venial',
    count: nightCommits.length,
    evidence: nightCommits.slice(0, 3),
    quip: nightCommits.length > 0
      ? `${nightCommits.length} commit(s) in the dark hours. Nothing good ships after midnight.`
      : null,
  };
}

function detectIdenticalMessages() {
  const log = git('log', '--oneline', '-200');
  if (!log) return { name: 'Copy-Paste Commit Messages', icon: '📋', severity: 'venial', count: 0, evidence: [], quip: null };

  const messages = log.split('\n').map(l => l.replace(/^[a-f0-9]+ /, '').trim().toLowerCase());
  let dupeCount = 0;
  const dupes = new Set();

  for (let i = 0; i < messages.length - 1; i++) {
    if (messages[i] === messages[i + 1]) {
      dupeCount++;
      dupes.add(messages[i]);
    }
  }

  return {
    name: 'Identical Consecutive Messages',
    icon: '📋',
    severity: 'venial',
    count: dupeCount,
    evidence: [...dupes].slice(0, 3).map(d => `"${d}" (appears consecutively)`),
    quip: dupeCount > 0 ? `You couldn't even be bothered to lie differently each time.` : null,
  };
}

function detectBinaryFiles() {
  const logOutput = git('log', '--all', '--name-only', '--format=');
  if (!logOutput) return { name: 'Binary Files Committed', icon: '📦', severity: 'mortal', count: 0, evidence: [], quip: null };

  const files = [...new Set(logOutput.split('\n').map(f => f.trim()).filter(Boolean))];
  const binaries = files.filter(f => /\.(zip|exe|dmg|pkg|jar|dll|so|dylib|bin|iso|rar|7z)$/i.test(f));

  return {
    name: 'Binary Files Committed',
    icon: '📦',
    severity: 'mortal',
    count: binaries.length,
    evidence: binaries.slice(0, 3),
    quip: binaries.length > 0 ? `${binaries.length} binary file(s) in git. Your repo will bloat for all eternity.` : null,
  };
}

function detectDotCommits() {
  const log = git('log', '--oneline', '-200');
  if (!log) return { name: 'Lazy Commit Messages', icon: '😶', severity: 'cardinal', count: 0, evidence: [], quip: null };

  const lazy = log.split('\n').filter(l => {
    const msg = l.replace(/^[a-f0-9]+ /, '').trim();
    return msg.length <= 2 || ['.', '..', '...', '-', '--', 'x', 'X'].includes(msg);
  });

  return {
    name: 'Single-Character / Dot Commits',
    icon: '😶',
    severity: 'cardinal',
    count: lazy.length,
    evidence: lazy.slice(0, 3),
    quip: lazy.length > 0 ? `commit -m "." — a masterwork of communication.` : null,
  };
}

function detectCommentedCode() {
  // Sample recent commits for commented-out code additions
  const recentHashes = git('log', '--format=%H', '-20').split('\n').filter(Boolean);
  let commentedLines = 0;

  for (const hash of recentHashes.slice(0, 10)) {
    const diff = git('diff', `${hash}^`, hash, '--unified=0');
    if (!diff) continue;
    const added = diff.split('\n').filter(l => l.startsWith('+') && !l.startsWith('+++'));
    commentedLines += added.filter(l => /^\+\s*(\/\/|#\s)/.test(l)).length;
  }

  const count = Math.floor(commentedLines / 5);
  return {
    name: 'Committed Commented-Out Code',
    icon: '👻',
    severity: 'venial',
    count,
    evidence: count > 0 ? [`~${commentedLines} commented-out lines added in recent commits`] : [],
    quip: count > 0 ? `The code is dead. Let it go. Delete it. It will not return.` : null,
  };
}

// ─── SCORING ──────────────────────────────────────────────────────────────────

const SEVERITY_SCORES = { venial: 2, mortal: 5, cardinal: 10 };

function score(sin) {
  if (sin.count === 0) return 0;
  return Math.min(sin.count * SEVERITY_SCORES[sin.severity], SEVERITY_SCORES[sin.severity] * 5);
}

function getPenance(totalScore) {
  if (totalScore <= 5) {
    return {
      text: 'Say 3 Hail Linuses and refactor one function today.',
      grade: 'ABSOLVED (barely)',
      color: c.green,
    };
  } else if (totalScore <= 15) {
    return {
      text: 'Write unit tests for the last 3 features you shipped without them. All of them.',
      grade: 'SINNER',
      color: c.yellow,
    };
  } else if (totalScore <= 30) {
    return {
      text: 'You will squash your last 10 commits, write a proper CHANGELOG, and attend a code review with your soul laid bare.',
      grade: 'REPEAT OFFENDER',
      color: c.red,
    };
  } else {
    return {
      text: 'You are beyond penance. Burn the repo and start fresh. God have mercy on your codebase.',
      grade: 'IRREDEEMABLE',
      color: c.bgRed + c.white,
    };
  }
}

// ─── OUTPUT ───────────────────────────────────────────────────────────────────

function printConfessional(sins, totalScore, penance, repoName) {
  const thin = '─'.repeat(60);

  console.log('\n' + c.dim + c.italic);
  console.log('        ╔══════════════════════╗');
  console.log('        ║                      ║');
  console.log('        ║   CONFESSIONAL BOOTH  ║');
  console.log('        ║                      ║');
  console.log('        ║   🕯️  git confess 🕯️   ║');
  console.log('        ║                      ║');
  console.log('        ╚══════════════════════╝');
  console.log(c.reset);

  console.log(c.italic + c.dim + `\n  "Bless me Father, for I have sinned."`);
  console.log(`   It has been ${c.bold}unknown${c.reset}${c.dim}${c.italic} days since my last refactor.\n` + c.reset);

  if (repoName) {
    console.log(c.cyan + `  Repo: ${c.bold}${repoName}${c.reset}`);
  }
  console.log(c.dim + `  ${thin}` + c.reset);
  console.log(c.bold + '\n  YOUR SINS:\n' + c.reset);

  const foundSins = sins.filter(s => s.count > 0);

  if (foundSins.length === 0) {
    console.log(c.green + c.bold + '  🌟 Miraculously, no sins detected.\n' + c.reset);
    console.log(c.dim + c.italic + '  Either you are a saint, or your git history is too clean to be real.\n' + c.reset);
  } else {
    for (const sin of foundSins) {
      const severityColor = sin.severity === 'cardinal' ? c.red + c.bold :
                            sin.severity === 'mortal'   ? c.red :
                                                          c.yellow;
      const severityLabel = sin.severity === 'cardinal' ? '[CARDINAL SIN]' :
                            sin.severity === 'mortal'   ? '[MORTAL SIN]  ' :
                                                          '[VENIAL SIN]  ';
      const sinScore = score(sin);

      console.log(`  ${sin.icon}  ${severityColor}${severityLabel}${c.reset} ${c.bold}${sin.name}${c.reset} ${c.dim}(×${sin.count}, +${sinScore} pts)${c.reset}`);
      if (sin.quip) {
        console.log(`     ${c.italic}${c.dim}${sin.quip}${c.reset}`);
      }
      for (const e of sin.evidence.slice(0, 2)) {
        console.log(`     ${c.dim}→ ${e}${c.reset}`);
      }
      console.log();
    }
  }

  console.log(c.dim + `  ${thin}` + c.reset);
  console.log(`\n  ${c.bold}SIN SCORE: ${penance.color}${totalScore} points${c.reset} — ${penance.color}${c.bold}${penance.grade}${c.reset}\n`);
  console.log(c.bold + `  ✝  YOUR PENANCE:\n` + c.reset);
  console.log(`  ${c.italic}${penance.color}${penance.text}${c.reset}\n`);

  console.log(c.dim + c.italic);
  console.log('       ┌─────────────────────────────────────────┐');
  console.log('       │         CERTIFICATE OF CONFESSION        │');
  console.log('       │                                          │');
  console.log(`       │  Penitent: ${(repoName || 'Unknown Sinner').slice(0, 31).padEnd(31)}│`);
  console.log(`       │  Sins:     ${String(foundSins.length).padEnd(31)}│`);
  console.log(`       │  Score:    ${String(totalScore + ' pts').padEnd(31)}│`);
  console.log(`       │  Verdict:  ${penance.grade.slice(0, 31).padEnd(31)}│`);
  console.log('       │                                          │');
  console.log('       │  "Go, and commit more meaningfully."     │');
  console.log('       │                    — Father git blame    │');
  console.log('       └─────────────────────────────────────────┘');
  console.log(c.reset + '\n');
}

// ─── MAIN ─────────────────────────────────────────────────────────────────────

async function main() {
  if (!isGitAvailable()) {
    console.log('\n' + c.red + c.bold + '  ✗ Git is not installed.' + c.reset);
    console.log(c.italic + '  You\'re not even using version control? THAT is the sin.\n' + c.reset);
    process.exit(1);
  }

  if (!isGitRepo()) {
    console.log('\n' + c.red + c.bold + '  ✗ Not a git repository.' + c.reset);
    console.log(c.italic + '  You\'re not even using git? That IS the sin.\n' + c.reset);
    console.log(c.dim + '  Run this from inside a git repo, child. Go, and git init.\n' + c.reset);
    process.exit(1);
  }

  if (!hasCommits()) {
    console.log('\n' + c.yellow + '  This repo has no commits yet.' + c.reset);
    console.log(c.italic + c.dim + '  You are a clean soul. Your sins have not yet begun.\n' + c.reset);
    process.exit(0);
  }

  const remoteUrl = git('remote', 'get-url', 'origin');
  const repoName = remoteUrl
    ? remoteUrl.replace(/.*[\/:](.*?)(?:\.git)?$/, '$1')
    : git('rev-parse', '--show-toplevel').split('/').pop();

  console.log(c.dim + '\n  Examining your conscience...' + c.reset);

  const sins = [
    detectForcePushes(),
    detectFixChains(),
    detectWipCommits(),
    detectMergeMadness(),
    detectSundayDeploys(),
    detectNightOwlCommits(),
    detectIdenticalMessages(),
    detectBinaryFiles(),
    detectDotCommits(),
    detectCommentedCode(),
  ];

  const totalScore = sins.reduce((sum, s) => sum + score(s), 0);
  const penance = getPenance(totalScore);

  printConfessional(sins, totalScore, penance, repoName);
}

main().catch(err => {
  console.error(c.red + '\n  Something went wrong during confession: ' + err.message + c.reset);
  process.exit(1);
});
