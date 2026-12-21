import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  auditHtmlContent,
  parseAuditArgs,
  ParsedAuditCommand,
  resolveEffectiveCliConfig,
  runAuditSubcommand,
} from './cli/audit-command-handler';
import {
  parseBrowserArgs,
  ParsedBrowserCommand,
  ParsedJourneyCommand,
  parseJourneyArgs,
  ParsedScreenReaderCommand,
  ParsedStatesCommand,
  parseScreenReaderArgs,
  parseStatesArgs,
  ParsedVisualDiffCommand,
  parseVisualDiffArgs,
  runBrowserSubcommand,
  runJourneySubcommand,
  runScreenReaderSubcommand,
  runStatesSubcommand,
  runVisualDiffSubcommand,
} from './cli/browser-and-sr-handlers';
import {
  parseCatalogArgs,
  parseCompareArgs,
  parseCrawlArgs,
  ParsedCatalogCommand,
  ParsedCompareCommand,
  ParsedCrawlCommand,
  ParsedTrendCommand,
  parseTrendArgs,
  runCatalogSubcommand,
  runCompareSubcommand,
  runCrawlSubcommand,
  runTrendSubcommand,
} from './cli/crawl-and-trend-handlers';
import {
  ParsedPortfolioCommand,
  parsePortfolioArgs,
  ParsedPortfolioTrendCommand,
  parsePortfolioTrendArgs,
  ParsedStatementCommand,
  parseStatementArgs,
  runPortfolioSubcommand,
  runPortfolioTrendSubcommand,
  runStatementSubcommand,
} from './cli/governance-handlers';
import { ParsedPatchCommand, parsePatchArgs, runPatchSubcommand } from './cli/patch-handler';
import {
  parseCaptionsArgs,
  ParsedCaptionsCommand,
  parseDiagnosticsArgs,
  ParsedDiagnosticsCommand,
  ParsedEmailCommand,
  ParsedLintCommand,
  ParsedOfficeCommand,
  ParsedPdfCommand,
  ParsedTokensCommand,
  ParsedUsabilityGuideCommand,
  parseEmailArgs,
  parseLintArgs,
  parseOfficeArgs,
  parsePdfArgs,
  parseTokensArgs,
  parseUsabilityGuideArgs,
  runCaptionsSubcommand,
  runDiagnosticsSubcommand,
  runEmailSubcommand,
  runLintSubcommand,
  runOfficeSubcommand,
  runPdfSubcommand,
  runTokensSubcommand,
  runUsabilityGuideSubcommand,
} from './cli/docs-and-static-handlers';

export {
  auditHtmlContent,
  parseAuditArgs,
  ParsedAuditCommand,
  ParsedBrowserCommand,
  ParsedCaptionsCommand,
  ParsedCatalogCommand,
  ParsedCompareCommand,
  ParsedCrawlCommand,
  ParsedDiagnosticsCommand,
  ParsedEmailCommand,
  ParsedJourneyCommand,
  ParsedLintCommand,
  ParsedOfficeCommand,
  ParsedPdfCommand,
  ParsedPatchCommand,
  ParsedPortfolioCommand,
  ParsedPortfolioTrendCommand,
  ParsedScreenReaderCommand,
  ParsedStatementCommand,
  ParsedStatesCommand,
  ParsedTokensCommand,
  ParsedTrendCommand,
  ParsedUsabilityGuideCommand,
  ParsedVisualDiffCommand,
  resolveEffectiveCliConfig,
  runAuditSubcommand,
};

export type ParsedCliCommand =
  | ParsedAuditCommand
  | ParsedCompareCommand
  | ParsedCrawlCommand
  | ParsedTrendCommand
  | ParsedCatalogCommand
  | ParsedPdfCommand
  | ParsedBrowserCommand
  | ParsedVisualDiffCommand
  | ParsedScreenReaderCommand
  | ParsedStatesCommand
  | ParsedOfficeCommand
  | ParsedEmailCommand
  | ParsedLintCommand
  | ParsedUsabilityGuideCommand
  | ParsedCaptionsCommand
  | ParsedTokensCommand
  | ParsedJourneyCommand
  | ParsedDiagnosticsCommand
  | ParsedStatementCommand
  | ParsedPortfolioCommand
  | ParsedPortfolioTrendCommand
  | ParsedPatchCommand;

/**
 * Faz o parsing e valida os argumentos de linha de comando para todos os subcomandos da CLI.
 */
export function parseCliArgs(argv: string[]): ParsedCliCommand {
  const subcommand = argv[0];
  if (subcommand === 'compare') {
    return parseCompareArgs(argv.slice(1));
  }
  if (subcommand === 'crawl') {
    return parseCrawlArgs(argv.slice(1));
  }
  if (subcommand === 'trend') {
    return parseTrendArgs(argv.slice(1));
  }
  if (subcommand === 'catalog') {
    return parseCatalogArgs(argv.slice(1));
  }
  if (subcommand === 'pdf') {
    return parsePdfArgs(argv.slice(1));
  }
  if (subcommand === 'browser') {
    return parseBrowserArgs(argv.slice(1));
  }
  if (subcommand === 'visual-diff') {
    return parseVisualDiffArgs(argv.slice(1));
  }
  if (subcommand === 'sr-test') {
    return parseScreenReaderArgs(argv.slice(1));
  }
  if (subcommand === 'states') {
    return parseStatesArgs(argv.slice(1));
  }
  if (subcommand === 'office') {
    return parseOfficeArgs(argv.slice(1));
  }
  if (subcommand === 'email') {
    return parseEmailArgs(argv.slice(1));
  }
  if (subcommand === 'lint') {
    return parseLintArgs(argv.slice(1));
  }
  if (subcommand === 'usability-guide') {
    return parseUsabilityGuideArgs(argv.slice(1));
  }
  if (subcommand === 'captions') {
    return parseCaptionsArgs(argv.slice(1));
  }
  if (subcommand === 'tokens') {
    return parseTokensArgs(argv.slice(1));
  }
  if (subcommand === 'journey') {
    return parseJourneyArgs(argv.slice(1));
  }
  if (subcommand === 'diagnostics') {
    return parseDiagnosticsArgs(argv.slice(1));
  }
  if (subcommand === 'statement') {
    return parseStatementArgs(argv.slice(1));
  }
  if (subcommand === 'portfolio') {
    return parsePortfolioArgs(argv.slice(1));
  }
  if (subcommand === 'portfolio-trend') {
    return parsePortfolioTrendArgs(argv.slice(1));
  }
  if (subcommand === 'patch') {
    return parsePatchArgs(argv.slice(1));
  }
  if (subcommand !== 'audit') {
    throw new Error(
      `Unknown subcommand "${String(subcommand)}". Expected "audit", "compare", "crawl", "trend", "catalog", "pdf", "browser", "visual-diff", "sr-test", "states", "office", "email", "lint", "usability-guide", "captions", "tokens", "journey", "diagnostics", "statement", "portfolio", "portfolio-trend", or "patch".`,
    );
  }
  return parseAuditArgs(argv.slice(1));
}

async function main(argv: string[]): Promise<void> {
  const parsed = parseCliArgs(argv);
  let exitCode: number;
  if (parsed.mode === 'audit') {
    exitCode = await runAuditSubcommand(parsed, argv);
  } else if (parsed.mode === 'compare') {
    exitCode = await runCompareSubcommand(parsed);
  } else if (parsed.mode === 'crawl') {
    exitCode = await runCrawlSubcommand(parsed);
  } else if (parsed.mode === 'trend') {
    exitCode = await runTrendSubcommand(parsed);
  } else if (parsed.mode === 'catalog') {
    exitCode = await runCatalogSubcommand(parsed);
  } else if (parsed.mode === 'pdf') {
    exitCode = await runPdfSubcommand(parsed);
  } else if (parsed.mode === 'browser') {
    exitCode = await runBrowserSubcommand(parsed);
  } else if (parsed.mode === 'visual-diff') {
    exitCode = await runVisualDiffSubcommand(parsed);
  } else if (parsed.mode === 'sr-test') {
    exitCode = await runScreenReaderSubcommand(parsed);
  } else if (parsed.mode === 'states') {
    exitCode = await runStatesSubcommand(parsed);
  } else if (parsed.mode === 'office') {
    exitCode = await runOfficeSubcommand(parsed);
  } else if (parsed.mode === 'email') {
    exitCode = await runEmailSubcommand(parsed);
  } else if (parsed.mode === 'lint') {
    exitCode = await runLintSubcommand(parsed);
  } else if (parsed.mode === 'captions') {
    exitCode = await runCaptionsSubcommand(parsed);
  } else if (parsed.mode === 'tokens') {
    exitCode = await runTokensSubcommand(parsed);
  } else if (parsed.mode === 'journey') {
    exitCode = await runJourneySubcommand(parsed);
  } else if (parsed.mode === 'diagnostics') {
    exitCode = await runDiagnosticsSubcommand(parsed);
  } else if (parsed.mode === 'statement') {
    exitCode = await runStatementSubcommand(parsed);
  } else if (parsed.mode === 'portfolio') {
    exitCode = await runPortfolioSubcommand(parsed);
  } else if (parsed.mode === 'portfolio-trend') {
    exitCode = await runPortfolioTrendSubcommand(parsed);
  } else if (parsed.mode === 'patch') {
    exitCode = await runPatchSubcommand(parsed);
  } else {
    exitCode = await runUsabilityGuideSubcommand(parsed);
  }
  process.exitCode = exitCode;
}

function isDirectEntry(): boolean {
  if (!process.argv[1]) {
    return false;
  }
  const entry = resolve(process.argv[1]);
  const self = resolve(fileURLToPath(import.meta.url));
  return process.platform === 'win32' ? entry.toLowerCase() === self.toLowerCase() : entry === self;
}

if (isDirectEntry()) {
  main(process.argv.slice(2)).catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  });
}
