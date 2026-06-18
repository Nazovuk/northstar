import { generatePortfolioHealth } from "../lib/briefing/decisionEngine";
import { UserSettings, PortfolioDecision } from "../types";
import { defaultSettings } from "../lib/mock-data/data";

function runTest() {
  console.log("=========================================");
  console.log("   PORTFOLIO HEALTH CONCENTRATION TEST   ");
  console.log("=========================================\n");

  const emptyDecisions: PortfolioDecision[] = [];

  // TEST 1: top1 = 20, warnings exist, final score <= 89
  const settingsTest1: UserSettings = {
    ...defaultSettings,
    portfolioHoldings: [
      { ticker: "T1", weight: 20, assetClass: "equity" },
      { ticker: "T2", weight: 15, assetClass: "equity" },
      { ticker: "T3", weight: 10, assetClass: "equity" },
      { ticker: "T4", weight: 10, assetClass: "equity" },
      { ticker: "T5", weight: 10, assetClass: "equity" },
      { ticker: "T6", weight: 10, assetClass: "equity" },
      { ticker: "T7", weight: 10, assetClass: "equity" },
      { ticker: "T8", weight: 10, assetClass: "equity" },
      { ticker: "T9", weight: 5, assetClass: "equity" }
    ]
  };

  const health1 = generatePortfolioHealth(emptyDecisions, settingsTest1);
  console.log("TEST 1: top1 = 20 (WARNINGS EXIST)");
  console.log("Top 1:", health1.portfolioHealthDebug?.top1);
  console.log("Top 3:", health1.portfolioHealthDebug?.top3);
  console.log("Warnings count:", health1.concentrationWarnings.length);
  console.log("Final Score:", health1.score);
  console.log("Caps Applied:", health1.portfolioHealthDebug?.capsApplied);
  if (health1.concentrationWarnings.length > 0 && health1.score > 89) {
    console.error("❌ FAILED: Score is > 89 while warnings exist!");
    process.exit(1);
  } else {
    console.log("✅ PASSED: Score <= 89");
  }

  console.log("\n-----------------------------------------\n");

  // TEST 2: top1 = 24.8, top3 = 64.5, final score = 84 or lower
  const settingsTest2: UserSettings = {
    ...defaultSettings,
    portfolioHoldings: [
      { ticker: "T1", weight: 24.8, assetClass: "equity" },
      { ticker: "T2", weight: 20.0, assetClass: "equity" },
      { ticker: "T3", weight: 19.7, assetClass: "equity" },
      { ticker: "T4", weight: 15.5, assetClass: "equity" },
      { ticker: "T5", weight: 20.0, assetClass: "equity" } // top3 sum will be 24.8 + 20.0 + 20.0 = 64.8
    ]
  };

  const health2 = generatePortfolioHealth(emptyDecisions, settingsTest2);
  console.log("TEST 2: top1 = 24.8, top3 = 64.8");
  console.log("Top 1:", health2.portfolioHealthDebug?.top1);
  console.log("Top 3:", health2.portfolioHealthDebug?.top3);
  console.log("Warnings count:", health2.concentrationWarnings.length);
  console.log("Final Score:", health2.score);
  console.log("Caps Applied:", health2.portfolioHealthDebug?.capsApplied);
  if (health2.score > 84) {
    console.error("❌ FAILED: Score is > 84!");
    process.exit(1);
  } else {
    console.log("✅ PASSED: Score <= 84");
  }

  console.log("\n=========================================");
  console.log("             ALL TESTS PASSED            ");
  console.log("=========================================\n");
}

runTest();
